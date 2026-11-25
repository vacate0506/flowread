import 'dart:io';

import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../core/app_state.dart';
import '../models.dart';
import 'theme.dart';
import 'utils.dart';
import 'widgets.dart';

class Sidebar extends StatefulWidget {
  const Sidebar({
    super.key,
    required this.onAddFeed,
    required this.onEditFeed,
    this.onClose,
  });

  final VoidCallback onAddFeed;
  final ValueChanged<Feed> onEditFeed;
  final VoidCallback? onClose;

  @override
  State<Sidebar> createState() => _SidebarState();
}

class _SidebarState extends State<Sidebar> {
  final Set<String> _collapsed = {};
  String? _hoveredFeedId;
  String? _draggingFeedId;

  bool get _dragEnabled => !Platform.isAndroid;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: 282,
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF211E1A) : const Color(0xFFF7F5F0),
        border: Border(
          right: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
        ),
      ),
      child: SafeArea(
        right: false,
        child: Column(
          children: [
            _header(context, state),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(10, 6, 10, 12),
                children: [
                  _navTile(
                    context,
                    icon: Icons.inbox_rounded,
                    label: '时间线',
                    count: state.unreadCount,
                    selected:
                        !state.starredOnly &&
                        !state.showSubscriptions &&
                        state.selectedFeedId == null &&
                        state.selectedFolderId == null,
                    onTap: state.selectTimeline,
                  ),
                  _navTile(
                    context,
                    icon: Icons.star_border_rounded,
                    label: '收藏',
                    count: state.starredCount,
                    selected: state.starredOnly,
                    onTap: state.selectStarred,
                  ),
                  _navTile(
                    context,
                    icon: Icons.rss_feed_rounded,
                    label: '订阅源',
                    count: state.feeds.length,
                    selected: state.showSubscriptions,
                    onTap: state.openSubscriptions,
                  ),
                  const SizedBox(height: 14),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    child: Row(
                      children: [
                        Text(
                          '我的订阅',
                          style: mutedStyle(
                            context,
                            size: 11.5,
                            weight: FontWeight.w600,
                          ),
                        ),
                        const Spacer(),
                        AppIconButton(
                          icon: Icons.add_rounded,
                          tooltip: '新建分组',
                          size: 15,
                          padding: 4,
                          onPressed: () => _createFolder(context, state),
                        ),
                      ],
                    ),
                  ),
                  ..._feedTree(context, state),
                ],
              ),
            ),
            _footer(context, state),
          ],
        ),
      ),
    );
  }

  Widget _header(BuildContext context, AppState state) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 14, 10, 10),
      child: Row(
        children: [
          const BrandMark(size: 36),
          const SizedBox(width: 10),
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'FlowRead',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.2,
                  ),
                ),
                Text(
                  'AI RSS 阅读器',
                  style: TextStyle(fontSize: 10.5, color: flowMuted),
                ),
              ],
            ),
          ),
          AppIconButton(
            icon: Icons.add_rounded,
            tooltip: '添加订阅',
            onPressed: widget.onAddFeed,
          ),
          if (widget.onClose != null)
            AppIconButton(
              icon: Icons.close_rounded,
              tooltip: '关闭',
              onPressed: widget.onClose,
            )
          else
            AppIconButton(
              icon: Icons.keyboard_double_arrow_left_rounded,
              tooltip: '隐藏侧栏',
              size: 17,
              onPressed: () => state.setSidebarHidden(true),
            ),
        ],
      ),
    );
  }

  Widget _navTile(
    BuildContext context, {
    required IconData icon,
    required String label,
    required int count,
    required bool selected,
    required VoidCallback onTap,
  }) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: Material(
        color: selected
            ? (dark ? const Color(0xFF332D26) : Colors.white)
            : Colors.transparent,
        borderRadius: BorderRadius.circular(9),
        child: InkWell(
          borderRadius: BorderRadius.circular(9),
          mouseCursor: SystemMouseCursors.click,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
            child: Row(
              children: [
                Icon(
                  icon,
                  size: 18,
                  color: selected
                      ? flowOrange
                      : (dark
                            ? const Color(0xFFB7B0A5)
                            : const Color(0xFF6B655D)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    label,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                      color: selected ? (dark ? Colors.white : flowInk) : null,
                    ),
                  ),
                ),
                if (count > 0)
                  Text(
                    count > 99 ? '99+' : '$count',
                    style: mutedStyle(context, size: 11),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _feedTree(BuildContext context, AppState state) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final feeds = state.sortedFeeds;
    final grouped = <String?, List<Feed>>{};
    for (final feed in feeds) {
      grouped.putIfAbsent(feed.folderId, () => []).add(feed);
    }
    final widgets = <Widget>[];
    final sortedFolders = [...state.folders]
      ..sort((a, b) => a.sortIndex.compareTo(b.sortIndex));
    final orderedKeys = <String?>[
      null,
      ...sortedFolders.map((folder) => folder.id),
    ];
    for (final key in orderedKeys) {
      final items = grouped[key] ?? const <Feed>[];
      if (key == null) {
        for (final feed in items) {
          widgets.add(_feedRow(context, state, feed, 0));
        }
        continue;
      }
      final folder = state.folderById(key);
      if (folder == null) continue;
      final collapsed = _collapsed.contains(folder.id);
      widgets.add(
        Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Row(
            children: [
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(7),
                  mouseCursor: SystemMouseCursors.click,
                  onTap: () => setState(
                    () => collapsed
                        ? _collapsed.remove(folder.id)
                        : _collapsed.add(folder.id),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(8, 6, 4, 6),
                    child: Row(
                      children: [
                        Icon(
                          collapsed
                              ? Icons.chevron_right_rounded
                              : Icons.keyboard_arrow_down_rounded,
                          size: 16,
                          color: dark ? const Color(0xFF8E877C) : flowMuted,
                        ),
                        const SizedBox(width: 3),
                        Flexible(
                          child: Text(
                            folder.name,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: dark
                                  ? const Color(0xFFCFC8BD)
                                  : const Color(0xFF514B44),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '${items.length}',
                          style: mutedStyle(context, size: 10.5),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              PopupMenuButton<String>(
                tooltip: '分组操作',
                padding: EdgeInsets.zero,
                iconSize: 16,
                splashRadius: 16,
                icon: Icon(
                  Icons.more_horiz_rounded,
                  size: 16,
                  color: dark ? const Color(0xFF8E877C) : flowMuted,
                ),
                onSelected: (action) =>
                    _folderAction(context, state, folder, action),
                itemBuilder: (context) => const [
                  PopupMenuItem(value: 'rename', child: Text('重命名分组')),
                  PopupMenuItem(value: 'delete', child: Text('删除分组')),
                ],
              ),
            ],
          ),
        ),
      );
      if (!collapsed) {
        for (final feed in items) {
          widgets.add(_feedRow(context, state, feed, 1));
        }
      }
    }
    if (feeds.isEmpty) {
      widgets.add(
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 12, 10, 0),
          child: Text(
            '还没有订阅，点击右上角 + 添加。',
            style: mutedStyle(context, size: 11.5),
          ),
        ),
      );
    }
    return widgets;
  }

  Widget _feedRow(BuildContext context, AppState state, Feed feed, int depth) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final selected =
        state.selectedFeedId == feed.id && !state.showSubscriptions;
    final unread = state.articles
        .where((article) => article.feedId == feed.id && !article.read)
        .length;
    final hovered =
        _hoveredFeedId == feed.id || _draggingFeedId == feed.id;
    final row = MouseRegion(
      onEnter: (_) {
        if (!_dragEnabled || _hoveredFeedId == feed.id) return;
        setState(() => _hoveredFeedId = feed.id);
      },
      onExit: (_) {
        if (_hoveredFeedId != feed.id) return;
        setState(() => _hoveredFeedId = null);
      },
      child: Material(
        color: selected
            ? (dark ? const Color(0xFF332D26) : Colors.white)
            : Colors.transparent,
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          borderRadius: BorderRadius.circular(8),
          mouseCursor: SystemMouseCursors.click,
          onTap: () => state.selectFeed(feed.id),
          child: Padding(
            padding: EdgeInsets.fromLTRB(6 + depth * 12.0, 5, 2, 5),
            child: Row(
              children: [
                FeedGlyph(feed: feed, size: 19, radius: 5),
                if (_dragEnabled)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 120),
                    width: hovered ? 19 : 0,
                    alignment: Alignment.center,
                    child: hovered
                        ? Draggable<String>(
                            data: feed.id,
                            onDragStarted: () {
                              setState(() => _draggingFeedId = feed.id);
                            },
                            onDragEnd: (_) {
                              if (_draggingFeedId != feed.id) return;
                              setState(() => _draggingFeedId = null);
                            },
                            onDraggableCanceled: (_, _) {
                              if (_draggingFeedId != feed.id) return;
                              setState(() => _draggingFeedId = null);
                            },
                            feedback: Material(
                              color: Colors.transparent,
                              child: _dragFeedback(context, feed),
                            ),
                            child: MouseRegion(
                              cursor: SystemMouseCursors.move,
                              child: Icon(
                                Icons.drag_indicator_rounded,
                                size: 13,
                                color: dark
                                    ? const Color(0xFF6E675E)
                                    : const Color(0xFFB7AFA4),
                              ),
                            ),
                          )
                        : null,
                  ),
                const SizedBox(width: 5),
                Expanded(
                  child: MouseRegion(
                    cursor: SystemMouseCursors.click,
                    child: Tooltip(
                      message: feed.title,
                      waitDuration: const Duration(milliseconds: 450),
                      child: Text(
                        feed.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: selected
                              ? FontWeight.w700
                              : FontWeight.w500,
                          color: selected
                              ? (dark ? Colors.white : flowInk)
                              : null,
                        ),
                      ),
                    ),
                  ),
                ),
              if (feed.lastError != null)
                Padding(
                  padding: const EdgeInsets.only(left: 2),
                  child: Tooltip(
                    message: feed.lastError!,
                    child: const Icon(
                      Icons.error_outline_rounded,
                      size: 12,
                      color: Color(0xFFD4553D),
                    ),
                  ),
                ),
              if (unread > 0)
                Padding(
                  padding: const EdgeInsets.only(left: 5),
                  child: Text(
                    unread > 99 ? '99+' : '$unread',
                    style: mutedStyle(context, size: 10.5),
                  ),
                ),
              SizedBox(
                width: 26,
                child: PopupMenuButton<String>(
                  tooltip: '订阅操作',
                  padding: EdgeInsets.zero,
                  iconSize: 15,
                  splashRadius: 15,
                  icon: Icon(
                    Icons.more_horiz_rounded,
                    size: 15,
                    color: dark ? const Color(0xFF8E877C) : flowMuted,
                  ),
                  onSelected: (action) => _feedAction(
                    context,
                    state,
                    feed,
                    action,
                    widget.onEditFeed,
                  ),
                  itemBuilder: (context) => const [
                    PopupMenuItem(value: 'open', child: Text('打开订阅')),
                    PopupMenuItem(value: 'refresh', child: Text('刷新订阅')),
                    PopupMenuItem(value: 'read', child: Text('全部标为已读')),
                    PopupMenuDivider(),
                    PopupMenuItem(value: 'edit', child: Text('编辑订阅')),
                    PopupMenuItem(value: 'move', child: Text('移动到分组')),
                    PopupMenuItem(value: 'copy', child: Text('复制订阅链接')),
                    PopupMenuDivider(),
                    PopupMenuItem(value: 'delete', child: Text('删除订阅')),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
    if (!_dragEnabled) return row;
    return DragTarget<String>(
      onWillAcceptWithDetails: (details) => details.data != feed.id,
      onAcceptWithDetails: (details) {
        final list = state.sortedFeeds;
        final target = list.indexWhere((candidate) => candidate.id == feed.id);
        if (target >= 0) state.reorderFeed(details.data, target);
      },
      builder: (context, candidates, rejects) => AnimatedContainer(
        duration: const Duration(milliseconds: 120),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8),
          border: candidates.isEmpty
              ? null
              : Border(top: BorderSide(color: flowOrange, width: 2)),
        ),
        child: row,
      ),
    );
  }

  Widget _dragFeedback(BuildContext context, Feed feed) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(8),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.16),
            blurRadius: 12,
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          FeedGlyph(feed: feed, size: 16),
          const SizedBox(width: 6),
          Text(feed.title, style: const TextStyle(fontSize: 12)),
        ],
      ),
    );
  }

  Widget _footer(BuildContext context, AppState state) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final latest = state.feeds.fold<int>(
      0,
      (value, feed) => feed.lastFetchedAt != null && feed.lastFetchedAt! > value
          ? feed.lastFetchedAt!
          : value,
    );
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 8, 10),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
        ),
      ),
      child: Column(
        children: [
          if (state.refreshing)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const SizedBox(
                        width: 12,
                        height: 12,
                        child: CircularProgressIndicator(strokeWidth: 1.5),
                      ),
                      const SizedBox(width: 7),
                      Expanded(
                        child: Text(
                          '正在更新 ${state.refresh.done}/${state.refresh.total}',
                          style: mutedStyle(context, size: 10.5),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(2),
                    child: LinearProgressIndicator(
                      value: state.refresh.progress,
                      minHeight: 2.5,
                      backgroundColor: dark
                          ? const Color(0xFF3A342C)
                          : flowLine,
                    ),
                  ),
                ],
              ),
            )
          else
            InkWell(
              borderRadius: BorderRadius.circular(7),
              mouseCursor: SystemMouseCursors.click,
              onTap: () => state.refreshAll(),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 5),
                child: Row(
                  children: [
                    Icon(
                      Icons.sync_rounded,
                      size: 14,
                      color: dark ? const Color(0xFF8E877C) : flowMuted,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      latest == 0 ? '尚未更新' : '更新于 ${relativeTime(latest)}',
                      style: mutedStyle(context, size: 10.5),
                    ),
                  ],
                ),
              ),
            ),
          InkWell(
            borderRadius: BorderRadius.circular(7),
            mouseCursor: SystemMouseCursors.click,
            onTap: () => state.setShowSettings(true),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
              child: Row(
                children: [
                  Icon(
                    Icons.settings_outlined,
                    size: 16,
                    color: dark
                        ? const Color(0xFFB7B0A5)
                        : const Color(0xFF514B44),
                  ),
                  const SizedBox(width: 7),
                  const Text(
                    '设置',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _feedAction(
    BuildContext context,
    AppState state,
    Feed feed,
    String action,
    ValueChanged<Feed> onEdit,
  ) async {
    switch (action) {
      case 'open':
        state.selectFeed(feed.id);
      case 'refresh':
        try {
          final count = await state.refreshFeed(feed.id);
          state.toast(
            count > 0 ? '已更新「${feed.title}」，新增 $count 篇' : '已更新「${feed.title}」',
            'success',
          );
        } catch (exception) {
          state.toast('更新失败：$exception', 'error');
        }
      case 'read':
        await state.markFeedRead(feed.id);
      case 'edit':
        onEdit(feed);
      case 'move':
        await _moveFeed(context, state, feed);
      case 'copy':
        await Clipboard.setData(ClipboardData(text: feed.url));
        state.toast('订阅链接已复制', 'success');
      case 'delete':
        if (!context.mounted) return;
        final confirmed = await showConfirm(
          context,
          title: '删除订阅',
          message: '确定取消订阅「${feed.title}」？该订阅的本地文章也会一起删除。',
          confirmLabel: '删除',
          danger: true,
        );
        if (confirmed) await state.removeFeed(feed.id);
    }
  }

  Future<void> _folderAction(
    BuildContext context,
    AppState state,
    Folder folder,
    String action,
  ) async {
    if (action == 'rename') {
      if (!context.mounted) return;
      final name = await showTextPrompt(
        context,
        title: '重命名分组',
        initial: folder.name,
        hint: '分组名称',
      );
      if (name != null && name.isNotEmpty) {
        await state.renameFolder(folder.id, name);
      }
    } else if (action == 'delete') {
      if (!context.mounted) return;
      final confirmed = await showConfirm(
        context,
        title: '删除分组',
        message: '删除「${folder.name}」后，组内订阅会移动到未分类，订阅本身不会被删除。',
        confirmLabel: '删除分组',
        danger: true,
      );
      if (confirmed) await state.deleteFolder(folder.id);
    }
  }

  Future<void> _createFolder(BuildContext context, AppState state) async {
    final name = await showTextPrompt(
      context,
      title: '新建分组',
      hint: '例如：科技、设计、周报',
    );
    if (name == null || name.isEmpty) return;
    try {
      await state.createFolder(name);
    } catch (exception) {
      state.toast(exception.toString(), 'error');
    }
  }

  Future<void> _moveFeed(
    BuildContext context,
    AppState state,
    Feed feed,
  ) async {
    final folderId = await showDialog<String?>(
      context: context,
      builder: (context) => SimpleDialog(
        title: const Text(
          '移动到分组',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        children: [
          SimpleDialogOption(
            onPressed: () => Navigator.pop(context, ''),
            child: const Text('未分类'),
          ),
          for (final folder in state.folders)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(context, folder.id),
              child: Text(folder.name),
            ),
        ],
      ),
    );
    if (folderId == null) return;
    await state.moveFeed(feed.id, folderId.isEmpty ? null : folderId);
  }
}
