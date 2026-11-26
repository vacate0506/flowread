import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';

import 'package:provider/provider.dart';

import '../core/app_state.dart';
import 'feed_dialogs.dart';
import 'reader.dart';
import 'settings_dialog.dart';
import 'sidebar.dart';
import 'subscriptions_page.dart';
import 'theme.dart';
import 'timeline.dart';
import 'widgets.dart';

/// Responsive application shell: three panes on desktop, one page at a time on
/// phones. The chosen pane visibility is persisted through [AppState.settings].
class Shell extends StatefulWidget {
  const Shell({super.key});

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  bool _settingsDialogOpen = false;

  void _openDrawer() => _scaffoldKey.currentState?.openDrawer();

  void _maybeOpenSettings(AppState state) {
    if (!state.showSettings || _settingsDialogOpen) return;
    _settingsDialogOpen = true;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      await showSettingsDialog(context);
      if (!mounted) return;
      _settingsDialogOpen = false;
      context.read<AppState>().setShowSettings(false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final width = MediaQuery.sizeOf(context).width;
    final desktop = width >= FlowLayout.desktopBreakpoint;
    if (desktop) _maybeOpenSettings(state);
    final content = desktop
        ? _desktop(context, state, width)
        : _mobile(context, state);
    final handleBack =
        !desktop &&
        (state.selectedArticle != null ||
            state.showSettings ||
            state.showSubscriptions);
    return PopScope(
      canPop: !handleBack,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        if (state.showSettings) {
          state.setShowSettings(false);
        } else if (state.showSubscriptions) {
          state.closeSubscriptions();
        } else {
          state.selectArticle(null);
        }
      },
      child: Stack(
        children: [
          Positioned.fill(
            // The desktop layout is not a Scaffold, so it needs an explicit
            // Material ancestor. Without it Flutter falls back to its raw text
            // style, which renders red text with yellow underlines.
            child: Material(
              color: Theme.of(context).scaffoldBackgroundColor,
              child: content,
            ),
          ),
        ],
      ),
    );
  }

  static const double _sidebarMin = 220;
  static const double _sidebarMax = 380;
  static const double _listMin = 320;
  static const double _listMax = 560;
  static const double _readerMin = 360;

  void _resizeSidebar(AppState state, double delta, double total) {
    final listWidth = state.settings.listWidth.clamp(_listMin, _listMax);
    final maxWidth = math.max(
      _sidebarMin,
      math.min(_sidebarMax, total - listWidth - _readerMin),
    );
    final next = (state.settings.sidebarWidth + delta).clamp(
      _sidebarMin,
      maxWidth,
    );
    if (next == state.settings.sidebarWidth) return;
    setState(() => state.settings.sidebarWidth = next);
  }

  void _resizeList(AppState state, double delta, double total) {
    final sidebarWidth = state.settings.sidebarWidth.clamp(
      _sidebarMin,
      _sidebarMax,
    );
    final maxWidth = math.max(
      _listMin,
      math.min(_listMax, total - sidebarWidth - _readerMin),
    );
    final next = (state.settings.listWidth + delta).clamp(_listMin, maxWidth);
    if (next == state.settings.listWidth) return;
    setState(() => state.settings.listWidth = next);
  }

  Widget _divider(AppState state, {required bool sidebar}) {
    return _PaneDivider(
      onDrag: (delta) => sidebar
          ? _resizeSidebar(state, delta, MediaQuery.sizeOf(context).width)
          : _resizeList(state, delta, MediaQuery.sizeOf(context).width),
      onEnd: () {
        unawaited(state.saveSettings(state.settings));
      },
    );
  }

