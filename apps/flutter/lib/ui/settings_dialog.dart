import 'dart:async';

import 'package:flutter/material.dart' hide Text;

import 'package:provider/provider.dart';

import '../core/app_state.dart';

import '../core/network.dart';

import '../l10n/app_localizations.dart';

import '../l10n/localized_text.dart';

import '../models.dart';

import 'theme.dart';

import 'widgets.dart';

const List<({String code, String label})> _languages = [
  (code: 'zh-CN', label: '简体中文'),
  (code: 'zh-TW', label: '繁體中文'),
  (code: 'en', label: 'English'),
  (code: 'ja', label: '日本語'),
  (code: 'ko', label: '한국어'),
  (code: 'fr', label: 'Français'),
  (code: 'de', label: 'Deutsch'),
  (code: 'es', label: 'Español'),
];

Future<void> showSettingsDialog(BuildContext context) {
  return showDialog<void>(
    context: context,

    barrierDismissible: true,

    barrierColor: Colors.black.withValues(alpha: 0.45),

    builder: (dialogContext) => Theme(
      data: _settingsTheme(dialogContext),

      child: const SettingsDialog(),
    ),
  );
}

ThemeData _settingsTheme(BuildContext context) {
  final base = Theme.of(context);

  final text = base.textTheme;

  final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(3));

  const cursor = WidgetStatePropertyAll(SystemMouseCursors.click);

  final light = base.brightness == Brightness.light;

  final controlBorder = BorderSide(
    color: light ? flowLine : const Color(0xFF41463A),
  );

  final controlShape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(3),
  );

  return base.copyWith(
    textTheme: text.copyWith(
      bodyLarge: (text.bodyLarge ?? const TextStyle()).copyWith(fontSize: 13),

      bodyMedium: (text.bodyMedium ?? const TextStyle()).copyWith(
        fontSize: 14,
      ),

      labelLarge: (text.labelLarge ?? const TextStyle()).copyWith(
        fontSize: 14,

        fontWeight: FontWeight.w500,
      ),
    ),

    inputDecorationTheme: base.inputDecorationTheme.copyWith(
      isDense: true,

      constraints: const BoxConstraints(minHeight: 40),

      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),

      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),

        borderSide: controlBorder,
      ),

      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),

        borderSide: controlBorder,
      ),

      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),

        borderSide: controlBorder,
      ),

      disabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),

        borderSide: controlBorder,
      ),
    ),

    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, 40)),

        maximumSize: const WidgetStatePropertyAll(Size(double.infinity, 40)),

        tapTargetSize: MaterialTapTargetSize.shrinkWrap,

        visualDensity: VisualDensity.standard,

        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: 10),
        ),

        shape: WidgetStatePropertyAll(controlShape),

        side: WidgetStatePropertyAll(controlBorder),

        mouseCursor: cursor,
      ),
    ),

    checkboxTheme: CheckboxThemeData(
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,

      visualDensity: VisualDensity.compact,

      side: controlBorder,

      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(4)),
      ),
    ),

    radioTheme: RadioThemeData(
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,

      visualDensity: VisualDensity.compact,

      side: controlBorder,
    ),

    switchTheme: SwitchThemeData(
      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
      thumbColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return Colors.white;
        return light ? Colors.white : const Color(0xFFDDD6C8);
      }),
      trackColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return flowOrange;
        return light ? const Color(0xFFD3CABB) : const Color(0xFF4C5447);
      }),
      trackOutlineColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return flowOrange;
        return light ? flowLine : const Color(0xFF646D5A);
      }),
    ),

    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(0, 40),
        maximumSize: const Size(double.infinity, 40),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,

        visualDensity: VisualDensity.standard,

        padding: const EdgeInsets.symmetric(horizontal: 10),

        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),

        shape: shape,
      ).copyWith(mouseCursor: cursor),
    ),

    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 40),
        maximumSize: const Size(double.infinity, 40),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,

        visualDensity: VisualDensity.standard,

        padding: const EdgeInsets.symmetric(horizontal: 10),

        foregroundColor: base.colorScheme.onSurface,

        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),

        side: controlBorder,

        shape: shape,
      ).copyWith(mouseCursor: cursor),
    ),

    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(0, 40),
        maximumSize: const Size(double.infinity, 40),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,

        visualDensity: VisualDensity.standard,

        padding: const EdgeInsets.symmetric(horizontal: 10),

        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),

        shape: shape,
      ).copyWith(mouseCursor: cursor),
    ),
  );
}

class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key, required this.onClose});

  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: _settingsTheme(context),
      child: SettingsDialog(page: true, onClose: onClose),
    );
  }
}

