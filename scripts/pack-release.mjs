/**
 * Build Windows (NSIS installer + portable exe) and Android (universal APK)
 * release packages and collect all outputs into the top-level `dist/` folder.
 *
 * Usage:
 *   pnpm release:pack              # Build Windows + Android -> dist/
 *   pnpm release:win               # Build Windows only -> dist/
 *   pnpm release:android           # Build Android only -> dist/
 *   node scripts/pack-release.mjs --collect-only  # Copy existing build outputs into dist/
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tauriDir = path.join(root, 'apps', 'desktop', 'src-tauri')
const targetRelease = path.join(tauriDir, 'target', 'release')
const distDir = path.join(root, 'dist')
const isWindows = process.platform === 'win32'

const args = new Set(process.argv.slice(2))

if (args.has('--help') || args.has('-h')) {
  console.log(`
FlowRead Release Packager -> ./dist/

Usage:
  pnpm release:pack                  Build Windows + Android into ./dist/
  pnpm release:win                   Build Windows only into ./dist/
  pnpm release:android               Build Android only into ./dist/

Options:
  --win                              Include Windows build
  --android                          Include Android build
  --collect-only, --skip-build       Skip compiling; collect existing build outputs into ./dist/
  --clean                            Remove existing ./dist/ before copying
  -h, --help                         Show this help message
`)
  process.exit(0)
}

const explicitPlatform = args.has('--win') || args.has('--android')
const buildWin = explicitPlatform ? args.has('--win') : true
const buildAndroid = explicitPlatform ? args.has('--android') : true
const collectOnly = args.has('--collect-only') || args.has('--skip-build')
const shouldCleanAll = args.has('--clean') || (buildWin && buildAndroid && !collectOnly)

const config = JSON.parse(readFileSync(path.join(tauriDir, 'tauri.conf.json'), 'utf8'))
const productName = config.productName ?? 'FlowRead'
const version = config.version ?? '0.1.0'

function fail(message) {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

function run(command, cmdArgs, options = {}) {
  const executable = isWindows && command === 'pnpm' ? 'pnpm.cmd' : command
  console.log(`\n$ ${executable} ${cmdArgs.join(' ')}`)
  const result = spawnSync(executable, cmdArgs, {
    cwd: options.cwd ?? root,
    stdio: 'inherit',
    env: options.env ?? process.env,
    shell: isWindows && (executable.endsWith('.cmd') || executable.endsWith('.bat')),
  })
  if (result.status !== 0) fail(`${executable} exited with ${result.status ?? 1}`)
}

function formatSize(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function sha256File(filePath) {
  const hash = createHash('sha256')
  hash.update(readFileSync(filePath))
  return hash.digest('hex')
}

function copyArtifact(src, destName) {
  const dest = path.join(distDir, destName)
  copyFileSync(src, dest)
  const size = statSync(dest).size
  console.log(`✓ ${destName} (${formatSize(size)})`)
  return { name: destName, path: dest, size }
}

if (shouldCleanAll && existsSync(distDir)) {
  rmSync(distDir, { recursive: true, force: true })
}
mkdirSync(distDir, { recursive: true })

const collected = []

/* -------------------------------------------------------------------------- */
/* 1. Windows (NSIS installer + standalone portable .exe)                     */
/* -------------------------------------------------------------------------- */
if (buildWin) {
  if (!isWindows && !collectOnly) {
    fail('Windows Tauri bundle must be built on Windows (or pass --android on macOS/Linux).')
  }
  if (!collectOnly) {
    console.log(`\n=== Building Windows release (${productName} v${version}) ===`)
    run('pnpm', ['desktop:pack'])
  }

  // NSIS installer(s)
  const nsisDir = path.join(targetRelease, 'bundle', 'nsis')
  let foundInstaller = false
  if (existsSync(nsisDir)) {
    const installers = readdirSync(nsisDir).filter((file) => file.endsWith('.exe'))
    for (const file of installers) {
      collected.push(copyArtifact(path.join(nsisDir, file), file))
      foundInstaller = true
    }
  }

  // MSI installer(s), if enabled in tauri.conf.json
  const msiDir = path.join(targetRelease, 'bundle', 'msi')
  if (existsSync(msiDir)) {
    const msis = readdirSync(msiDir).filter((file) => file.endsWith('.msi'))
    for (const file of msis) {
      collected.push(copyArtifact(path.join(msiDir, file), file))
      foundInstaller = true
    }
  }

  // Standalone portable executable
  const portableExe = path.join(targetRelease, 'flowread.exe')
  if (existsSync(portableExe)) {
    collected.push(copyArtifact(portableExe, `${productName}_${version}_x64-portable.exe`))
  }

  if (!foundInstaller && !existsSync(portableExe)) {
    const hint = collectOnly ? 'Run `pnpm release:win` first.' : 'Check Tauri build output above.'
    fail(`No Windows release binaries found under ${targetRelease}. ${hint}`)
  }
}

/* -------------------------------------------------------------------------- */
/* 2. Android (universal signed release APK)                                  */
/* -------------------------------------------------------------------------- */
if (buildAndroid) {
  if (!collectOnly) {
    console.log(`\n=== Building Android release (${productName} v${version}) ===`)
    run('pnpm', ['android:build'])
  }

  const androidBundleDir = path.join(targetRelease, 'bundle', 'android')
  const expectedApk = path.join(androidBundleDir, `${productName}_${version}_universal.apk`)
  let apkPath = existsSync(expectedApk) ? expectedApk : null

  if (!apkPath && existsSync(androidBundleDir)) {
    const anyApk = readdirSync(androidBundleDir).find((file) => file.endsWith('.apk'))
    if (anyApk) apkPath = path.join(androidBundleDir, anyApk)
  }

  if (!apkPath) {
    const hint = collectOnly ? 'Run `pnpm release:android` first.' : 'Check Android build output above.'
    fail(`Android APK not found under ${androidBundleDir}. ${hint}`)
  }

  collected.push(copyArtifact(apkPath, `${productName}_${version}_android-universal.apk`))
}

/* -------------------------------------------------------------------------- */
/* 3. Generate SHA256SUMS.txt for all binaries currently in dist/             */
/* -------------------------------------------------------------------------- */
const allDistFiles = readdirSync(distDir)
  .filter((name) => name !== 'SHA256SUMS.txt' && statSync(path.join(distDir, name)).isFile())
  .sort()

const checksumLines = allDistFiles.map((name) => `${sha256File(path.join(distDir, name))}  ${name}`)
writeFileSync(path.join(distDir, 'SHA256SUMS.txt'), `${checksumLines.join('\n')}\n`, 'utf8')

console.log(`\n=== Release artifacts ready in ${distDir} ===`)
for (const name of allDistFiles) {
  const size = statSync(path.join(distDir, name)).size
  console.log(`  - dist/${name}  (${formatSize(size)})`)
}
console.log('  - dist/SHA256SUMS.txt\n')
