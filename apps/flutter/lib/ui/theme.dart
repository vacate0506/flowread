import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models.dart';

// Ink & Wire — a quiet reading desk.
// Warm paper, a deep pine rail, serif headlines and cinnabar proof marks.
const Color flowOrange = Color(0xFFA94732);
const Color flowAccent = flowOrange;
const Color flowInk = Color(0xFF18231C);
const Color flowMuted = Color(0xFF697064);
const Color flowPaper = Color(0xFFF2EDE1);
const Color flowPaperRaised = Color(0xFFFCF8EE);
const Color flowRaised = flowPaperRaised;
const Color flowLine = Color(0xFFD8CEBC);
const Color flowPine = Color(0xFF1D2D22);
const Color flowPineDeep = Color(0xFF0B1510);
const Color flowRailText = Color(0xFFF3EDDF);
const Color flowRailMuted = Color(0xFFA7B2A0);
const Color flowRailLine = Color(0xFF344738);
const Color flowMoss = Color(0xFF64755F);
const Color flowNight = Color(0xFF1C1F18);
const Color flowNightSurface = Color(0xFF24271F);
const Color flowNightRaised = Color(0xFF2D3025);
const Color flowNightText = Color(0xFFE7E1D4);
const Color flowNightMuted = Color(0xFFA6A394);
const Color flowDanger = Color(0xFFB54530);

/// Every readable label stays at or above this size.
const double flowTypeFloor = 12;

Color paperOf(BuildContext context) =>
    Theme.of(context).scaffoldBackgroundColor;

Color raisedOf(BuildContext context) =>
    Theme.of(context).colorScheme.surfaceContainerLow;

Color lineOf(BuildContext context) => Theme.of(context).dividerColor;

Color inkOf(BuildContext context) => Theme.of(context).colorScheme.onSurface;

Color mutedOf(BuildContext context) =>
    Theme.of(context).colorScheme.onSurfaceVariant;

