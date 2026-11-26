[CmdletBinding()]
param(
    [switch]$SkipTests,
    [switch]$SkipWindows,
    [switch]$SkipAndroid,
    [switch]$NoMirror
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Root = Split-Path -Parent $PSScriptRoot
$App = Join-Path $Root 'apps/flutter'
$Dist = Join-Path $Root 'dist/flutter'
$ToolsDir = Join-Path $Root '.tools'
$NestedTemp = Join-Path $env:TEMP 'flowread-release'

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Invoke-Native {
    param(
        [string]$Label,
        [string]$FilePath,
        [string[]]$ArgumentList
    )

    Write-Step $Label
    & $FilePath @ArgumentList
    if ($LASTEXITCODE -ne 0) {
        throw "$Label failed with exit code $LASTEXITCODE"
    }
}

if (-not (Test-Path -LiteralPath $App)) {
    throw "Flutter app not found at $App"
}

$flutterCommand = Get-Command flutter -ErrorAction SilentlyContinue
if (-not $flutterCommand) {
    throw "flutter was not found on PATH. Add Flutter's bin directory to PATH first."
}
$Flutter = $flutterCommand.Source

function Ensure-CMake {
    if (Get-Command cmake -ErrorAction SilentlyContinue) {
        return
    }

    $wingetRoot = Join-Path $env:LOCALAPPDATA 'Microsoft/WinGet/Packages'
    if (Test-Path -LiteralPath $wingetRoot) {
        $cmake = Get-ChildItem -LiteralPath $wingetRoot -Directory -Filter 'Kitware.CMake*' -ErrorAction SilentlyContinue |
            ForEach-Object { Get-ChildItem -Path $_.FullName -Filter cmake.exe -Recurse -ErrorAction SilentlyContinue } |
            Select-Object -First 1
        if ($cmake) {
            $env:PATH = "$($cmake.DirectoryName);$env:PATH"
        }
    }

    if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) {
        throw "cmake was not found. Install CMake or add it to PATH."
    }
}

function Ensure-NuGet {
    if (Get-Command nuget -ErrorAction SilentlyContinue) {
        return
    }

    New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
    $nuget = Join-Path $ToolsDir 'nuget.exe'
    if (-not (Test-Path -LiteralPath $nuget)) {
        Write-Step 'Downloading NuGet (required by flutter_tts on Windows)'
        Invoke-WebRequest -Uri 'https://dist.nuget.org/win-x86-commandline/latest/nuget.exe' -OutFile $nuget
    }

    $env:PATH = "$ToolsDir;$env:PATH"
    if (-not (Get-Command nuget -ErrorAction SilentlyContinue)) {
        throw "nuget.exe is present but could not be resolved from PATH."
    }
}

function Get-SqliteVersion {
    $lockPath = Join-Path $App 'pubspec.lock'
    if (-not (Test-Path -LiteralPath $lockPath)) {
        return $null
    }

    $lock = Get-Content -LiteralPath $lockPath -Raw
    if ($lock -match '(?ms)^  sqlite3:.*?version:\s+"([^"]+)"') {
        return $Matches[1]
    }
    return $null
}

