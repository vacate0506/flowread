import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/app_state.dart';
import 'l10n/app_localizations.dart';
import 'models.dart';
import 'services/speech_service.dart';
import 'ui/shell.dart';
import 'ui/theme.dart';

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
            home: const Shell(),
          );
        },
      ),
    );
  }
}