  Widget _desktop(BuildContext context, AppState state, double width) {
    final sidebar = !state.settings.sidebarHidden;
    final list = !state.settings.listHidden;
    final detail = _detail(context, state);
    var sidebarWidth = state.settings.sidebarWidth.clamp(
      _sidebarMin,
      _sidebarMax,
    );
    var listWidth = state.settings.listWidth.clamp(_listMin, _listMax);
    if (sidebar && list) {
      final available = width - 14;
      final overflow = sidebarWidth + listWidth - (available - _readerMin);
      if (overflow > 0) {
        listWidth = math.max(_listMin, listWidth - overflow);
        final remaining =
            sidebarWidth + listWidth - (available - _readerMin);
        if (remaining > 0) {
          sidebarWidth = math.max(_sidebarMin, sidebarWidth - remaining);
        }
      }
    }

    if (state.showSubscriptions) {
      return SafeArea(
        bottom: false,
        child: Row(
          children: [
            if (sidebar) ...[
              Sidebar(
                width: sidebarWidth,
                onAddFeed: () => showAddFeedDialog(context),
                onEditFeed: (feed) => showEditFeedDialog(context, feed),
                onClose: () => state.setSidebarHidden(true),
              ),
              _divider(state, sidebar: true),
            ] else
              _HiddenRail(
                icon: Icons.menu_open_rounded,
                tooltip: '显示侧栏',
                onPressed: () => state.setSidebarHidden(false),
              ),
            Expanded(
              child: SubscriptionsPage(onClose: state.closeSubscriptions),
            ),
          ],
        ),
      );
    }

    return SafeArea(
      bottom: false,
      child: Row(
        children: [
          if (sidebar) ...[
            Sidebar(
              width: sidebarWidth,
              onAddFeed: () => showAddFeedDialog(context),
              onEditFeed: (feed) => showEditFeedDialog(context, feed),
              onClose: () => state.setSidebarHidden(true),
            ),
            _divider(state, sidebar: true),
          ] else
            _HiddenRail(
              icon: Icons.menu_open_rounded,
              tooltip: '显示侧栏',
              onPressed: () => state.setSidebarHidden(false),
            ),
          if (list) ...[
            SizedBox(
              width: listWidth,
              child: Timeline(onAddFeed: () => showAddFeedDialog(context)),
            ),
            _divider(state, sidebar: false),
          ] else
            _HiddenRail(
              icon: Icons.article_outlined,
              tooltip: '显示文章列表',
              onPressed: () => state.setListHidden(false),
            ),
          Expanded(child: detail),
        ],
      ),
    );
  }

  Widget _detail(BuildContext context, AppState state) {
    final article = state.selectedArticle;
    if (article != null) {
      return Reader(
        key: ValueKey(article.id),
        article: article,
        onBack: () => state.selectArticle(null),
      );
    }
    return _EmptyReader(
      canShowList: state.settings.listHidden,
      onShowList: () => state.setListHidden(false),
      onShowSidebar: () => state.setSidebarHidden(false),
      sidebarHidden: state.settings.sidebarHidden,
    );
  }

  Widget _mobile(BuildContext context, AppState state) {
    final article = state.selectedArticle;
    final reading =
        article != null && !state.showSettings && !state.showSubscriptions;
    return Scaffold(
      key: _scaffoldKey,
      drawer: Drawer(
        width: MediaQuery.sizeOf(context).width.clamp(280.0, 320.0),
        child: SafeArea(
          right: false,
          child: Sidebar(
            onAddFeed: () {
              Navigator.pop(context);
              showAddFeedDialog(context);
            },
            onEditFeed: (feed) {
              Navigator.pop(context);
              showEditFeedDialog(context, feed);
            },
            onClose: () => Navigator.pop(context),
          ),
        ),
      ),
      body: SafeArea(
        bottom: false,
        child: reading
            ? Reader(
                key: ValueKey(article.id),
                article: article,
                onBack: () => state.selectArticle(null),
              )
            : _mobilePage(context, state),
      ),
      bottomNavigationBar: reading || state.showSettings
          ? null
          : _MobileNav(state: state),
    );
  }

  Widget _mobilePage(BuildContext context, AppState state) {
    if (state.showSettings) {
      return SettingsPage(onClose: () => state.setShowSettings(false));
    }
    if (state.showSubscriptions) {
      return SubscriptionsPage(onClose: state.closeSubscriptions);
    }
    return Timeline(
      onAddFeed: () => showAddFeedDialog(context),
      desktop: false,
      onMenu: _openDrawer,
    );
  }
}

class _HiddenRail extends StatelessWidget {
  const _HiddenRail({
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });
  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 46,
      decoration: BoxDecoration(
        color: paperOf(context),
        border: Border(right: BorderSide(color: lineOf(context))),
      ),
      child: Column(
        children: [
          const SizedBox(height: 10),
          AppIconButton(icon: icon, tooltip: tooltip, onPressed: onPressed),
        ],
      ),
    );
  }
}

class _EmptyReader extends StatelessWidget {
  const _EmptyReader({
    required this.canShowList,
    required this.onShowList,
    required this.onShowSidebar,
    required this.sidebarHidden,
  });

