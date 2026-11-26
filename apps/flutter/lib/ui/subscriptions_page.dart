import 'dart:io';

import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';

import 'package:provider/provider.dart';

import '../core/app_state.dart';
import '../core/feed_errors.dart';
import '../models.dart';
import 'feed_dialogs.dart';
import 'theme.dart';
import 'widgets.dart';

class SubscriptionsPage extends StatefulWidget {
  const SubscriptionsPage({super.key, required this.onClose});
  final VoidCallback onClose;

  @override
  State<SubscriptionsPage> createState() => _SubscriptionsPageState();
}

class _SubscriptionsPageState extends State<SubscriptionsPage> {
  final Set<String> _selected = {};
  String _query = '';
  bool _reorder = false;
  bool _importingOpml = false;

  // Touch drag conflicts with scrolling and the Android back gesture.
  bool get _reorderSupported => !Platform.isAndroid;

  Future<void> _deleteSelected() async {
    if (_selected.isEmpty) return;
    final state = context.read<AppState>();
    final ids = _selected.toList();
    final proceed = await showConfirm(
      context,
      title: '取消订阅',
      message: '确定要取消订阅选中的 ${ids.length} 个订阅源吗？关联文章会一并删除。',
      confirmLabel: '取消订阅',
      danger: true,
    );
    if (!proceed) return;
    await state.bulkRemove(ids);
    if (mounted) setState(_selected.clear);
  }

  Future<void> _moveSelected() async {
    final state = context.read<AppState>();
    final folderId = await showDialog<String>(
      context: context,
      builder: (context) => SimpleDialog(
        title: const Text(
          '移动到分组',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
        children: [
          for (final folder in state.folders)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(context, folder.id),
              child: Row(
                children: [
                  const Icon(Icons.folder_outlined, size: 17, color: flowMuted),
                  const SizedBox(width: 10),
                  Text(folder.name),
                ],
              ),
            ),
          SimpleDialogOption(
            onPressed: () => Navigator.pop(context, ''),
            child: const Row(
              children: [
                Icon(Icons.folder_off_outlined, size: 17, color: flowMuted),
                SizedBox(width: 10),
                Text('未分类'),
              ],
            ),
          ),
        ],
      ),
    );
    if (folderId == null) return;
    await state.bulkMove(
      _selected.toList(),
      folderId.isEmpty ? null : folderId,
    );
    if (mounted) setState(_selected.clear);
  }

  Future<void> _deleteFeed(Feed feed) async {
    final state = context.read<AppState>();
    final proceed = await showConfirm(
      context,
      title: '取消订阅',
      message: '确定要取消订阅「${feed.title}」吗？该订阅源的文章会一并删除。',
      confirmLabel: '取消订阅',
      danger: true,
    );
    if (!proceed) return;
    await state.removeFeed(feed.id);
    if (mounted) setState(() => _selected.remove(feed.id));
  }

  Future<void> _importOpml() async {
    if (_importingOpml) return;
    final state = context.read<AppState>();
    setState(() => _importingOpml = true);
    try {
      var result = await state.importFromFile();
      if (result.feeds == 0 && result.skipped.isNotEmpty && mounted) {
        final proceed = await showConfirm(
          context,
          title: '无法验证订阅源',
          message:
              '${result.skipped.length} 个订阅源验证失败，例如：\n${result.skipped.first['title']}：${result.skipped.first['error']}\n\n仍然导入吗？',
          confirmLabel: '仍然导入',
        );
        if (proceed) result = await state.importFromFile(allowUnverified: true);
      }
      if (result.feeds > 0) {
        state.toast(
          '已导入 ${result.feeds} 个订阅源、${result.articles} 篇文章',
          'success',
        );
      }
    } catch (exception) {
      if (mounted) state.toast(exception.toString(), 'error');
    } finally {
      if (mounted) setState(() => _importingOpml = false);
    }
  }

  Future<void> _createFolder() async {
    final state = context.read<AppState>();
    final name = await showTextPrompt(context, title: '新建分组', hint: '分组名称');
    if (name == null || name.isEmpty) return;
    try {
      await state.createFolder(name);
    } catch (exception) {
      if (mounted) state.toast(exception.toString(), 'error');
    }
  }

