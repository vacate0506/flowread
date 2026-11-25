import 'package:flutter/material.dart';

import '../models.dart';

const Color flowOrange = Color(0xFFFF5C00);
const Color flowInk = Color(0xFF211E1A);
const Color flowMuted = Color(0xFF77716A);
const Color flowPaper = Color(0xFFFBFAF7);
const Color flowLine = Color(0xFFEAE6DF);

ThemeData buildAppTheme(AppThemeMode mode) {
  final brightness = switch (mode) {
    AppThemeMode.dark => Brightness.dark,
    AppThemeMode.light => Brightness.light,
    AppThemeMode.system =>
      WidgetsBinding.instance.platformDispatcher.platformBrightness,
  };
  final dark = brightness == Brightness.dark;
  final scheme =
      ColorScheme.fromSeed(
        seedColor: flowOrange,
        brightness: brightness,
        surface: dark ? const Color(0xFF211E1A) : flowPaper,
      ).copyWith(
        primary: flowOrange,
        secondary: flowOrange,
        surfaceTint: Colors.transparent,
      );
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: 'Microsoft YaHei',
    scaffoldBackgroundColor: dark ? const Color(0xFF1B1916) : flowPaper,
    splashFactory: InkSparkle.splashFactory,
  );
  return base.copyWith(
    textTheme: base.textTheme.apply(
      bodyColor: dark ? const Color(0xFFE4DDD1) : flowInk,
      displayColor: dark ? const Color(0xFFEDE7DC) : flowInk,
    ),
    dividerColor: dark ? const Color(0xFF3A342C) : flowLine,
    appBarTheme: AppBarTheme(
      backgroundColor: dark ? const Color(0xFF211E1A) : flowPaper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: TextStyle(
        fontSize: 17,
        fontWeight: FontWeight.w700,
        color: dark ? const Color(0xFFEDE7DC) : flowInk,
      ),
      iconTheme: IconThemeData(
        color: dark ? const Color(0xFFCFC6B9) : const Color(0xFF3E3A34),
      ),
    ),
    cardTheme: CardThemeData(
      color: dark ? const Color(0xFF27231E) : Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: dark ? const Color(0xFF27231E) : Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(
          color: dark ? const Color(0xFF403A32) : flowLine,
        ),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(
          color: dark ? const Color(0xFF403A32) : flowLine,
        ),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: const BorderSide(color: flowOrange, width: 1.5),
      ),
      hintStyle: TextStyle(
        color: dark ? const Color(0xFF948A7C) : const Color(0xFF9C968D),
        fontSize: 13,
      ),
      labelStyle: TextStyle(
        color: dark ? const Color(0xFFB4AA9C) : flowMuted,
        fontSize: 13,
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: flowOrange,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 42),
        padding: const EdgeInsets.symmetric(horizontal: 18),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(9)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
      ).copyWith(
        mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 42),
        padding: const EdgeInsets.symmetric(horizontal: 16),
        foregroundColor: dark ? const Color(0xFFE4DDD1) : flowInk,
        side: BorderSide(
          color: dark ? const Color(0xFF443D34) : const Color(0xFFDCD6CD),
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(9)),
        textStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
      ).copyWith(
        mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: flowOrange,
        textStyle: const TextStyle(fontWeight: FontWeight.w600),
      ).copyWith(
        mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
      ),
    ),
    iconButtonTheme: IconButtonThemeData(
      style: const ButtonStyle(
        mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(
      side: BorderSide(
        color: dark ? const Color(0xFF443D34) : const Color(0xFFE2DDD4),
      ),
      backgroundColor: dark ? const Color(0xFF27231E) : Colors.white,
      selectedColor: flowOrange.withValues(alpha: 0.12),
      labelStyle: TextStyle(
        fontSize: 12,
        color: dark ? const Color(0xFFCFC6B9) : const Color(0xFF4B4640),
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: dark ? const Color(0xFF27231E) : Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    checkboxTheme: const CheckboxThemeData(
      mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
    ),
    radioTheme: const RadioThemeData(
      mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
    ),
    switchTheme: const SwitchThemeData(
      mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    scrollbarTheme: ScrollbarThemeData(
      thumbColor: WidgetStatePropertyAll(
        (dark ? Colors.white : Colors.black).withValues(alpha: 0.16),
      ),
      thickness: const WidgetStatePropertyAll(6),
      radius: const Radius.circular(8),
    ),
  );
}

TextStyle mutedStyle(
  BuildContext context, {
  double size = 12,
  FontWeight weight = FontWeight.w400,
}) => TextStyle(
  fontSize: size,
  fontWeight: weight,
  color: Theme.of(context).brightness == Brightness.dark
      ? const Color(0xFFA79D8F)
      : flowMuted,
);