function Ensure-SqliteAndroidAssets {
    # sqlite3 3.9.2 downloads prebuilt Android libraries from GitHub.
    # GitHub is unreachable on some networks, so cache the exact same,
    # checksum-verified binaries before Flutter's build hook runs.
    $version = Get-SqliteVersion
    if ($version -ne '3.9.2') {
        Write-Warning "No offline SQLite mapping for sqlite3 $version; Flutter will handle its native asset."
        return
    }

    $assets = @(
        @{ Name = 'libsqlite3.x64.android.so'; Hash = 'ff28e78c5b790b3eafc15ceface32c3f5626ef80f622a726c60b0b802825699a' },
        @{ Name = 'libsqlite3.arm64.android.so'; Hash = 'e684ef8646ffd48b95bae58bf29c55ffd85acebac2a7118ffde9fd02df37d629' },
        @{ Name = 'libsqlite3.arm.android.so'; Hash = 'f33868d94e80992af137c7cf046a99406800f15434e289733cf472346be00ed4' }
    )

    $cacheRoot = Join-Path $App '.dart_tool/hooks_runner/shared/sqlite3/build'
    New-Item -ItemType Directory -Force -Path $cacheRoot | Out-Null
    New-Item -ItemType Directory -Force -Path $NestedTemp | Out-Null

    foreach ($asset in $assets) {
        $cacheDir = Join-Path $cacheRoot ('download-' + $asset.Hash.Substring(0, 8))
        $target = Join-Path $cacheDir 'libsqlite3.so'
        New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null

        if (Test-Path -LiteralPath $target) {
            if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant() -eq $asset.Hash) {
                Write-Host "  cached $($asset.Name)"
                continue
            }
            Remove-Item -LiteralPath $target -Force
        }

        $releaseUrl = "https://github.com/simolus3/sqlite3.dart/releases/download/sqlite3-$version/$($asset.Name)"
        $sources = @($releaseUrl)
        if (-not $NoMirror) {
            $sources += "https://ghproxy.net/$releaseUrl"
        }

        $downloaded = $false
        foreach ($source in $sources) {
            $temporary = Join-Path $NestedTemp $asset.Name
            if (Test-Path -LiteralPath $temporary) {
                Remove-Item -LiteralPath $temporary -Force
            }

            Write-Host "  downloading $($asset.Name) from $source"
            & curl.exe --fail --location --silent --show-error --connect-timeout 15 --max-time 120 --output $temporary $source
            if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $temporary)) {
                continue
            }

            $actual = (Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash.ToLowerInvariant()
            if ($actual -eq $asset.Hash) {
                Copy-Item -LiteralPath $temporary -Destination $target -Force
                Remove-Item -LiteralPath $temporary -Force
                $downloaded = $true
                break
            }

            Write-Warning "Checksum mismatch for $($asset.Name); trying the next source."
            Remove-Item -LiteralPath $temporary -Force
        }

        if (-not $downloaded) {
            Write-Warning "Could not cache $($asset.Name). The Flutter build may still download it if GitHub is reachable."
        }
    }
}

function Get-AppVersion {
    $pubspec = Get-Content -LiteralPath (Join-Path $App 'pubspec.yaml') -Raw
    if ($pubspec -match '(?m)^version:\s*([^\s+#]+)') {
        return $Matches[1]
    }
    return '0.1.0'
}

Push-Location $App
try {
    Invoke-Native 'flutter pub get' $Flutter @('pub', 'get')

    if (-not $SkipTests) {
        Invoke-Native 'flutter analyze' $Flutter @('analyze')
        Invoke-Native 'flutter test' $Flutter @('test')
    }

    if (-not $SkipWindows) {
        Ensure-CMake
        Ensure-NuGet
        Invoke-Native 'flutter build windows --release' $Flutter @('build', 'windows', '--release')
    }

    if (-not $SkipAndroid) {
        Ensure-SqliteAndroidAssets
        Invoke-Native 'flutter build apk --release' $Flutter @('build', 'apk', '--release')
    }
}
finally {
    Pop-Location
}

New-Item -ItemType Directory -Force -Path $Dist | Out-Null
$version = Get-AppVersion
$prefix = Join-Path $Dist "FlowRead_$version"
$artifacts = @()

if (-not $SkipWindows) {
    $release = Join-Path $App 'build/windows/x64/runner/Release'
    if (-not (Test-Path -LiteralPath (Join-Path $release 'flowread.exe'))) {
        throw "Windows build output was not found at $release"
    }

    $zip = "$prefix`_windows_x64.zip"
    if (Test-Path -LiteralPath $zip) {
        Remove-Item -LiteralPath $zip -Force
    }
    Write-Step "Packaging $([System.IO.Path]::GetFileName($zip))"
    Compress-Archive -Path (Join-Path $release '*') -DestinationPath $zip -CompressionLevel Optimal
    $artifacts += $zip
}

if (-not $SkipAndroid) {
    $apkSource = Join-Path $App 'build/app/outputs/flutter-apk/app-release.apk'
    if (-not (Test-Path -LiteralPath $apkSource)) {
        throw "Android build output was not found at $apkSource"
    }

    $apk = "$prefix`_android.apk"
    Copy-Item -LiteralPath $apkSource -Destination $apk -Force
    $artifacts += $apk
}

$checksumLines = @()
foreach ($artifact in $artifacts) {
    $hash = (Get-FileHash -LiteralPath $artifact -Algorithm SHA256).Hash
    $checksumLines += "$hash  $([System.IO.Path]::GetFileName($artifact))"
}

$checksumPath = Join-Path $Dist 'SHA256SUMS.txt'
[System.IO.File]::WriteAllLines(
    $checksumPath,
    $checksumLines,
    [System.Text.UTF8Encoding]::new($false)
)
$artifacts += $checksumPath

Write-Step 'Release artifacts'
foreach ($artifact in $artifacts) {
    $item = Get-Item -LiteralPath $artifact
    Write-Host ("  {0}  ({1:N0} bytes)" -f $item.FullName, $item.Length)
}
Write-Host ""
Write-Host "Done." -ForegroundColor Green