  List<Feed> _filtered(AppState state) {
    final text = _query.trim().toLowerCase();
    if (text.isEmpty) return state.sortedFeeds;
    return state.sortedFeeds
        .where(
          (feed) =>
              feed.title.toLowerCase().contains(text) ||
              feed.url.toLowerCase().contains(text),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final dark = Theme.of(context).brightness == Brightness.dark;
    final feeds = _filtered(state);
    final ids = feeds.map((feed) => feed.id).toList();
    final selectedVisible = ids.where(_selected.contains).length;
    final all = ids.isNotEmpty && selectedVisible == ids.length;
    final some = selectedVisible > 0 && !all;
    final folders = [...state.folders];
    final unclassified = feeds.where((feed) => feed.folderId == null).toList();
    final grouped = <String, List<Feed>>{};
    for (final feed in feeds) {
      if (feed.folderId != null &&
          folders.any((folder) => folder.id == feed.folderId)) {
        grouped.putIfAbsent(feed.folderId!, () => []).add(feed);
      }
    }

    return Container(
      color: Theme.of(context).scaffoldBackgroundColor,
      child: Stack(
        children: [
          Column(
            children: [
              Container(
                height: 52,
                padding: const EdgeInsets.symmetric(horizontal: 10),
                decoration: BoxDecoration(
                  border: Border(
                    bottom: BorderSide(color: Theme.of(context).dividerColor),
                  ),
                ),
                child: Row(
                  children: [
                    AppIconButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: '返回',
                      onPressed: widget.onClose,
                    ),
                    const SizedBox(width: 2),
                    Text(
                      '订阅源',
                      style: serifStyle(
                        size: 23,
                        weight: FontWeight.w600,
                        letterSpacing: -0.3,
                        color: Theme.of(context).textTheme.bodyLarge?.color,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${state.feeds.length}',
                      style: monoStyle(
                        size: 9.5,
                        weight: FontWeight.w600,
                        color: flowOrange,
                        letterSpacing: 0.5,
                      ),
                    ),
                    const Spacer(),
                    AppIconButton(
                      icon: Icons.create_new_folder_outlined,
                      tooltip: '新建分组',
                      onPressed: _createFolder,
                    ),
                    if (_reorderSupported)
                      AppIconButton(
                        icon: Icons.swap_vert_rounded,
                        tooltip: _reorder ? '完成排序' : '拖拽排序',
                        active: _reorder,
                        onPressed: () => setState(() => _reorder = !_reorder),
                      ),
                    AppIconButton(
                      icon: _importingOpml
                          ? Icons.hourglass_top_rounded
                          : Icons.download_outlined,
                      tooltip: _importingOpml ? '导入中…' : '导入 OPML',
                      onPressed: _importingOpml ? null : _importOpml,
                    ),
                    AppIconButton(
                      icon: Icons.upload_outlined,
                      tooltip: '导出 OPML',
                      onPressed: state.exportOpml,
                    ),
                    const SizedBox(width: 6),
                    FilledButton.icon(
                      onPressed: () => showAddFeedDialog(context),
                      icon: const Icon(Icons.add_rounded, size: 16),
                      label: const Text('添加订阅'),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        onChanged: (value) => setState(() => _query = value),
                        style: const TextStyle(fontSize: 13),
                        decoration: InputDecoration(
                          hintText: '搜索订阅源',
                          prefixIcon: const Icon(
                            Icons.search_rounded,
                            size: 17,
                          ),
                          isDense: true,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 9,
                          ),
                          fillColor: Theme.of(context)
                              .colorScheme
                              .surfaceContainerLow,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    SizedBox(
                      width: 120,
                      child: Material(
                        type: MaterialType.transparency,
                        child: CheckboxListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          controlAffinity: ListTileControlAffinity.leading,
                          tristate: true,
                          value: all ? true : (some ? null : false),
                          onChanged: (_) => setState(() {
                            if (all) {
                              _selected.removeAll(ids);
                            } else {
                              _selected.addAll(ids);
                            }
                          }),
                          title: Text(
                            all ? '取消全选' : '全选',
                            style: const TextStyle(fontSize: 14),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: feeds.isEmpty
                    ? _empty(context)
                    : _reorder && _reorderSupported
                    ? ReorderableListView.builder(
                        padding: const EdgeInsets.fromLTRB(10, 4, 10, 90),
                        itemCount: state.sortedFeeds.length,
                        onReorder: (oldIndex, newIndex) {
                          if (newIndex > oldIndex) newIndex -= 1;
                          final feed = state.sortedFeeds[oldIndex];
                          state.reorderFeed(feed.id, newIndex);
                        },
                        itemBuilder: (context, index) {
                          final feed = state.sortedFeeds[index];
                          return _FeedRow(
                            key: ValueKey(feed.id),
                            feed: feed,
                            selected: _selected.contains(feed.id),
                            dragIndex: index,
                            onSelected: (value) => setState(() {
                              if (value) {
                                _selected.add(feed.id);
                              } else {
                                _selected.remove(feed.id);
                              }
                            }),
                            onOpen: () => state.selectFeed(feed.id),
                            onEdit: () => showEditFeedDialog(context, feed),
                            onMove: () => showMoveFeedDialog(context, feed),
                            onDelete: () => _deleteFeed(feed),
                          );
                        },
                      )
                    : ListView(
                        padding: const EdgeInsets.fromLTRB(10, 4, 10, 90),
                        children: [
                          if (unclassified.isNotEmpty)
                            _section(context, '未分类', unclassified, state, dark),
                          for (final folder in folders)
                            if (grouped[folder.id] != null)
                              _section(
                                context,
                                folder.name,
                                grouped[folder.id]!,
                                state,
                                dark,
                                folder: folder,
                              ),
                          const SizedBox(height: 30),
                        ],
                      ),
              ),
            ],
          ),
          if (_selected.isNotEmpty)
            Positioned(
              left: 0,
              right: 0,
              bottom: 16,
              child: Center(
                child: Container(
                  constraints: const BoxConstraints(maxWidth: 560),
                  margin: const EdgeInsets.symmetric(horizontal: 18),
                  padding: const EdgeInsets.fromLTRB(14, 8, 8, 8),
                  decoration: BoxDecoration(
                    color: dark ? const Color(0xFF202A22) : flowPine,
                    borderRadius: BorderRadius.circular(3),
                    border: Border.all(
                      color: dark ? const Color(0xFF41463A) : flowRailLine,
                    ),
                  ),
                  child: Row(
                    children: [
                      Text(
                        '已选 ${_selected.length} 个',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Spacer(),
                      TextButton(
                        onPressed: () => setState(_selected.clear),
                        child: const Text(
                          '清空',
                          style: TextStyle(color: Colors.white70, fontSize: 14),
                        ),
                      ),
                      OutlinedButton(
                        onPressed: _moveSelected,
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white24),
                          minimumSize: const Size(0, 30),
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                        ),
                        child: const Text(
                          '移动订阅',
                          style: TextStyle(fontSize: 14),
                        ),
                      ),
                      const SizedBox(width: 6),
                      FilledButton(
                        onPressed: _deleteSelected,
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFFD4553D),
                          minimumSize: const Size(0, 30),
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                        ),
                        child: const Text(
                          '取消订阅',
                          style: TextStyle(fontSize: 14),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _section(
    BuildContext context,
    String title,
    List<Feed> feeds,
    AppState state,
    bool dark, {
    Folder? folder,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 14, 6, 6),
          child: Row(
            children: [
              Icon(
                folder == null
                    ? Icons.inbox_outlined
                    : Icons.folder_open_outlined,
                size: 14,
                color: mutedOf(context),
              ),
              const SizedBox(width: 6),
              Text(
                title,
                style: monoStyle(
                  size: 9.5,
                  weight: FontWeight.w600,
                  color: mutedOf(context),
                  letterSpacing: 0.8,
                ),
              ),
              const SizedBox(width: 6),
              Text(
                '${feeds.length}',
                style: monoStyle(size: 9.5, color: mutedOf(context)),
              ),
              const Spacer(),
              if (folder != null)
                PopupMenuButton<String>(
                  tooltip: '分组操作',
                  icon: const Icon(Icons.more_horiz_rounded, size: 16),
                  onSelected: (value) async {
                    if (value == 'rename') {
                      final name = await showTextPrompt(
                        context,
                        title: '重命名分组',
                        initial: folder.name,
                      );
                      if (name != null && name.trim().isNotEmpty) {
                        await state.renameFolder(folder.id, name);
                      }
                    } else if (value == 'delete') {
                      final proceed = await showConfirm(
                        context,
                        title: '删除分组',
                        message: '删除分组不会取消订阅，组内订阅会变为未分类。',
                        confirmLabel: '删除',
                        danger: true,
                      );
                      if (proceed) await state.deleteFolder(folder.id);
                    }
                  },
                  itemBuilder: (context) => const [
                    PopupMenuItem(
                      value: 'rename',
                      height: 40,
                      child: Text('重命名', style: TextStyle(fontSize: 14)),
                    ),
                    PopupMenuItem(
                      value: 'delete',
                      height: 40,
                      child: Text('删除分组', style: TextStyle(fontSize: 14)),
                    ),
                  ],
                ),
            ],
          ),
        ),
        for (final feed in feeds)
          _FeedRow(
            key: ValueKey(feed.id),
            feed: feed,
            selected: _selected.contains(feed.id),
            onSelected: (value) => setState(() {
              if (value) {
                _selected.add(feed.id);
              } else {
                _selected.remove(feed.id);
              }
            }),
            onOpen: () => state.selectFeed(feed.id),
            onEdit: () => showEditFeedDialog(context, feed),
            onMove: () => showMoveFeedDialog(context, feed),
            onDelete: () => _deleteFeed(feed),
          ),
      ],
    );
  }

  Widget _empty(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.rss_feed_rounded, size: 42, color: flowMuted),
          const SizedBox(height: 12),
          Text(
            _query.isEmpty ? '还没有订阅源' : '没有找到匹配的订阅源',
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text('添加订阅或从 OPML 导入', style: mutedStyle(context, size: 12)),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () => showAddFeedDialog(context),
            child: const Text('添加订阅'),
          ),
        ],
      ),
    );
  }
}

class _FeedRow extends StatelessWidget {
  const _FeedRow({
    super.key,
    required this.feed,
    required this.selected,
    required this.onSelected,
    required this.onOpen,
    required this.onEdit,
    required this.onMove,
    required this.onDelete,
    this.dragIndex,
  });

  final Feed feed;
  final bool selected;
  final ValueChanged<bool> onSelected;
  final VoidCallback onOpen;
  final VoidCallback onEdit;
  final VoidCallback onMove;
  final VoidCallback onDelete;
  final int? dragIndex;

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final unread = state.articles
        .where((article) => article.feedId == feed.id && !article.read)
        .length;
    final row = Container(
      margin: const EdgeInsets.only(bottom: 2),
      decoration: BoxDecoration(
        color: selected
            ? flowOrange.withValues(alpha: 0.07)
            : Colors.transparent,
        border: Border(
          left: BorderSide(
            color: selected ? flowOrange : Colors.transparent,
            width: 2,
          ),
        ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(2),
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(4, 7, 4, 7),
          child: Row(
            children: [
              SizedBox(
                width: 30,
                child: Checkbox(
                  value: selected,
                  onChanged: (value) => onSelected(value ?? false),
                  visualDensity: VisualDensity.compact,
                  materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
              ),
              FeedGlyph(feed: feed, size: 24, radius: 3),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            feed.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: Theme.of(context)
                                  .textTheme
                                  .bodyMedium
                                  ?.color,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 1),
                    Text(
                      storedFeedErrorMessage(feed.lastError) ??
                          Uri.tryParse(feed.url)?.host ??
                          feed.url,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 14,
                        color: feed.lastError != null
                            ? flowDanger
                            : mutedOf(context),
                      ),
                    ),
                  ],
                ),
              ),
              if (unread > 0)
                Container(
                  margin: const EdgeInsets.only(right: 4),
                  decoration: const BoxDecoration(
                    border: Border(
                      left: BorderSide(color: flowOrange, width: 2),
                    ),
                  ),
                  padding: const EdgeInsets.only(left: 5),
                  child: Text(
                    '$unread',
                    style: monoStyle(
                      size: 9.5,
                      weight: FontWeight.w600,
                      color: flowOrange,
                    ),
                  ),
                ),
              if (dragIndex != null)
                ReorderableDragStartListener(
                  index: dragIndex!,
                  child: const Padding(
                    padding: EdgeInsets.all(6),
                    child: Icon(
                      Icons.drag_indicator_rounded,
                      size: 15,
                      color: flowRailMuted,
                    ),
                  ),
                ),
              PopupMenuButton<String>(
                tooltip: '订阅操作',
                icon: Icon(
                  Icons.more_horiz_rounded,
                  size: 16,
                  color: mutedOf(context),
                ),
                onSelected: (value) {
                  switch (value) {
                    case 'edit':
                      onEdit();
                    case 'move':
                      onMove();
                    case 'delete':
                      onDelete();
                  }
                },
                itemBuilder: (context) => [
                  PopupMenuItem(
                    value: 'edit',
                    height: 40,
                    child: Text(
                      '编辑',
                      style: TextStyle(
                        fontSize: 14,
                        color: Theme.of(context).textTheme.bodyMedium?.color,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'move',
                    height: 40,
                    child: Text(
                      '移动分组',
                      style: TextStyle(
                        fontSize: 14,
                        color: Theme.of(context).textTheme.bodyMedium?.color,
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: 'delete',
                    height: 40,
                    child: const Text(
                      '取消订阅',
                      style: TextStyle(fontSize: 14, color: Color(0xFFD4553D)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    if (dragIndex != null) return row;
    return row;
  }
}
