import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/app_state.dart';
import 'l10n/app_localizations.dart';
import 'models.dart';
import 'services/speech_service.dart';
import 'ui/shell.dart';
import 'ui/theme.dart';
import 'ui/widgets.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final state = AppState();
  await state.init();
  runApp(FlowReadApp(state: state));
}

class FlowReadApp extends StatelessWidget {
  const FlowReadApp({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: state),
        ChangeNotifierProvider(create: (_) => SpeechService()),
      ],
      child: Consumer<AppState>(
        builder: (context, app, _) {
          return MaterialApp(
            title: 'FlowRead',
            debugShowCheckedModeBanner: false,
            theme: buildAppTheme(AppThemeMode.light),
            darkTheme: buildAppTheme(AppThemeMode.dark),
            themeMode: switch (app.settings.theme) {
              AppThemeMode.light => ThemeMode.light,
              AppThemeMode.dark => ThemeMode.dark,
              AppThemeMode.system => ThemeMode.system,
            },
            locale: app.settings.locale == 'en'
                ? const Locale('en', 'US')
                : const Locale('zh', 'CN'),
            supportedLocales: const [Locale('zh', 'CN'), Locale('en', 'US')],
            localizationsDelegates: const [
              AppLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            builder: (context, child) => _DesktopTextScale(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  child ?? const SizedBox.shrink(),
                  const FlowToastHost(),
                ],
              ),
            ),
            home: const Shell(),
          );
        },
      ),
    );
  }
}

/// Windows runs a slightly larger reading interface than mobile.
class _DesktopTextScale extends StatelessWidget {
  const _DesktopTextScale({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (defaultTargetPlatform != TargetPlatform.windows) return child;
    final media = MediaQuery.of(context);
    return MediaQuery(
      data: media.copyWith(textScaler: const TextScaler.linear(1.15)),
      child: child,
    );
  }
}
