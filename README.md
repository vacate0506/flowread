# FlowRead

一个把所有数据都留在你自己设备上的本地 RSS 阅读器，用 Flutter 构建，支持 **Windows** 和 **Android**。

订阅、文章、阅读进度、收藏和 AI 配置都保存在本机 SQLite 中，不需要账号，也不依赖中转服务器。界面采用纸本阅读风格：暖纸色背景、深松木侧栏、衬线标题和少量朱砂色标记，长时间阅读不刺眼。

![Windows 时间线](docs/screenshots/flutter/windows-library.png)

## 功能

### 订阅与阅读

- 支持 RSS 2.0、RSS 1.0、Atom、JSON Feed。
- 第一次启动自动载入一组示例订阅；也可以导入 OPML 或添加自己的源。
- 输入网站首页会尝试自动发现订阅地址。
- OPML 导入时逐个验证订阅源；失败的会跳过。若全部失败，可确认「仍然导入」未验证源。
- OPML 导出、JSON 配置备份与恢复；备份可选是否包含 API Key。
- 订阅源支持新增、编辑名称 / 地址 / 分组、刷新、全部已读、复制链接和删除。
- 保存新订阅地址前会先抓取并解析，成功后才替换，重复地址会被拦截。
- 订阅管理支持多选、全选、批量移动分组和批量取消订阅。
- Windows 可拖动订阅标题调整顺序；Android 不提供拖拽，避免与滚动、返回手势冲突。
- 时间线支持全部 / 未读、搜索、收藏过滤和分组过滤。
- 标题单行省略；未读朱砂点位于时间之后，并保留固定占位，已读后圆点消失、未读计数同步减少。
- 日期分组只保留「今天 / 昨天 / 更早」。
- 桌面可分别收起侧栏和文章列表，状态会记住。
- 桌面可直接拖动分栏边缘调整侧栏与列表宽度；侧栏限制 220–380px，列表限制 320–560px，并会记住。

### 阅读器

- 尽量保留 RSS 原文的段落、换行、列表、标题、引用和图片；表格型邮件正文也不会挤成一段。
- 订阅只提供摘要时，可自动抓取原文完整正文；也能在设置中关闭。
- 收藏、复制链接、用系统浏览器打开原文。
- 文章滚动超过一屏后显示返回顶部按钮。
- 桌面三栏阅读；Android 使用抽屉、底部导航和独立阅读页。
- Android 阅读器底部提供「上一篇 / 摘要 / 翻译 / 收听 / 下一篇」，顶部只保留返回、来源、收藏和更多。

### AI

- AI 摘要流式输出，可停止，并按文章缓存。
- 摘要浮层包含来源、标题、要点和生成说明；可「收听摘要」只朗读摘要，或直接「打开文章」回到应用内阅读器。
- 支持摘要语言：跟随原文、简体中文、繁體中文、English、日本語、한국어、Français、Deutsch、Español。
- 全文翻译只处理正文段落，按段流式返回，支持双语对照 / 仅译文，并按目标语言缓存。
- 翻译目标语言支持简体中文、繁體中文、English、日本語、한국어、Français、Deutsch、Español。
- 支持 OpenAI Chat Completions 兼容接口：DeepSeek、OpenAI、SiliconFlow、Ollama 和自定义地址。
- 可调用服务商 `/models` 获取模型列表，也可手动填写模型；「测试连接」发送最小请求验证配置。
- 未配置 AI 时，订阅、阅读、收藏、OPML 等功能仍可正常使用。
- API Key 只保存在本机 SQLite；没有 FlowRead 云端。

### 桌面与移动

- Windows 默认窗口 1440×900，最小 1080×720；三栏约为 252 / 400 / 自适应阅读区，正文最宽 760px；分栏宽度可拖动调整。
- 设置控件统一 40px 高；下拉框左对齐、按当前选项自适应宽度，选项使用本地语言名，超长文案自动省略。桌面设置是居中 760px 弹层；Android 设置是全屏页面，使用返回箭头、纵向全宽控件和底部完成按钮，暂时隐藏底部导航。
- 顶部通知不提供关闭按钮，最多同时显示 4 条，超出时立即清理最早的一条。
- Windows 可点击控件使用手型光标；订阅拖拽柄只在悬停时显示。
- 主题：浅色 / 深色 / 跟随系统；深色为暖炭色，不是纯黑。
- 中英文即时切换，语言选项始终显示「中文 / English」。
- 正文默认 16px，可在设置中调整；界面最小字号 12px。
- 网络代理全局生效，订阅抓取、正文提取和 AI 请求都会走代理。

## 界面

| Windows 阅读器 | Android 时间线 |
| --- | --- |
| ![Windows 阅读器](docs/screenshots/flutter/windows-reader.png) | ![Android 时间线](docs/screenshots/flutter/android-timeline.png) |