class SettingsDialog extends StatefulWidget {
  const SettingsDialog({super.key, this.page = false, this.onClose});

  final bool page;
  final VoidCallback? onClose;

  @override
  State<SettingsDialog> createState() => _SettingsDialogState();
}

class _SettingsDialogState extends State<SettingsDialog> {
  late final TextEditingController _baseUrl;

  late final TextEditingController _apiKey;

  late final TextEditingController _model;

  late final TextEditingController _proxyUrl;

  late String _provider;

  late String _aiLanguage;

  late String _targetLanguage;

  late String _locale;

  late AppThemeMode _theme;

  late bool _proxyEnabled;


  late bool _autoExtract;

  late bool _includeKey;

  late int _refreshMinutes;

  late double _fontSize;

  bool _obscureKey = true;

  bool _busy = false;

  bool _testing = false;

  bool _saving = false;

  bool _importingOpml = false;

  List<String> _models = const [];

  static const _customModel = '__custom__';

  static const _providers = {
    'deepseek': ('DeepSeek', 'https://api.deepseek.com/v1', 'deepseek-chat'),

    'openai': ('OpenAI', 'https://api.openai.com/v1', 'gpt-4o-mini'),

    'siliconflow': (
      'SiliconFlow',

      'https://api.siliconflow.cn/v1',

      'Qwen/Qwen2.5-7B-Instruct',
    ),

    'ollama': ('Ollama（本地）', 'http://127.0.0.1:11434/v1', 'llama3.1'),

    'custom': ('自定义 / 兼容 OpenAI', '', ''),
  };

  @override
  void initState() {
    super.initState();

    final settings = context.read<AppState>().settings;

    _provider =
        settings.ai.provider == 'custom' &&
            settings.ai.baseUrl.contains('api.deepseek.com') &&
            settings.ai.model.startsWith('deepseek')
        ? 'deepseek'
        : settings.ai.provider;

    _baseUrl = TextEditingController(text: settings.ai.baseUrl);

    _apiKey = TextEditingController(text: settings.ai.apiKey);

    _model = TextEditingController(text: settings.ai.model);

    _proxyUrl = TextEditingController(text: settings.proxy.url);

    _proxyEnabled = settings.proxy.enabled;

    _aiLanguage = settings.aiLanguage;

    _targetLanguage = settings.targetLanguage;

    _locale = settings.locale == 'en' ? 'en' : 'zh';

    _theme = settings.theme;


    _autoExtract = settings.autoExtract;

    _refreshMinutes = settings.refreshMinutes;

    _fontSize = settings.fontSize;

    _includeKey = false;
  }

  @override
  void dispose() {
    _baseUrl.dispose();

    _apiKey.dispose();

    _model.dispose();

    _proxyUrl.dispose();

    super.dispose();
  }

  AiConfig _config() => AiConfig(
    provider: _provider,

    baseUrl: _baseUrl.text.trim(),

    apiKey: _apiKey.text.trim(),

    model: _model.text.trim(),

    temperature: 0.3,
  );

  List<String> get _modelOptions {
    final values = <String>{
      for (final model in _models) model,

      if (_model.text.trim().isNotEmpty) _model.text.trim(),
    };

    return values.toList();
  }

  Future<void> _save() async {
    final state = context.read<AppState>();

    if (_baseUrl.text.trim().isEmpty || _model.text.trim().isEmpty) {
      state.toast('请填写 AI 接口地址和模型', 'error');

      return;
    }

    setState(() => _saving = true);

    final next = state.settings.copy()
      ..theme = _theme
      ..locale = _locale
      ..ai = _config()
      ..aiLanguage = _aiLanguage
      ..targetLanguage = _targetLanguage
      ..fontSize = _fontSize
      ..autoExtract = _autoExtract
      ..refreshMinutes = _refreshMinutes
      ..proxy = ProxySettings(
        enabled: _proxyEnabled,

        url: _proxyUrl.text.trim(),
      );

    await state.saveSettings(next);

    if (!mounted) return;

    if (widget.page) {
      widget.onClose?.call();
    } else {
      Navigator.of(context).pop();
    }
  }

