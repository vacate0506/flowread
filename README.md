# FlowRead · 本地优先的 AI RSS 阅读器

FlowRead 是一个用 **Flutter** 构建的跨平台 RSS 阅读器，当前支持 **Windows 桌面** 与 **Android**。界面参考 [Folo](https://app.folo.is)：暖橙色强调色、宽松的中英混排、桌面三栏时间线，以及鼠标悬停即可操作的文章卡片。

订阅、文章、阅读进度、AI 配置全部保存在本机 **SQLite**，不需要账号，也不依赖中转服务。AI 摘要、全文翻译、朗读、代理与 OPML 导入导出都在客户端完成。

![Windows 时间线](docs/screenshots/flutter/windows-library.png)

## 功能

- **多格式订阅**：RSS 2.0、RSS 1.0、Atom、JSON Feed；输入网站首页会自动发现 `<link rel="alternate">` 订阅地址。
- **本地优先**：文章、分组、收藏、已读状态与 AI 结果存在本机 SQLite；断网也能阅读已抓取内容。
- **Folo 风格时间线**：按日期分组、全部 / 未读切换、搜索、收藏、订阅源与分组过滤。
- **悬停操作栏**：桌面端鼠标移到文章卡片上显示「AI 摘要 / 翻译 / 收听 / 分享 / 收藏 / 已读」，无需先打开文章；移动端收进「…」菜单。
- **AI 摘要**：速览 / 要点 / 详解三种模式，流式输出、可停止、按文章缓存；摘要卡片里可以直接朗读或打开原文。模型从接口返回的列表中选择，也可手动填写自定义模型。
- **正文保真**：尽量沿用 RSS 源里的段落、换行、列表、标题与图片结构，表格型邮件正文也不会挤成一整段。
- **全文翻译**：只处理正文段落，按段流式翻译，支持「双语对照 / 仅译文」与多目标语言；译文按语言缓存在文章中，不会把导航、评论入口等站点界面当成正文翻译。
- **朗读**：使用系统 TTS（`flutter_tts`）分句朗读，可在阅读器或摘要卡片中随时停止。
- **分享**：复制链接，或调用系统浏览器打开原文。
- **订阅管理**：复选框多选、全选 / 清空、批量移动分组、批量取消订阅；单源支持编辑名称 / 地址 / 分组、刷新、全部已读、复制链接与删除。
- **编辑订阅地址**：保存前会先抓取并解析新地址，成功后才替换为该地址的文章；重复地址会被拦截。
- **桌面拖拽排序**：Windows 悬停订阅标题时显示拖拽柄，拖动拖拽柄调整顺序；Android 不提供拖拽，避免与滚动和返回手势冲突。
- **可收起三栏**：桌面端可分别收起左侧订阅栏与中间文章列表，状态持久化；Android 使用抽屉与页面栈。
- **阅读进度与上下篇**：阅读器顶部显示阅读进度条；Android 阅读器底部提供「上一篇 / 下一篇」，可直接切换当前列表中的文章。
- **返回顶部**：文章滚动超过一屏后出现浮动按钮，平滑回到开头。
- **收藏与搜索**：收藏文章，按标题、摘要或订阅源搜索。
- **OPML 导入校验**：导入时显示加载状态并逐个抓取验证，无法访问或无法解析的源会跳过；若本次全部失败，可确认「仍然导入」未验证源，之后再手动刷新。重复导入不会重复创建订阅或分组。
- **OPML / 配置备份**：导出 OPML 或 JSON 配置（可选是否包含 API Key），在另一台设备导入。
- **全文抓取**：订阅源只给摘要时，打开文章会自动提取正文；可在设置中关闭自动提取。
- **网络代理**：HTTP/HTTPS 代理，开关全局生效；启用后订阅抓取、全文提取与 AI 请求都会走代理。
- **外观与语言**：跟随系统 / 浅色 / 深色主题（深色为暖炭灰，非纯黑），14–24px 正文字号，卡片 / 紧凑两种列表密度；界面支持中文与 English 即时切换。
- **弹窗式设置**：设置以居中弹层呈现，外观 / 阅读 / AI / 代理 / 数据 / 关于分区排列；Windows 端所有可点击控件使用手型光标，订阅拖拽只在悬停时显示拖拽柄。
- **旧数据迁移**：Windows 首次启动时若发现旧 Tauri 版数据库，会自动复制到新的应用数据目录，保留订阅与阅读进度。

## 界面

| Windows 时间线 | Windows 阅读器 |
| --- | --- |
| ![Windows 时间线](docs/screenshots/flutter/windows-library.png) | ![Windows 阅读器](docs/screenshots/flutter/windows-reader.png) |

| Android 时间线 | Android 阅读器 |
| --- | --- |
| ![Android 时间线](docs/screenshots/flutter/android-timeline.png) | ![Android 阅读器](docs/screenshots/flutter/android-reader.png) |

| Windows 设置 | Android 设置 |
| --- | --- |
| ![Windows 设置](docs/screenshots/flutter/windows-settings.png) | ![Android 设置](docs/screenshots/flutter/android-settings.png) |

| Android 订阅管理 | Android 首次启动 |
| --- | --- |
| ![Android 订阅管理](docs/screenshots/flutter/android-subscriptions.png) | ![Android 首次启动](docs/screenshots/flutter/android-onboarding.png) |

## 技术架构

```
┌─────────────────────────────────────────────┐
│              Flutter UI（Windows / Android） │
│  Shell · Sidebar · Timeline · Reader         │
│  Settings · Subscriptions · AI sheets        │
└──────────────────────┬──────────────────────┘
                       │ ChangeNotifier / AppState
┌──────────────────────▼──────────────────────┐
│                   Core                      │
│  feed_parser  OPML  network  ai_prompts     │
│  article_content（正文提取 / 分块）          │
│  repository（SQLite）                        │
└──────────────────────┬──────────────────────┘
                       │
        RSS / Atom / JSON · OpenAI 兼容 API
```

- **UI**：`apps/flutter/lib/ui`，响应式 Shell；桌面三栏，Android 抽屉 + 底部导航。
- **状态**：`AppState`（ChangeNotifier）统一管理订阅、文章、选择、刷新、AI 流、翻译流、设置与提示。
- **解析**：`feed_parser.dart` 支持 RSS 2.0 / RSS 1.0 RDF / Atom / JSON Feed；`article_content.dart` 做正文提取与段落分块，翻译按块对齐。
- **网络**：`network.dart` 使用 `http` + `IOClient`，支持 ETag / Last-Modified 条件请求、字符集解码、代理与 OpenAI SSE。
- **存储**：`repository.dart` 在 Windows 使用 `sqflite_common_ffi`，Android 使用 `sqflite`；表结构为 `feeds`、`folders`、`articles`、`settings`，文章与设置为 JSON 列，便于版本演进。
- **无 Node / 无 Rust 运行时**：Windows 与 Android 都是原生 Flutter 应用；仓库里的 `apps/web`、`apps/desktop`、`apps/server` 是旧版 React + Tauri 实现，保留作参考。

## 快速开始

环境要求：

- Flutter 3.50+（Dart 3.14+）
- Windows：Visual Studio 2022「使用 C++ 的桌面开发」、Windows 10/11 SDK、CMake；`flutter_tts` 构建还需要 `nuget.exe` 在 `PATH` 中
- Android：JDK 17+、Android SDK Platform 36 / Build-Tools 36

```bash
cd apps/flutter
flutter pub get

# Windows 调试
flutter run -d windows

# Android 调试（连接设备或启动模拟器）
flutter run -d android
```

### Windows 发布版

```bash
cd apps/flutter
flutter build windows --release
```

产物：

- `apps/flutter/build/windows/x64/runner/Release/flowread.exe`
- 同目录下的 `data/`、`*.dll` 需要一起分发

如果本机 Visual Studio 没带 CMake，可单独安装并把 `cmake.exe`、`nuget.exe` 加入 `PATH` 后再构建。

### Android APK

```bash
cd apps/flutter
flutter build apk --release
adb install -r build/app/outputs/flutter-apk/app-release.apk
```

产物：`apps/flutter/build/app/outputs/flutter-apk/app-release.apk`。

当前 APK 使用本机 debug keystore 签名，适合本地安装测试；正式分发请配置自己的 signing key。

### 已构建产物

| 平台 | 文件 | 大小 |
| --- | --- | --- |
| Windows 便携版 | `dist/flutter/FlowRead_0.1.0_windows_x64.zip` | 14.6 MB |
| Android APK | `dist/flutter/FlowRead_0.1.0_android.apk` | 64.7 MB |

Windows zip 解压后直接运行 `flowread.exe`；APK 可直接 `adb install` 或侧载安装。

## 数据位置

| 平台 | 路径 |
| --- | --- |
| Windows | `%APPDATA%\is.flowread\FlowRead\flowread.db` |
| Android | 应用私有目录 `databases/flowread.db` |

Windows 首次启动时，如果新目录还没有数据库，会尝试复制旧版 Tauri 的 `%APPDATA%\is.flowread.desktop\flowread.db`。旧库的 `user_version` 为 0，因此建表逻辑使用 `CREATE TABLE IF NOT EXISTS`，可在原库上直接迁移。

设置弹窗里的「数据与备份」可以随时导出 OPML 或 JSON 配置，并在另一台设备导入。文章正文不进入配置备份。

## 配置 AI

打开 **设置 → AI 服务**：

| 服务商 | 接口地址 | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| SiliconFlow | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-7B-Instruct` |
| Ollama（本地） | `http://127.0.0.1:11434/v1` | `qwen2.5:7b` |
| 自定义 | 任意 OpenAI Chat Completions 兼容地址 | 例如 `qwen-plus` |

- API Key 只保存在本机 SQLite，不会上传到 FlowRead 的服务器（也没有这样的服务器）。
- 填写 Key 后可点「获取模型」，通过服务商 `/models` 接口拉取列表；也可以手动输入模型名。
- 「测试连接」会发送一条最小请求验证地址、Key 与模型。
- 摘要语言支持跟随原文 / 中文 / 英文；翻译目标语言可在设置中选择。
- 未配置 AI 时，订阅、阅读、OPML、收藏等其余功能完全可用。

## 开发与验证

```bash
cd apps/flutter
flutter analyze          # 静态检查，当前为 0 issue
flutter test             # 解析 / 发现订阅 / 正文过滤 / OPML 测试
```

当前测试覆盖：

- RSS 解析保留标题、摘要、作者、分类等元数据
- 从网站 HTML 的 `<link rel="alternate">` 发现订阅源
- OPML 嵌套分组扁平化
- 正文提取过滤站点导航、评论入口等非正文内容
- 表格型邮件正文保留段落、列表、图片与换行，不再挤成一段
- Article JSON 往返序列化

Windows 与 Android 均已实际构建并启动验证；Android 模拟器（API 37）上完成了示例订阅导入、407 篇文章抓取、阅读器与设置页冒烟测试。

## 项目结构

```
.
├── apps/
│   └── flutter/                 # 当前 Windows / Android 客户端
│       ├── lib/
│       │   ├── core/            # 解析、网络、AI、正文提取、SQLite、AppState
│       │   ├── services/        # TTS
│       │   ├── ui/              # Shell、侧栏、时间线、阅读器、设置、订阅
│       │   ├── models.dart
│       │   └── main.dart
│       ├── test/                # 单元测试
│       ├── windows/
│       └── android/
├── apps/web/                    # 旧版 React Web（保留）
├── apps/desktop/                # 旧版 Tauri 桌面 / Android（保留）
├── apps/server/                 # 旧版 Hono 服务端（保留）
├── packages/shared/             # 旧版共享 TS 解析器
├── docs/screenshots/flutter/    # Flutter 客户端截图
└── scripts/                     # 旧版端到端脚本与 fixtures
```

## 安全说明

- 文章 HTML 不会直接交给 WebView 渲染：客户端先解析为标题 / 段落 / 引用 / 列表 / 图片等块，再用 Flutter 组件重建，脚本与内联事件不会执行。
- 图片通过系统 HTTP 客户端加载；代理开启时同样走代理。
- Android 为兼容 HTTP 订阅源与本地 HTTP 代理，manifest 允许 cleartext traffic；正式分发可改为仅 HTTPS 或配置 network security config。
- API Key 以明文保存在本机 SQLite。请勿把包含 Key 的配置备份随意分享。
- 抓取有 45 秒超时与 10 MB 大小上限；条件请求减少重复下载。

## 路线图

- [ ] 多设备同步（可选自建后端）
- [ ] 播客播放队列与章节
- [ ] 规则过滤 / 关键词高亮
- [ ] iOS 构建（需要 macOS + Xcode）