| Windows 设置 | Android 设置 |
| --- | --- |
| ![Windows 设置](docs/screenshots/flutter/windows-settings.png) | ![Android 设置](docs/screenshots/flutter/android-settings.png) |

## 下载

已构建产物在 `dist/flutter/`：

| 平台 | 文件 |
| --- | --- |
| Windows 便携版 | `FlowRead_0.1.0_windows_x64.zip` |
| Android APK | `FlowRead_0.1.0_android.apk` |

Windows 解压后运行 `flowread.exe`。APK 可直接安装或侧载。

APK 当前使用本机 debug keystore 签名，适合本地测试；正式分发请配置自己的 signing key。

## 运行与构建

环境要求：

- Flutter 3.50+、Dart 3.14+
- Windows：Visual Studio 2022「使用 C++ 的桌面开发」、Windows SDK、CMake、NuGet（`flutter_tts` 构建需要，脚本可自动下载）
- Android：JDK 17+、Android SDK Platform 36

```bash
cd apps/flutter
flutter pub get

flutter run -d windows
flutter run -d android

flutter build windows --release
flutter build apk --release
```

Windows 产物在 `build/windows/x64/runner/Release/`，需要连同 `data/` 和 DLL 一起分发。Android 产物在 `build/app/outputs/flutter-apk/app-release.apk`。

## 一键打包

在 Windows 上双击 `tool/release.cmd`，或在仓库根目录执行：

```powershell
.\tool\release.cmd
```

也可以直接运行 PowerShell 脚本：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tool/release.ps1
```

脚本会执行 `flutter pub get`、静态检查与测试，然后构建 Windows、Android，最后生成：

- `dist/flutter/FlowRead_<version>_windows_x64.zip`
- `dist/flutter/FlowRead_<version>_android.apk`
- `dist/flutter/SHA256SUMS.txt`

可用参数：

```powershell
# 跳过测试，或只构建一个平台
.\tool\release.ps1 -SkipTests
.\tool\release.ps1 -SkipAndroid
.\tool\release.ps1 -SkipWindows

# 不使用 ghproxy 镜像
.\tool\release.ps1 -NoMirror
```

脚本会自动查找 CMake、下载 NuGet，并在 sqlite3 原生库直连 GitHub 失败时使用校验过 SHA256 的镜像缓存。发布脚本目前只支持在 Windows 主机上打包。

当前产物是便携 ZIP 和 APK。如果后续需要 MSIX/EXE 安装器，可以再接入社区项目 [Fastforge](https://github.com/fastforgedev/fastforge)（原 Flutter Distributor）。

## 数据位置

| 平台 | 路径 |
| --- | --- |
| Windows | `%APPDATA%\is.flowread\FlowRead\flowread.db` |
| Android | 应用私有目录 `databases/flowread.db` |

设置中的「数据与备份」可导出 OPML 或 JSON 配置。文章正文不进入配置备份。

## 技术结构

```
apps/flutter/
├── lib/
│   ├── core/        # 订阅解析、网络、AI、正文提取、SQLite、AppState
│   ├── services/    # 系统 TTS
│   ├── ui/          # Shell、侧栏、时间线、阅读器、设置、订阅
│   ├── l10n/        # 中英文文案
│   ├── models.dart
│   └── main.dart
├── test/
├── windows/
└── android/
```

- **状态**：`AppState`（ChangeNotifier）统一管理订阅、文章、刷新、AI、翻译和设置。
- **解析**：RSS / Atom / JSON Feed；正文提取后按段落分块，翻译与原文逐段对齐。
- **网络**：`http` + `IOClient`，支持 ETag / Last-Modified、字符集解码、代理和 OpenAI SSE。
- **存储**：Windows 使用 `sqflite_common_ffi`，Android 使用 `sqflite`；表为 `feeds / folders / articles / settings`。

## 验证

```bash
cd apps/flutter
flutter analyze
flutter test
```

当前静态检查 0 issue，单元测试 15 项通过，覆盖订阅解析、OPML、正文提取、文章序列化、中文本地化和刷新错误文案。

Windows 与 Android release 均已实际构建并启动验证。

## 安全说明

- 文章 HTML 不交给 WebView 直接渲染，而是解析为 Flutter 组件后重建，脚本和内联事件不会执行。
- 抓取超时 45 秒，单次响应上限 10 MB；条件请求减少重复下载。
- Android 允许 cleartext traffic，以兼容 HTTP 订阅源和本地 HTTP 代理；正式分发可收紧为仅 HTTPS。
- API Key 以明文保存在本机 SQLite，请勿分享包含 Key 的备份文件。