  Future<void> _testConnection() async {
    final state = context.read<AppState>();

    if (_apiKey.text.trim().isEmpty) {
      state.toast('请先填写 API Key', 'error');

      return;
    }

    setState(() => _testing = true);

    try {
      await testAiConnection(_config(), proxy: proxyForAi(state.settings));

      if (mounted) state.toast('连接成功，模型可用', 'success');
    } catch (exception) {
      if (mounted) state.toast(exception.toString(), 'error');
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  Future<void> _loadModels() async {
    final state = context.read<AppState>();

    if (_apiKey.text.trim().isEmpty) {
      state.toast('请先填写 API Key', 'error');

      return;
    }

    setState(() => _busy = true);

    try {
      final models = await fetchModels(
        _config(),

        proxy: proxyForAi(state.settings),
      );

      if (!mounted) return;

      if (models.isEmpty) {
        state.toast('接口没有返回模型列表，可自定义填写', 'info');

        return;
      }

      setState(() {
        _models = models;

        if (_model.text.trim().isEmpty) _model.text = models.first;
      });

      state.toast('已获取 ${models.length} 个模型', 'success');
    } catch (exception) {
      if (mounted) state.toast(exception.toString(), 'error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _customModelPrompt() async {
    final value = await showTextPrompt(
      context,

      title: '自定义模型',

      initial: _model.text.trim(),

      hint: '例如 deepseek-chat',
    );

    if (!mounted || value == null || value.trim().isEmpty) return;

    setState(() => _model.text = value.trim());
  }

  Future<void> _importBackup() async {
    final state = context.read<AppState>();

    final proceed = await showConfirm(
      context,

      title: '导入配置备份',

      message: '导入会替换当前的订阅源和分组设置，确定继续吗？',

      confirmLabel: '导入',

      danger: true,
    );

    if (!proceed || !mounted) return;

    try {
      await state.importBackupFromFile();
    } catch (exception) {
      if (mounted) state.toast(exception.toString(), 'error');
    }
  }

  Future<void> _importOpml() async {
    if (_importingOpml) return;

    setState(() => _importingOpml = true);

    try {
      await context.read<AppState>().importFromFile();
    } catch (exception) {
      if (mounted) {
        context.read<AppState>().toast(exception.toString(), 'error');
      }
    } finally {
      if (mounted) setState(() => _importingOpml = false);
    }
  }

  Future<void> _clearData() async {
    final state = context.read<AppState>();

    final proceed = await showConfirm(
      context,

      title: '清空本地数据',

      message: '将删除所有订阅源、分组和文章，AI 配置会保留。此操作不可撤销。',

      confirmLabel: '清空',

      danger: true,
    );

    if (!proceed || !mounted) return;

    await state.clearData();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    final dark = Theme.of(context).brightness == Brightness.dark;

    final colors = _DialogColors(dark);

    final height = MediaQuery.sizeOf(context).height;

    final content = Material(
      color: colors.background,

      clipBehavior: Clip.antiAlias,

      borderRadius: BorderRadius.circular(4),

      child: Column(
        children: [
          _header(colors),

          Divider(height: 1, color: colors.border),

          Expanded(
            child: SingleChildScrollView(
              padding: widget.page
                  ? const EdgeInsets.fromLTRB(16, 14, 16, 24)
                  : const EdgeInsets.fromLTRB(20, 14, 20, 20),

              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,

                children: [
                  _appearance(context, state, colors),

                  _reading(context, colors),

                  _ai(context, state, colors),

                  _network(context, colors),

                  _data(context, state, colors),

                  _about(context, state, colors),
                ],
              ),
            ),
          ),

          Divider(height: 1, color: colors.border),

          _footer(context, colors),
        ],
      ),
    );

    if (widget.page) {
      return Material(
        color: colors.background,
        child: SafeArea(child: content),
      );
    }

    return Dialog(
      elevation: 0,

      backgroundColor: Colors.transparent,

      insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),

      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: FlowLayout.settingsMax,
          maxHeight: height * 0.9,
        ),

        child: content,
      ),
    );
  }

