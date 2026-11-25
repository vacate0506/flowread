# FlowRead Flutter 客户端

FlowRead 的 Windows / Android 客户端，使用 Flutter 3.50 + Dart 3.14 构建。完整功能、构建步骤与数据位置见仓库根目录的 [README](../../README.md)。

## 常用命令

```bash
flutter pub get
flutter run -d windows          # Windows 调试
flutter run -d android          # Android 调试

flutter analyze
flutter test

flutter build windows --release
flutter build apk --release
```

## 目录

```
lib/
├── core/
│   ├── app_state.dart        # ChangeNotifier：订阅、文章、选择、刷新、AI/翻译状态
│   ├── feed_parser.dart      # RSS / Atom / JSON Feed 解析与订阅发现
│   ├── opml.dart             # OPML 解析与生成
│   ├── network.dart          # HTTP、代理、条件请求、OpenAI SSE
│   ├── ai_prompts.dart       # 摘要 / 翻译提示词与分块协议
│   ├── article_content.dart  # 正文提取与段落分块
│   └── repository.dart       # SQLite（Windows: FFI，Android: sqflite）
├── l10n/                     # 中文 / English 文案与翻译 Text
├── services/speech_service.dart
├── ui/                       # Shell / 侧栏 / 时间线 / 阅读器 / 设置弹窗 / 订阅
├── models.dart
└── main.dart
```

## 数据

- Windows：`%APPDATA%\is.flowread\FlowRead\flowread.db`
- Android：应用私有目录 `databases/flowread.db`

Windows 首次启动会自动尝试复制旧版 Tauri 数据库（`%APPDATA%\is.flowread.desktop\flowread.db`）。