/// Cinnabar is a mark, not a fill, on a pale ground.
Color accentTextOf(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
    ? const Color(0xFFE08A73)
    : flowOrange;

const String flowSerif = 'Noto Serif SC';
const List<String> flowSerifFallback = <String>[
  'Noto Serif CJK SC',
  'Source Han Serif SC',
  'Songti SC',
  'STSong',
  'SimSun',
  'Georgia',
  'Times New Roman',
  'serif',
];
const String flowMono = 'Cascadia Mono';
const List<String> flowMonoFallback = <String>[
  'Cascadia Code',
  'Consolas',
  'Menlo',
  'Roboto Mono',
  'monospace',
];

TextStyle serifStyle({
  double? size,
  FontWeight weight = FontWeight.w500,
  Color? color,
  double? height,
  double? letterSpacing,
}) => TextStyle(
  fontFamily: flowSerif,
  fontFamilyFallback: flowSerifFallback,
  fontSize: math.max(flowTypeFloor, size ?? 15),
  fontWeight: weight,
  height: height,
  letterSpacing: letterSpacing,
  color: color,
);

TextStyle monoStyle({
  double size = 13,
  FontWeight weight = FontWeight.w500,
  Color? color,
  double? height,
  double? letterSpacing,
}) => TextStyle(
  fontFamily: flowMono,
  fontFamilyFallback: flowMonoFallback,
  fontSize: math.max(flowTypeFloor, size),
  fontWeight: weight,
  height: height,
  letterSpacing: letterSpacing,
  color: color,
);

/// UI copy uses a humanist sans; mono is reserved for counters and proof-sheet
/// marks so the interface does not read as a terminal.
TextStyle uiStyle({
  double size = 14,
  FontWeight weight = FontWeight.w400,
  Color? color,
  double? height,
  double? letterSpacing,
}) => TextStyle(
  fontFamily: 'Microsoft YaHei',
  fontFamilyFallback: const ['Noto Sans CJK SC', 'Segoe UI', 'Roboto'],
  fontSize: math.max(flowTypeFloor, size),
  fontWeight: weight,
  height: height,
  letterSpacing: letterSpacing,
  color: color,
);

/// One scale shared by every surface. Windows applies its 1.15 text scale on
/// top of these values; Android uses them as-is.
abstract final class FlowType {
  static const double micro = 11;
  static const double meta = 12;
  static const double label = 13;
  static const double body = 14.5;
  static const double reader = 17;
  static const double listTitle = 17;
  static const double section = 20;
  static const double page = 26;
  static const double display = 34;
}

/// Pane geometry. The reading column grows; navigation stays deliberately
/// compact so a 1440px window gives the article most of the room.
abstract final class FlowLayout {
  static const double rail = 252;
  static const double railCompact = 228;
  static const double index = 400;
  static const double indexCompact = 360;
  static const double readerMax = 760;
  static const double settingsMax = 760;
  static const double desktopBreakpoint = 1000;
}

ThemeData buildAppTheme(AppThemeMode mode) {
  final brightness = switch (mode) {
    AppThemeMode.dark => Brightness.dark,
    AppThemeMode.light => Brightness.light,
    AppThemeMode.system =>
      WidgetsBinding.instance.platformDispatcher.platformBrightness,
  };
  final dark = brightness == Brightness.dark;
  final paper = dark ? flowNight : flowPaper;
  final raised = dark ? flowNightSurface : flowPaperRaised;
  final ink = dark ? flowNightText : flowInk;
  final muted = dark ? flowNightMuted : flowMuted;
  final line = dark ? const Color(0xFF343C34) : flowLine;
  final scheme =
      ColorScheme.fromSeed(
        seedColor: flowOrange,
        brightness: brightness,
        surface: paper,
      ).copyWith(
        primary: flowOrange,
        onPrimary: const Color(0xFFFFF8EE),
        secondary: flowMoss,
        onSecondary: const Color(0xFFFFF8EE),
        surface: paper,
        onSurface: ink,
        onSurfaceVariant: muted,
        outline: line,
        outlineVariant: line,
        surfaceContainerLowest: dark ? flowNight : flowPaperRaised,
        surfaceContainerLow: raised,
        surfaceContainer: raised,
        surfaceContainerHigh: dark ? flowNightRaised : const Color(0xFFEAE4D5),
        surfaceContainerHighest: dark
            ? const Color(0xFF28332B)
            : const Color(0xFFE2DBC9),
        error: flowDanger,
        onError: const Color(0xFFFFF8EE),
      );
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: 'Microsoft YaHei',
    fontFamilyFallback: const [
      'Noto Sans CJK SC',
      'Segoe UI',
      'Roboto',
    ],
    scaffoldBackgroundColor: paper,
    canvasColor: paper,
    visualDensity: VisualDensity.standard,
    splashFactory: InkSparkle.splashFactory,
  );
  final textTheme = base.textTheme.copyWith(
    displayLarge: serifStyle(
      size: 42,
      weight: FontWeight.w700,
      height: 1.08,
      letterSpacing: -1.0,
      color: ink,
    ),
    displayMedium: serifStyle(
      size: 34,
      weight: FontWeight.w700,
      height: 1.12,
      letterSpacing: -0.6,
      color: ink,
    ),
    displaySmall: serifStyle(
      size: 28,
      weight: FontWeight.w700,
      height: 1.16,
      letterSpacing: -0.3,
      color: ink,
    ),
    headlineMedium: serifStyle(
      size: 23,
      weight: FontWeight.w700,
      height: 1.2,
      color: ink,
    ),
    headlineSmall: serifStyle(
      size: 20,
      weight: FontWeight.w700,
      height: 1.25,
      color: ink,
    ),
    titleLarge: serifStyle(
      size: 18,
      weight: FontWeight.w700,
      height: 1.3,
      color: ink,
    ),
    titleMedium: serifStyle(
      size: 16,
      weight: FontWeight.w600,
      height: 1.35,
      color: ink,
    ),
    titleSmall: serifStyle(
      size: 14.5,
      weight: FontWeight.w600,
      height: 1.4,
      color: ink,
    ),
    bodyLarge: TextStyle(fontSize: 15.5, height: 1.7, color: ink),
    bodyMedium: TextStyle(fontSize: 14, height: 1.65, color: ink),
    bodySmall: TextStyle(fontSize: 14, height: 1.55, color: muted),
    labelLarge: const TextStyle(
      fontFamily: flowMono,
      fontFamilyFallback: flowMonoFallback,
      fontSize: 14,
      fontWeight: FontWeight.w600,
      letterSpacing: 0.2,
    ),
    labelMedium: const TextStyle(
      fontFamily: flowMono,
      fontFamilyFallback: flowMonoFallback,
      fontSize: 14,
      fontWeight: FontWeight.w500,
      letterSpacing: 0.2,
    ),
    labelSmall: const TextStyle(
      fontFamily: flowMono,
      fontFamilyFallback: flowMonoFallback,
      fontSize: 14,
      fontWeight: FontWeight.w500,
      letterSpacing: 0.2,
    ),
  );
  return base.copyWith(
    textTheme: textTheme,
    dividerColor: line,
    appBarTheme: AppBarTheme(
      backgroundColor: paper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: serifStyle(
        size: 19,
        weight: FontWeight.w600,
        color: ink,
      ),
      iconTheme: IconThemeData(color: muted),
    ),
    cardTheme: CardThemeData(
      color: raised,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(3),
        side: BorderSide(color: line),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: dark ? flowNightSurface : flowPaperRaised,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(3)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: dark ? flowNightSurface : flowPaperRaised,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(4)),
      ),
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: raised,
      surfaceTintColor: Colors.transparent,
      textStyle: TextStyle(fontSize: 14, color: ink),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(3),
        side: BorderSide(color: line),
      ),
    ),
    tooltipTheme: TooltipThemeData(
      decoration: BoxDecoration(
        color: dark ? flowRailText : flowPine,
        borderRadius: BorderRadius.circular(2),
      ),
      textStyle: TextStyle(
        color: dark ? flowPine : flowPaper,
        fontSize: 14,
      ),
      waitDuration: const Duration(milliseconds: 450),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: raised,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),
        borderSide: BorderSide(color: line),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),
        borderSide: BorderSide(color: line),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(3),
        borderSide: const BorderSide(color: flowOrange, width: 1.2),
      ),
      hintStyle: TextStyle(color: muted.withValues(alpha: 0.9), fontSize: 14),
      labelStyle: TextStyle(color: muted, fontSize: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style:
          FilledButton.styleFrom(
            backgroundColor: flowOrange,
            foregroundColor: const Color(0xFFFFF8EE),
            minimumSize: const Size(0, 32),
            padding: const EdgeInsets.symmetric(horizontal: 13),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(3),
            ),
            textStyle: const TextStyle(
              fontFamily: flowMono,
              fontFamilyFallback: flowMonoFallback,
              fontWeight: FontWeight.w600,
              fontSize: 14,
              letterSpacing: 0.1,
            ),
          ).copyWith(
            mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
          ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style:
          OutlinedButton.styleFrom(
            minimumSize: const Size(0, 32),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            foregroundColor: ink,
            side: BorderSide(color: line),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(3),
            ),
            textStyle: const TextStyle(
              fontFamily: flowMono,
              fontFamilyFallback: flowMonoFallback,
              fontWeight: FontWeight.w500,
              fontSize: 14,
            ),
          ).copyWith(
            mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
          ),
    ),
    textButtonTheme: TextButtonThemeData(
      style:
          TextButton.styleFrom(
            foregroundColor: dark ? const Color(0xFFE08A73) : flowOrange,
            textStyle: const TextStyle(
              fontFamily: flowMono,
              fontFamilyFallback: flowMonoFallback,
              fontWeight: FontWeight.w500,
              fontSize: 14,
            ),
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
      side: BorderSide(color: line),
      backgroundColor: raised,
      selectedColor: flowOrange.withValues(alpha: 0.10),
      labelStyle: TextStyle(fontSize: 14, color: muted),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(3)),
    ),
    checkboxTheme: CheckboxThemeData(
      mouseCursor: const WidgetStatePropertyAll(SystemMouseCursors.click),
      fillColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? flowOrange
            : Colors.transparent,
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(2)),
      side: BorderSide(color: muted),
    ),
    radioTheme: const RadioThemeData(
      mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
    ),
    switchTheme: const SwitchThemeData(
      mouseCursor: WidgetStatePropertyAll(SystemMouseCursors.click),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: flowOrange,
      linearTrackColor: Colors.transparent,
    ),
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: flowOrange,
      selectionColor: flowOrange.withValues(alpha: 0.24),
      selectionHandleColor: flowOrange,
    ),
    scrollbarTheme: ScrollbarThemeData(
      thumbColor: WidgetStatePropertyAll(
        flowOrange.withValues(alpha: dark ? 0.4 : 0.3),
      ),
      thickness: const WidgetStatePropertyAll(4),
      radius: const Radius.circular(1),
    ),
  );
}