  Widget _header(_DialogColors colors) {
    if (widget.page) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 16, 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconButton(
              tooltip: '返回',
              onPressed: widget.onClose ?? () => Navigator.of(context).pop(),
              icon: Icon(
                Icons.arrow_back_rounded,
                size: 22,
                color: colors.text,
              ),
            ),
            const SizedBox(width: 4),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '设置',
                    style: serifStyle(
                      size: 27,
                      weight: FontWeight.w600,
                      letterSpacing: -0.4,
                      color: colors.text,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '所有数据保存在本地设备，API Key 仅发送到你配置的 AI 服务。',
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12.5,
                      height: 1.5,
                      color: colors.muted,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 14, 10, 12),

      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,

        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,

              children: [
                Text(
                  '设置',

                  style: serifStyle(
                    size: 22,
                    weight: FontWeight.w600,
                    letterSpacing: -0.3,
                    color: colors.text,
                  ),
                ),

                const SizedBox(height: 5),

                Text(
                  '所有数据保存在本地设备，API Key 仅发送到你配置的 AI 服务。',

                  style: TextStyle(fontSize: 14, color: colors.muted),
                ),
              ],
            ),
          ),

          AppIconButton(
            icon: Icons.close_rounded,

            tooltip: '关闭',

            showTooltip: false,

            onPressed:
                widget.onClose ?? () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  Widget _footer(BuildContext context, _DialogColors colors) {
    if (widget.page) {
      return SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _saving ? null : _save,
              child: Text(_saving ? '保存中…' : '完成'),
            ),
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),

      child: Row(
        children: [
          Text(
            'V0.1.0',
            style: monoStyle(size: 9, color: colors.muted, letterSpacing: 0.6),
          ),

          const Spacer(),

          FilledButton(
            onPressed: _saving ? null : _save,

            child: Text(_saving ? '保存中…' : '完成'),
          ),
        ],
      ),
    );
  }

  Widget _appearance(
    BuildContext context,

    AppState state,

    _DialogColors colors,
  ) {
    return _section('外观', Icons.palette_outlined, colors, [
      _row(
        context,

        '主题',

        colors,

        _segmentRow<AppThemeMode>(
          segments: const [
            (
              value: AppThemeMode.light,
              label: '浅色',
              icon: Icons.light_mode_outlined,
            ),
            (
              value: AppThemeMode.dark,
              label: '深色',
              icon: Icons.dark_mode_outlined,
            ),
            (
              value: AppThemeMode.system,
              label: '跟随系统',
              icon: Icons.brightness_auto_outlined,
            ),
          ],
          selected: _theme,
          colors: colors,
          onChanged: (value) {
            setState(() => _theme = value);
            unawaited(state.setThemeMode(value));
          },
        ),

        width: 360,
      ),

      _row(
        context,

        '界面语言',

        colors,

        _segmentRow<String>(
          segments: const [
            (value: 'zh', label: '中文', icon: null),
            (value: 'en', label: 'English', icon: null),
          ],
          selected: _locale,
          colors: colors,
          onChanged: (locale) {
            setState(() => _locale = locale);
            unawaited(state.setLocale(locale));
          },
        ),
      ),

      Padding(
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),

        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,

          children: [
            Row(
              children: [
                Text(
                  '正文字号',

                  style: TextStyle(
                    fontSize: 14,

                    fontWeight: FontWeight.w500,

                    color: colors.text,
                  ),
                ),

                const Spacer(),

                Text(
                  '${_fontSize.round()} px',

                  style: TextStyle(fontSize: 12.5, color: colors.muted),
                ),
              ],
            ),

            Slider(
              mouseCursor: SystemMouseCursors.click,

              value: _fontSize,

              min: 14,

              max: 24,

              divisions: 10,

              activeColor: flowOrange,

              inactiveColor: colors.border,

              onChanged: (value) => setState(() => _fontSize = value),
            ),

            Container(
              width: double.infinity,

              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),

              decoration: BoxDecoration(
                color: colors.subtle,

                borderRadius: BorderRadius.circular(3),

                border: Border.all(color: colors.border),
              ),

              child: Text(
                '预览：好的阅读体验，是让文字安静地流动。',

                style: TextStyle(fontSize: _fontSize, color: colors.text),
              ),
            ),
          ],
        ),
      ),
    ]);
  }

  Widget _reading(BuildContext context, _DialogColors colors) {
    return _section('阅读', Icons.chrome_reader_mode_outlined, colors, [
      _row(
        context,

        '自动抓取全文',

        colors,

        _smallSwitch(
          value: _autoExtract,

          onChanged: (value) => setState(() => _autoExtract = value),
        ),

        caption: '当订阅源只提供摘要时，尝试从原文页面提取完整正文。',
      ),

      _row(
        context,

        '自动刷新',

        colors,

        DropdownButtonFormField<int>(
          mouseCursor: SystemMouseCursors.click,

          isExpanded: true,

          padding: EdgeInsets.zero,

          iconSize: 18,

          borderRadius: BorderRadius.circular(3),

          initialValue: [0, 15, 30, 60, 120].contains(_refreshMinutes)
              ? _refreshMinutes
              : 30,

          items: [
            DropdownMenuItem(
              value: 0,
              child: _localizedDropdownText(context.tr('关闭')),
            ),

            DropdownMenuItem(
              value: 15,
              child: _localizedDropdownText(context.tr('每 15 分钟')),
            ),

            DropdownMenuItem(
              value: 30,
              child: _localizedDropdownText(context.tr('每 30 分钟')),
            ),

            DropdownMenuItem(
              value: 60,
              child: _localizedDropdownText(context.tr('每 1 小时')),
            ),

            DropdownMenuItem(
              value: 120,
              child: _localizedDropdownText(context.tr('每 2 小时')),
            ),
          ],

          onChanged: (value) => setState(() => _refreshMinutes = value ?? 30),
        ),

        caption: '打开应用时按此间隔刷新订阅。',

        width: _dropdownWidth(context, _refreshLabel(context)),
      ),
    ]);
  }

  Widget _ai(BuildContext context, AppState state, _DialogColors colors) {
    return _section('AI 服务', Icons.auto_awesome_rounded, colors, [
      _row(
        context,

        '服务商',

        colors,

        DropdownButtonFormField<String>(
          initialValue: _provider,

          mouseCursor: SystemMouseCursors.click,

          isExpanded: true,

          padding: EdgeInsets.zero,

          iconSize: 18,

          borderRadius: BorderRadius.circular(3),

          items: [
            for (final entry in _providers.entries)
              DropdownMenuItem(
                value: entry.key,
                child: _localizedDropdownText(entry.value.$1),
              ),
          ],

          onChanged: (value) {
            if (value == null) return;

            setState(() {
              _provider = value;

              _models = const [];

              final preset = _providers[value]!;

              if (preset.$2.isNotEmpty) _baseUrl.text = preset.$2;

              if (preset.$3.isNotEmpty) _model.text = preset.$3;
            });
          },
        ),

        width: _dropdownWidth(
          context,
          context.tr(_providers[_provider]!.$1),
        ),
      ),

      _row(
        context,

        '接口地址',

        colors,

        TextField(
          controller: _baseUrl,

          style: const TextStyle(fontSize: 14),

          decoration: const InputDecoration(
            hintText: 'https://api.deepseek.com/v1',

            isDense: true,
          ),
        ),

        width: 260,
      ),

      _row(
        context,

        'API Key',

        colors,

        TextField(
          controller: _apiKey,

          obscureText: _obscureKey,

          style: const TextStyle(fontSize: 14),

          decoration: InputDecoration(
            hintText: 'sk-...',

            isDense: true,

            suffixIcon: IconButton(
              mouseCursor: SystemMouseCursors.click,

              icon: Icon(
                _obscureKey
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,

                size: 17,
              ),

              onPressed: () => setState(() => _obscureKey = !_obscureKey),
            ),
          ),
        ),

        width: 260,

        caption: '仅保存在本机数据库',
      ),

      _row(
        context,

        '模型',

        colors,

        Row(
          children: [
            Expanded(
              child: DropdownButtonFormField<String>(
                key: ValueKey(
                  'settings-model-$_provider-${_model.text}-${_models.length}',
                ),

                mouseCursor: SystemMouseCursors.click,

                initialValue: _modelOptions.contains(_model.text.trim())
                    ? _model.text.trim()
                    : null,

                isExpanded: true,

                padding: EdgeInsets.zero,

                iconSize: 18,

                borderRadius: BorderRadius.circular(3),

                hint: const Text('选择或自定义模型'),

                items: [
                  for (final model in _modelOptions)
                    DropdownMenuItem(
                      value: model,

                      child: _dropdownText(model),
                    ),

                  DropdownMenuItem(
                    value: _customModel,

                    child: _localizedDropdownText('自定义…'),
                  ),
                ],

                onChanged: (value) {
                  if (value == null) return;

                  if (value == _customModel) {
                    unawaited(_customModelPrompt());

                    return;
                  }

                  setState(() => _model.text = value);
                },
              ),
            ),

            const SizedBox(width: 8),

            OutlinedButton(
              onPressed: _busy ? null : _loadModels,

              style: OutlinedButton.styleFrom(
                minimumSize: const Size(84, 40),

                padding: const EdgeInsets.symmetric(horizontal: 8),

                textStyle: const TextStyle(fontSize: 13),
              ),

              child: _busy
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text(context.tr('获取模型')),
            ),
          ],
        ),

        width: _dropdownWidth(context, _model.text.trim()) + 108,
      ),

      _row(
        context,

        '连接测试',

        colors,

        OutlinedButton.icon(
          onPressed: _testing ? null : _testConnection,

          icon: _testing
              ? const SizedBox(
                  width: 13,

                  height: 13,

                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.bolt_rounded, size: 16),

          label: Text(_testing ? '测试中…' : '测试连接'),
        ),

        width: 230,

        caption: '发送一条最小请求验证 Key 与模型',
      ),

      _row(
        context,

        '摘要语言',

        colors,

        DropdownButtonFormField<String>(
          initialValue: _aiLanguage,

          mouseCursor: SystemMouseCursors.click,

          isExpanded: true,

          padding: EdgeInsets.zero,

          iconSize: 18,

          borderRadius: BorderRadius.circular(3),

          items: [
            DropdownMenuItem(
              value: 'auto',
              child: _dropdownText(context.tr('跟随原文')),
            ),

            for (final language in _languages)
              DropdownMenuItem(
                value: language.code,
                child: _dropdownText(language.label),
              ),
          ],

          onChanged: (value) => setState(() => _aiLanguage = value ?? 'auto'),
        ),

        width: _languageDropdownWidth(
          context,
          _languageLabel(context, _aiLanguage),
        ),
      ),

      _row(
        context,

        '翻译目标语言',

        colors,

        DropdownButtonFormField<String>(
          initialValue: _targetLanguage,

          mouseCursor: SystemMouseCursors.click,

          isExpanded: true,

          padding: EdgeInsets.zero,

          iconSize: 18,

          borderRadius: BorderRadius.circular(3),

          items: [
            for (final language in _languages)
              DropdownMenuItem(
                value: language.code,
                child: _dropdownText(language.label),
              ),
          ],

          onChanged: (value) =>
              setState(() => _targetLanguage = value ?? 'zh-CN'),
        ),

        width: _languageDropdownWidth(
          context,
          _languageLabel(context, _targetLanguage),
        ),
      ),
    ]);
  }

  Widget _network(BuildContext context, _DialogColors colors) {
    return _section('网络代理', Icons.lan_outlined, colors, [
      _row(
        context,

        '启用代理',

        colors,

        _smallSwitch(
          value: _proxyEnabled,

          onChanged: (value) => setState(() => _proxyEnabled = value),
        ),

        caption: '仅支持 HTTP/HTTPS 代理，凭据写在代理地址中。',
      ),

      _row(
        context,

        '代理地址',

        colors,

        TextField(
          controller: _proxyUrl,

          enabled: _proxyEnabled,

          style: const TextStyle(fontSize: 14),

          decoration: const InputDecoration(
            hintText: 'http://127.0.0.1:7890',

            isDense: true,
          ),
        ),

        width: 240,
      ),
    ]);
  }

  Widget _data(BuildContext context, AppState state, _DialogColors colors) {
    return _section('数据与备份', Icons.inventory_2_outlined, colors, [
      _row(
        context,

        '本地备份',

        colors,

        Wrap(
          spacing: 8,

          runSpacing: 8,

          children: [
            OutlinedButton.icon(
              onPressed: () => state.exportBackup(includeKey: _includeKey),

              icon: const Icon(Icons.save_alt_rounded, size: 16),

              label: const Text('导出配置'),
            ),

            OutlinedButton.icon(
              onPressed: _importBackup,

              icon: const Icon(Icons.restore_rounded, size: 16),

              label: const Text('导入配置'),
            ),
          ],
        ),

        caption: '备份包含设置、分组与订阅列表，不包含文章正文。',
      ),

      _row(
        context,

        '包含 API Key',

        colors,

        _smallSwitch(
          value: _includeKey,

          onChanged: (value) => setState(() => _includeKey = value),
        ),

        caption: '导出的 JSON 会包含 API Key 明文，请妥善保管。',
      ),

      _opmlActions(context, state, colors),

      Padding(
        padding: const EdgeInsets.fromLTRB(14, 8, 14, 6),

        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,

          children: [
            Row(
              children: [
                Icon(Icons.folder_outlined, size: 18, color: flowOrange),

                const SizedBox(width: 8),

                Expanded(
                  child: Text(
                    '本地存储',

                    style: TextStyle(
                      fontSize: 14,

                      fontWeight: FontWeight.w500,

                      color: colors.text,
                    ),
                  ),
                ),

                Text(
                  '${state.feeds.length} 个订阅源 · ${state.articles.length} 篇文章',

                  style: TextStyle(fontSize: 12.5, color: colors.muted),
                ),
              ],
            ),

            const SizedBox(height: 10),

            ClipRRect(
              borderRadius: BorderRadius.circular(3),

              child: LinearProgressIndicator(
                minHeight: 5,

                value: 0.08,

                backgroundColor: colors.subtle,

                color: flowOrange,
              ),
            ),

            const SizedBox(height: 7),

            Text(
              '订阅、文章与 API Key 都保存在本机数据库，不会上传到 FlowRead 服务器。',

              style: TextStyle(
                fontSize: 12.5,
                height: 1.4,
                color: colors.muted,
              ),
            ),
          ],
        ),
      ),
    ]);
  }

  Widget _opmlActions(
    BuildContext context,

    AppState state,

    _DialogColors colors,
  ) {
    final pillStyle = OutlinedButton.styleFrom(
      minimumSize: const Size(0, 40),

      padding: const EdgeInsets.symmetric(horizontal: 10),

      textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),

      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(3)),
      ),
    );

    final actions = Wrap(
      spacing: 8,

      runSpacing: 8,

      crossAxisAlignment: WrapCrossAlignment.center,

      children: [
        OutlinedButton.icon(
          style: pillStyle,

          onPressed: _importingOpml ? null : _importOpml,

          icon: _importingOpml
              ? const SizedBox(
                  width: 13,

                  height: 13,

                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.file_download_outlined, size: 15),

          label: Text(_importingOpml ? '导入中…' : '导入 OPML'),
        ),

        OutlinedButton.icon(
          style: pillStyle,

          onPressed: () => state.exportOpml(),

          icon: const Icon(Icons.upload_file_outlined, size: 15),

          label: const Text('导出 OPML'),
        ),

        TextButton.icon(
          onPressed: _clearData,

          style: TextButton.styleFrom(
            foregroundColor: const Color(0xFFD4553D),

            minimumSize: const Size(0, 40),

            padding: const EdgeInsets.symmetric(horizontal: 10),

            textStyle: const TextStyle(
              fontSize: 14,

              fontWeight: FontWeight.w500,
            ),

            shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(3)),
            ),
          ),

          icon: const Icon(Icons.delete_sweep_outlined, size: 15),

          label: const Text('清空本地数据'),
        ),
      ],
    );

    const label = 'OPML 与订阅';

    return SizedBox(
      width: double.infinity,

      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),

        child: LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth >= 560) {
              return Row(
                children: [
                  Text(
                    label,

                    style: TextStyle(
                      fontSize: 14,

                      fontWeight: FontWeight.w500,

                      color: colors.text,
                    ),
                  ),

                  const Spacer(),

                  actions,
                ],
              );
            }

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,

              children: [
                Text(
                  label,

                  style: TextStyle(
                    fontSize: 14,

                    fontWeight: FontWeight.w500,

                    color: colors.text,
                  ),
                ),

                const SizedBox(height: 8),

                actions,
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _about(BuildContext context, AppState state, _DialogColors colors) {
    return _section('关于 FlowRead', Icons.rss_feed_rounded, colors, [
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),

        child: Row(
          children: [
            const BrandMark(size: 34),

            const SizedBox(width: 10),

            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,

                children: [
                  Text(
                    'FlowRead 0.1.0',

                    style: TextStyle(
                      fontSize: 14,

                      fontWeight: FontWeight.w500,

                      color: colors.text,
                    ),
                  ),

                  Text(
                    '一个把所有数据都留在你自己设备上的本地 RSS 阅读器',

                    style: TextStyle(fontSize: 12.5, color: colors.muted),
                  ),

                  const SizedBox(height: 3),

                  Text(
                    '${state.feeds.length} 个订阅源 · ${state.articles.length} 篇文章',

                    style: TextStyle(fontSize: 12, color: colors.muted),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ]);
  }

  Widget _section(
    String title,

    IconData icon,

    _DialogColors colors,

    List<Widget> rows,
  ) {
    final children = <Widget>[];

    for (var i = 0; i < rows.length; i++) {
      if (i > 0) {
        children.add(Divider(height: 1, color: colors.border));
      }

      children.add(rows[i]);
    }

    return Padding(
      padding: const EdgeInsets.only(bottom: 16),

      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,

        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 0, 2, 8),

            child: Row(
              children: [
                Icon(icon, size: 14, color: colors.muted),

                const SizedBox(width: 7),

                Text(
                  title,

                  style: uiStyle(
                    size: 15,
                    weight: FontWeight.w600,
                    color: colors.muted,
                  ),
                ),
              ],
            ),
          ),

          Container(
            decoration: BoxDecoration(
              color: colors.card,

              borderRadius: BorderRadius.circular(3),

              border: Border.all(color: colors.border),
            ),

            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,

              children: children,
            ),
          ),
        ],
      ),
    );
  }

  Widget _row(
    BuildContext context,

    String label,

    _DialogColors colors,

    Widget control, {

    String? caption,

    double width = 260,
  }) {
    final labelBlock = Column(
      crossAxisAlignment: CrossAxisAlignment.start,

      children: [
        Text(
          label,

          style: TextStyle(
            fontSize: 14,

            fontWeight: FontWeight.w500,

            color: colors.text,
          ),
        ),

        if (caption != null) ...[
          const SizedBox(height: 2),

          Text(
            caption,
            style: TextStyle(
              fontSize: 12.5,
              height: 1.4,
              color: colors.muted,
            ),
          ),
        ],
      ],
    );

    final screenWidth = MediaQuery.sizeOf(context).width;

    final effectiveWidth = width.clamp(0.0, screenWidth - 136).toDouble();

    final isSwitch = control is Switch || control is _CompactSwitch;

    if (screenWidth < 620) {
      if (isSwitch) {
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),

          child: Row(
            children: [
              Expanded(child: labelBlock),

              const SizedBox(width: 12),

              control,
            ],
          ),
        );
      }

      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            labelBlock,
            const SizedBox(height: 10),
            SizedBox(width: double.infinity, child: control),
          ],
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),

      child: Row(
        children: [
          Expanded(child: labelBlock),

          const SizedBox(width: 18),

          SizedBox(
            width: effectiveWidth,

            child: Align(alignment: Alignment.centerRight, child: control),
          ),
        ],
      ),
    );
  }

  Widget _dropdownText(String text) {
    return Text.rich(
      TextSpan(text: text),
      maxLines: 1,
      softWrap: false,
      overflow: TextOverflow.ellipsis,
      textAlign: TextAlign.left,
    );
  }

  Widget _localizedDropdownText(String text) {
    return Text(
      text,
      maxLines: 1,
      softWrap: false,
      overflow: TextOverflow.ellipsis,
      textAlign: TextAlign.left,
    );
  }

  String _languageLabel(BuildContext context, String code) {
    if (code == 'auto') return context.tr('跟随原文');
    for (final language in _languages) {
      if (language.code == code) return language.label;
    }
    return code;
  }

  String _refreshLabel(BuildContext context) => switch (_refreshMinutes) {
    0 => context.tr('关闭'),
    15 => context.tr('每 15 分钟'),
    60 => context.tr('每 1 小时'),
    120 => context.tr('每 2 小时'),
    _ => context.tr('每 30 分钟'),
  };

  double _dropdownWidth(BuildContext context, String text) {
    final style =
        Theme.of(context).textTheme.titleMedium ??
        const TextStyle(fontSize: 16, height: 1.35);
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      maxLines: 1,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    return (painter.width + 44).clamp(150.0, 300.0);
  }

  double _languageDropdownWidth(BuildContext context, String text) {
    final style =
        Theme.of(context).textTheme.titleMedium ??
        const TextStyle(fontSize: 16, height: 1.35);
    final painter = TextPainter(
      text: TextSpan(text: text, style: style),
      maxLines: 1,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
    )..layout();
    return (painter.width + 66).clamp(132.0, 220.0);
  }

  Widget _smallSwitch({
    required bool value,

    required ValueChanged<bool>? onChanged,
  }) {
    return _CompactSwitch(value: value, onChanged: onChanged);
  }

  Widget _segmentRow<T>({
    required List<({T value, String label, IconData? icon})> segments,
    required T selected,
    required ValueChanged<T> onChanged,
    required _DialogColors colors,
  }) {
    final border = colors.dark ? const Color(0xFF41463A) : flowLine;
    return Container(
      height: 40,
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(3),
        border: Border.all(color: border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Row(
        children: [
          for (var i = 0; i < segments.length; i++) ...[
            if (i > 0)
              Container(width: 1, color: border, height: double.infinity),
            Expanded(
              child: InkWell(
                mouseCursor: SystemMouseCursors.click,
                onTap: () => onChanged(segments[i].value),
                child: Container(
                  height: double.infinity,
                  color: segments[i].value == selected
                      ? Theme.of(context).colorScheme.primary
                            .withValues(alpha: 0.16)
                      : Colors.transparent,
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      if (segments[i].icon != null) ...[
                        Icon(segments[i].icon, size: 13, color: colors.text),
                        const SizedBox(width: 4),
                      ],
                      Flexible(
                        child: Text(
                          segments[i].label,
                          maxLines: 1,
                          softWrap: false,
                          overflow: TextOverflow.visible,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                            color: colors.text,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CompactSwitch extends StatelessWidget {
  const _CompactSwitch({required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 42,
      height: 24,
      child: FittedBox(
        fit: BoxFit.contain,
        child: Switch.adaptive(value: value, onChanged: onChanged),
      ),
    );
  }
}

class _DialogColors {
  const _DialogColors(this.dark);

  final bool dark;

  Color get background => dark ? flowNight : flowPaper;

  Color get card => dark ? flowNightRaised : flowRaised;

  Color get subtle => dark ? flowNightSurface : const Color(0xFFEAE4D5);

  Color get border => dark ? const Color(0xFF41463A) : flowLine;

  Color get text => dark ? flowNightText : flowInk;

  Color get muted => dark ? flowNightMuted : flowMuted;
}
