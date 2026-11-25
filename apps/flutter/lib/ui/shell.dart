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
    _maybeOpenSettings(state);
    final width = MediaQuery.sizeOf(context).width;
    final desktop = width >= 1000;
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
          const FlowToastHost(),
        ],
      ),
    );
  }

  Widget _desktop(BuildContext context, AppState state, double width) {
    final sidebar = !state.settings.sidebarHidden;
    final list = !state.settings.listHidden;
    final detail = _detail(context, state);

    if (state.showSubscriptions) {
      return SafeArea(
        bottom: false,
        child: Row(
          children: [
            if (sidebar)
              Sidebar(
                onAddFeed: () => showAddFeedDialog(context),
                onEditFeed: (feed) => showEditFeedDialog(context, feed),
                onClose: () => state.setSidebarHidden(true),
              )
            else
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

    final timelineWidth = width >= 1440
        ? 408.0
        : (width >= 1200 ? 378.0 : 340.0);
    return SafeArea(
      bottom: false,
      child: Row(
        children: [
          if (sidebar)
            Sidebar(
              onAddFeed: () => showAddFeedDialog(context),
              onEditFeed: (feed) => showEditFeedDialog(context, feed),
              onClose: () => state.setSidebarHidden(true),
            )
          else
            _HiddenRail(
              icon: Icons.menu_open_rounded,
              tooltip: '显示侧栏',
              onPressed: () => state.setSidebarHidden(false),
            ),
          if (list)
            SizedBox(
              width: timelineWidth,
              child: Timeline(onAddFeed: () => showAddFeedDialog(context)),
            )
          else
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
        width: 292,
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
      bottomNavigationBar: reading ? null : _MobileNav(state: state),
    );
  }

  Widget _mobilePage(BuildContext context, AppState state) {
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: 46,
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF161412) : const Color(0xFFF7F4EE),
        border: Border(
          right: BorderSide(color: Theme.of(context).dividerColor),
        ),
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      color: dark ? const Color(0xFF1A1815) : Colors.white,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const BrandMark(size: 46),
              const SizedBox(height: 18),
              const Text(
                '选择一篇文章开始阅读',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              Text(
                'AI 摘要、双语翻译与语音朗读都在手边。',
                style: mutedStyle(context, size: 12),
                textAlign: TextAlign.center,
              ),
              if (canShowList || sidebarHidden) ...[
                const SizedBox(height: 18),
                Wrap(
                  spacing: 8,
                  children: [
                    if (canShowList)
                      OutlinedButton.icon(
                        onPressed: onShowList,
                        icon: const Icon(Icons.view_agenda_outlined, size: 16),
                        label: const Text('显示文章列表'),
                      ),
                    if (sidebarHidden)
                      OutlinedButton.icon(
                        onPressed: onShowSidebar,
                        icon: const Icon(Icons.menu_open_rounded, size: 16),
                        label: const Text('显示侧栏'),
                      ),
                  ],
                ),
              ],
            ],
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    final index = state.showSettings
        ? 3
        : state.showSubscriptions
        ? 2
        : state.starredOnly
        ? 1
        : 0;
    return Container(
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF161412) : Colors.white,
        border: Border(top: BorderSide(color: Theme.of(context).dividerColor)),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: 58,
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
    final color = selected
        ? flowOrange
        : (Theme.of(context).brightness == Brightness.dark
              ? const Color(0xFF8F887D)
              : flowMuted);
    return Expanded(
      child: InkWell(
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(selected ? activeIcon : icon, size: 21, color: color),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