/// The rail is the one surface that remains black in both themes.
ThemeData buildRailTheme(BuildContext context) {
  final base = Theme.of(context);
  final scheme =
      ColorScheme.fromSeed(
        seedColor: flowOrange,
        brightness: Brightness.dark,
        surface: flowPine,
      ).copyWith(
        primary: flowOrange,
        onPrimary: const Color(0xFFFFF8EE),
        surface: flowPine,
        onSurface: flowRailText,
        onSurfaceVariant: flowRailMuted,
        outline: flowRailLine,
        outlineVariant: flowRailLine,
      );
  return base.copyWith(
    brightness: Brightness.dark,
    colorScheme: scheme,
    canvasColor: flowPine,
    scaffoldBackgroundColor: flowPine,
    dividerColor: flowRailLine,
    textTheme: base.textTheme.apply(
      bodyColor: flowRailText,
      displayColor: flowRailText,
      fontFamily: 'Microsoft YaHei',
    ),
    iconTheme: const IconThemeData(color: flowRailMuted),
    popupMenuTheme: base.popupMenuTheme.copyWith(
      color: flowPineDeep,
      textStyle: const TextStyle(color: flowRailText, fontSize: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(3),
        side: const BorderSide(color: flowRailLine),
      ),
    ),
  );
}

TextStyle mutedStyle(
  BuildContext context, {
  double size = 13,
  FontWeight weight = FontWeight.w400,
}) => TextStyle(
  fontSize: math.max(flowTypeFloor, size),
  fontWeight: weight,
  color: Theme.of(context).brightness == Brightness.dark
      ? flowNightMuted
      : flowMuted,
);