  final bool canShowList;
  final VoidCallback onShowList;
  final VoidCallback onShowSidebar;
  final bool sidebarHidden;

  @override
  Widget build(BuildContext context) {
    return Container(
      color: paperOf(context),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '阅读台',
                  style: monoStyle(
                    size: 9,
                    weight: FontWeight.w600,
                    color: flowOrange,
                    letterSpacing: 2,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  '选择一篇文章',
                  style: serifStyle(
                    size: 30,
                    weight: FontWeight.w600,
                    letterSpacing: -0.6,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 9),
                Text(
                  '从左侧时间线挑选一篇文章。订阅更新会安静地汇集在这里。',
                  style: TextStyle(
                    fontSize: 14,
                    height: 1.7,
                    color: mutedOf(context),
                  ),
                ),
                const SizedBox(height: 22),
                Container(width: 30, height: 2, color: flowOrange),
                const SizedBox(height: 10),
                Text(
                  'AI 摘要  /  双语翻译  /  语音朗读',
                  style: monoStyle(
                    size: 9,
                    color: mutedOf(context),
                    letterSpacing: 0.4,
                  ),
                ),
                if (canShowList || sidebarHidden) ...[
                  const SizedBox(height: 24),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (canShowList)
                        OutlinedButton.icon(
                          onPressed: onShowList,
                          icon: const Icon(
                            Icons.view_agenda_outlined,
                            size: 15,
                          ),
                          label: const Text('显示文章列表'),
                        ),
                      if (sidebarHidden)
                        OutlinedButton.icon(
                          onPressed: onShowSidebar,
                          icon: const Icon(Icons.menu_open_rounded, size: 15),
                          label: const Text('显示侧栏'),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _MobileNav extends StatelessWidget {
  const _MobileNav({required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    final index = state.showSettings
        ? 3
        : state.showSubscriptions
        ? 2
        : state.starredOnly
        ? 1
        : 0;
    return Container(
      decoration: BoxDecoration(
        color: paperOf(context),
        border: Border(top: BorderSide(color: lineOf(context))),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 64,
          child: Row(
            children: [
              _item(
                context,
                0,
                Icons.article_outlined,
                Icons.article_rounded,
                '时间线',
                index,
                () {
                  state.setShowSettings(false);
                  state.selectTimeline();
                },
              ),
              _item(
                context,
                1,
                Icons.star_border_rounded,
                Icons.star_rounded,
                '收藏',
                index,
                () {
                  state.setShowSettings(false);
                  state.selectStarred();
                },
              ),
              _item(
                context,
                2,
                Icons.rss_feed_rounded,
                Icons.rss_feed_rounded,
                '订阅',
                index,
                () {
                  state.setShowSettings(false);
                  state.openSubscriptions();
                },
              ),
              _item(
                context,
                3,
                Icons.tune_rounded,
                Icons.tune_rounded,
                '设置',
                index,
                () {
                  state.setMobileSidebar(false);
                  state.setShowSettings(true);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _item(
    BuildContext context,
    int value,
    IconData icon,
    IconData activeIcon,
    String label,
    int current,
    VoidCallback onTap,
  ) {
    final selected = value == current;
    final color = selected ? flowOrange : mutedOf(context);
    return Expanded(
      child: InkWell(
        mouseCursor: SystemMouseCursors.click,
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              width: 18,
              height: 2,
              color: selected ? flowOrange : Colors.transparent,
            ),
            const SizedBox(height: 7),
            Icon(selected ? activeIcon : icon, size: 22, color: color),
            const SizedBox(height: 3),
            Text(
              label,
              style: uiStyle(
                size: 11,
                weight: selected ? FontWeight.w600 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PaneDivider extends StatefulWidget {
  const _PaneDivider({required this.onDrag, required this.onEnd});

  final ValueChanged<double> onDrag;
  final VoidCallback onEnd;

  @override
  State<_PaneDivider> createState() => _PaneDividerState();
}

class _PaneDividerState extends State<_PaneDivider> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    return MouseRegion(
      cursor: SystemMouseCursors.resizeColumn,
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onHorizontalDragUpdate: (details) => widget.onDrag(details.delta.dx),
        onHorizontalDragEnd: (_) => widget.onEnd(),
        child: Container(
          width: 7,
          alignment: Alignment.center,
          color: Colors.transparent,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 120),
            width: _hovered ? 2 : 1,
            color: _hovered ? flowOrange : lineOf(context),
          ),
        ),
      ),
    );
  }
}
