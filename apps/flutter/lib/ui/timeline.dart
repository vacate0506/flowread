import 'dart:async';

import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';

import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/app_state.dart';
import '../models.dart';
import '../services/speech_service.dart';
import 'ai_sheets.dart';
import 'theme.dart';
import 'utils.dart';
import 'widgets.dart';

class Timeline extends StatefulWidget {
  const Timeline({
    super.key,
    required this.onAddFeed,
    this.desktop = true,
    this.onMenu,
  });
  final VoidCallback onAddFeed;
  final bool desktop;
  final VoidCallback? onMenu;

  @override
  State<Timeline> createState() => _TimelineState();
}

class _TimelineState extends State<Timeline> {
  final TextEditingController _search = TextEditingController();
  bool _searchOpen = false;
  bool _importingOpml = false;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final items = state.visibleArticles;
    final unreadCount = items.where((article) => !article.read).length;
    final built = items.isEmpty
        ? const <Widget>[]
        : _buildList(context, state, items);
    return Container(
      decoration: BoxDecoration(
        color: paperOf(context),
        border: Border(right: BorderSide(color: lineOf(context))),
      ),
      child: Column(
        children: [
          _header(context, state, unreadCount),
          if (_searchOpen)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 10),
              child: SizedBox(
                height: 32,
                child: TextField(
                  controller: _search,
                  autofocus: true,
                  onChanged: state.setQuery,
                  style: const TextStyle(fontSize: 12),
                  decoration: InputDecoration(
                    hintText: '搜索标题、摘要或订阅源…',
                    prefixIcon: const Icon(Icons.search_rounded, size: 16),
                    contentPadding: const EdgeInsets.symmetric(vertical: 0),
                    suffixIcon: state.query.isEmpty
                        ? null
                        : IconButton(
                            icon: const Icon(Icons.close_rounded, size: 15),
                            onPressed: () {
                              _search.clear();
                              state.setQuery('');
                            },
                          ),
                  ),
                ),
              ),
            ),
          _tabs(context, state),
          Expanded(
            child: items.isEmpty
                ? _empty(context, state)
                : RefreshIndicator(
                    color: flowOrange,
                    backgroundColor: paperOf(context),
                    onRefresh: state.refreshAll,
                    child: ListView.builder(
                      padding: EdgeInsets.zero,
                      physics: const AlwaysScrollableScrollPhysics(),
                      itemCount: built.length,
                      itemBuilder: (context, index) => built[index],
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildList(
    BuildContext context,
    AppState state,
    List<Article> items,
  ) {
    final widgets = <Widget>[];
    String? last;
    for (final article in items) {
      final label = dateHeading(article.time);
      if (label != last) {
        widgets.add(
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 18, 18, 8),
            child: Row(
              children: [
                Text(
                  label,
                  style: uiStyle(
                    size: 11.5,
                    weight: FontWeight.w600,
                    color: mutedOf(context),
                    letterSpacing: 0.8,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(child: Divider(height: 1, color: lineOf(context))),
              ],
            ),
          ),
        );
        last = label;
      }
      widgets.add(_ArticleTile(article: article, desktop: widget.desktop));
    }
    return widgets;
  }

  Widget _header(BuildContext context, AppState state, int count) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 12, 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (!widget.desktop && widget.onMenu != null)
            AppIconButton(
              icon: Icons.menu_rounded,
              tooltip: '导航',
              onPressed: widget.onMenu,
            ),
          if (state.selectedFeedId != null ||
              state.selectedFolderId != null) ...[
            FeedGlyph(
              feed: state.feedById(state.selectedFeedId),
              size: 18,
              radius: 4,
            ),
            const SizedBox(width: 8),
          ],
          Expanded(
            child: Text(
              state.viewTitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: serifStyle(
                size: widget.desktop ? 26 : 23,
                weight: FontWeight.w600,
                letterSpacing: -0.5,
                height: 1.1,
              ),
            ),
          ),
          if (count > 0) ...[
            const SizedBox(width: 8),
            Text(
              '$count',
              style: monoStyle(
                size: 12,
                weight: FontWeight.w600,
                color: accentTextOf(context),
                letterSpacing: 0.2,
              ),
            ),
          ],
          if (widget.desktop)
            AppIconButton(
              icon: Icons.search_rounded,
              tooltip: '搜索',
              active: _searchOpen,
              onPressed: () => setState(() => _searchOpen = !_searchOpen),
            ),
          AppIconButton(
            icon: state.refreshing ? Icons.sync_rounded : Icons.refresh_rounded,
            tooltip: '刷新全部',
            onPressed: state.refreshing ? null : () => state.refreshAll(),
          ),
          AppIconButton(
            icon: Icons.done_all_rounded,
            tooltip: '全部标为已读',
            onPressed: state.markAllRead,
          ),
          if (widget.desktop)
            PopupMenuButton<String>(
              tooltip: '更多',
              icon: Icon(
                Icons.more_horiz_rounded,
                size: 18,
                color: mutedOf(context),
              ),
              onSelected: (value) {
                if (value == 'sidebar') state.setSidebarHidden(true);
                if (value == 'list') state.setListHidden(true);
                if (value == 'add') widget.onAddFeed();
              },
              itemBuilder: (context) => [
                if (!state.settings.sidebarHidden)
                  const PopupMenuItem(value: 'sidebar', child: Text('隐藏侧栏')),
                if (!state.settings.listHidden)
                  const PopupMenuItem(value: 'list', child: Text('隐藏文章列表')),
                const PopupMenuItem(value: 'add', child: Text('添加订阅')),
              ],
            ),
        ],
      ),
    );
  }

  Widget _tabs(BuildContext context, AppState state) {
    Widget tab(String label, bool selected, VoidCallback onTap) {
      return InkWell(
        mouseCursor: SystemMouseCursors.click,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: const EdgeInsets.only(top: 8, bottom: 7),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: selected ? flowOrange : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Text(
            label,
            style: uiStyle(
              size: 13,
              weight: selected ? FontWeight.w600 : FontWeight.w400,
              color: selected ? inkOf(context) : mutedOf(context),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 0),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: lineOf(context))),
      ),
      child: Row(
        children: [
          tab(
            '全部',
            !state.settings.unreadOnly,
            () => state.setUnreadOnly(false),
          ),
          const SizedBox(width: 22),
          tab('未读', state.settings.unreadOnly, () => state.setUnreadOnly(true)),
        ],
      ),
    );
  }

  Widget _empty(BuildContext context, AppState state) {
    if (state.feeds.isEmpty) {
      return _onboarding(context, state);
    }
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 300),
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                state.query.isEmpty ? '今日无稿' : '未找到',
                style: monoStyle(
                  size: 9.5,
                  weight: FontWeight.w600,
                  color: flowOrange,
                  letterSpacing: 1.6,
                ),
              ),
              const SizedBox(height: 9),
              Text(
                state.query.isEmpty ? '这里还没有文章' : '没有匹配的文章',
                style: serifStyle(
                  size: 23,
                  weight: FontWeight.w600,
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                state.query.isEmpty ? '刷新订阅，或换一个分组看看。' : '试试更短的关键词。',
                style: TextStyle(
                  fontSize: 12,
                  height: 1.6,
                  color: mutedOf(context),
                ),
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: state.refreshAll,
                icon: const Icon(Icons.refresh_rounded, size: 15),
                label: const Text('刷新订阅'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _onboarding(BuildContext context, AppState state) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(26, 30, 26, 34),
      children: [
        Text(
          'READING DESK  /  NO. 01',
          style: monoStyle(
            size: 9.5,
            weight: FontWeight.w600,
            color: accentTextOf(context),
            letterSpacing: 1.5,
          ),
        ),
        const SizedBox(height: 12),
        Text(
          '让信息安静地流动',
          style: serifStyle(
            size: 32,
            weight: FontWeight.w600,
            letterSpacing: -0.6,
            height: 1.25,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          '导入你现有的订阅，或添加一个新的 RSS / Atom 源。文章与阅读进度保存在本设备，AI 摘要与翻译按需生成。',
          style: TextStyle(fontSize: 14.5, height: 1.8, color: flowMuted),
        ),
        const SizedBox(height: 22),
        Container(height: 1, color: flowLine),
        const SizedBox(height: 18),
        FilledButton.icon(
          onPressed: _importingOpml ? null : () => _importOpml(context, state),
          icon: _importingOpml
              ? const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : const Icon(Icons.file_download_outlined, size: 16),
          label: Text(_importingOpml ? '导入中…' : '导入 OPML'),
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(42)),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: widget.onAddFeed,
          icon: const Icon(Icons.add_rounded, size: 16),
          label: const Text('添加订阅'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(42),
          ),
        ),
        const SizedBox(height: 26),
        Container(height: 1, color: flowLine),
        const SizedBox(height: 18),
        _feature(context, '01', 'AI 摘要与翻译', '一键生成速览、要点或详解，支持全文双语对照翻译。'),
        _feature(context, '02', '本地优先', '订阅与文章存储在本机 SQLite，离线也能阅读。'),
        _feature(context, '03', '跨端体验', '同一套界面运行在 Windows、Android 与网页。'),
      ],
    );
  }

  Widget _feature(
    BuildContext context,
    String number,
    String title,
    String caption,
  ) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 28,
            child: Text(
              number,
              style: monoStyle(
                size: 14,
                weight: FontWeight.w700,
                color: accentTextOf(context),
                letterSpacing: 0.6,
              ),
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: serifStyle(size: 13.5, weight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  caption,
                  style: TextStyle(
                    fontSize: 14,
                    height: 1.55,
                    color: mutedOf(context),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _importOpml(BuildContext context, AppState state) async {
    if (_importingOpml) return;
    setState(() => _importingOpml = true);
    try {
      final result = await state.importFromFile();
      if (!context.mounted) return;
      if (result.feeds > 0) {
        state.toast(
          '已导入 ${result.feeds} 个订阅源，获取 ${result.articles} 篇文章',
          'success',
        );
      } else if (result.skipped.isNotEmpty) {
        final proceed = await showConfirm(
          context,
          title: '无法验证订阅源',
          message:
              '${result.skipped.length} 个订阅源暂时无法访问：\n${result.skipped.first}\n\n仍然导入吗？导入后可稍后刷新重试。',
          confirmLabel: '仍然导入',
        );
        if (proceed) {
          final fallback = await state.importFromFile(allowUnverified: true);
          state.toast('已导入 ${fallback.feeds} 个未验证订阅源', 'info');
        }
      } else {
        state.toast('没有找到可导入的订阅源', 'error');
      }
    } catch (exception) {
      state.toast('导入失败：$exception', 'error');
    } finally {
      if (mounted) setState(() => _importingOpml = false);
    }
  }
}

class _ArticleTile extends StatefulWidget {
  const _ArticleTile({required this.article, required this.desktop});
  final Article article;
  final bool desktop;

  @override
  State<_ArticleTile> createState() => _ArticleTileState();
}

class _ArticleTileState extends State<_ArticleTile> {
  final ValueNotifier<bool> _hover = ValueNotifier(false);

  @override
  void dispose() {
    _hover.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final speech = context.watch<SpeechService>();
    final article = widget.article;
    final feed = state.feedById(article.feedId);
    final selected = state.selectedArticle?.id == article.id;
    final ink = inkOf(context);
    final muted = mutedOf(context);
    final line = lineOf(context);
    final raised = raisedOf(context);

    return MouseRegion(
      onEnter: (_) => _hover.value = true,
      onExit: (_) => _hover.value = false,
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTap: () => state.selectArticle(article),
        child: Container(
          padding: const EdgeInsets.fromLTRB(18, 13.5, 18, 15),
          decoration: BoxDecoration(
            color: selected ? raised : Colors.transparent,
            border: Border(
              bottom: BorderSide(color: line),
              left: BorderSide(
                color: selected ? flowOrange : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Stack(
            children: [
              Padding(
                padding: EdgeInsets.only(right: widget.desktop ? 0 : 30),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        FeedGlyph(feed: feed, size: 18, radius: 4),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            feed?.title ?? '未知订阅',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: uiStyle(
                              size: 12,
                              weight: FontWeight.w500,
                              color: muted,
                            ),
                          ),
                        ),
                        const SizedBox(width: 5),
                        Text('·', style: uiStyle(size: 11.5, color: muted)),
                        const SizedBox(width: 5),
                        Text(
                          relativeTime(article.time),
                          style: uiStyle(size: 11, color: muted),
                        ),
                        // Keep the unread slot mounted for read and unread
                        // rows alike so the metadata layout never shifts.
                        const SizedBox(width: 5),
                        Container(
                          width: 5,
                          height: 5,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: article.read
                                ? Colors.transparent
                                : flowOrange,
                          ),
                        ),
                        if (article.aiSummary != null) ...[
                          const SizedBox(width: 5),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 3,
                              vertical: 1,
                            ),
                            decoration: BoxDecoration(
                              border: Border.all(
                                color: flowOrange.withValues(alpha: 0.5),
                              ),
                              borderRadius: BorderRadius.circular(1),
                            ),
                            child: Text(
                              'AI',
                              style: monoStyle(
                                size: 7.5,
                                color: flowOrange,
                                weight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 7),
                    Text(
                      article.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: serifStyle(
                        size: 16,
                        height: 1.36,
                        weight: article.read
                            ? FontWeight.w400
                            : FontWeight.w600,
                        letterSpacing: -0.05,
                        color: article.read
                            ? muted.withValues(alpha: 0.72)
                            : ink,
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.desktop)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: -2,
                  child: AnimatedBuilder(
                    animation: Listenable.merge([_hover, speech]),
                    builder: (context, _) {
                      final speaking = speech.isSpeaking(article.id);
                      final visible = _hover.value || speaking;
                      if (!visible) return const SizedBox.shrink();
                      return Align(
                        alignment: Alignment.centerRight,
                        child: _ActionBar(
                          article: article,
                          speaking: speaking,
                          onShare: () => _share(context, article),
                        ),
                      );
                    },
                  ),
                ),
              if (!widget.desktop)
                Positioned(
                  top: 18,
                  right: 0,
                  child: PopupMenuButton<String>(
                    padding: EdgeInsets.zero,
                    iconSize: 18,
                    splashRadius: 16,
                    icon: Icon(Icons.more_horiz_rounded, color: muted),
                    onSelected: (value) async {
                      switch (value) {
                        case 'summary':
                          showSummarySheet(context, article);
                        case 'translate':
                          await state.translateArticle(article);
                        case 'listen':
                          await context.read<SpeechService>().toggle(
                            article.id,
                            articlePlainText(article),
                          );
                        case 'share':
                          await _share(context, article);
                        case 'star':
                          await state.toggleStar(article);
                        case 'read':
                          await state.markRead(article, !article.read);
                      }
                    },
                    itemBuilder: (context) => const [
                      PopupMenuItem(value: 'summary', child: Text('AI 摘要')),
                      PopupMenuItem(value: 'translate', child: Text('翻译文章')),
                      PopupMenuItem(value: 'listen', child: Text('收听文章')),
                      PopupMenuItem(value: 'share', child: Text('分享/复制链接')),
                      PopupMenuItem(value: 'star', child: Text('收藏')),
                      PopupMenuItem(value: 'read', child: Text('标为已读/未读')),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _share(BuildContext context, Article article) async {
    final offset = _shareOffset(context);
    final state = context.read<AppState>();
    final action = await showMenu<String>(
      context: context,
      position: RelativeRect.fromLTRB(
        offset.dx,
        offset.dy,
        offset.dx,
        offset.dy,
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(3)),
      items: const [
        PopupMenuItem(
          value: 'copy',
          child: ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.link_rounded, size: 17),
            title: Text('复制链接', style: TextStyle(fontSize: 14)),
          ),
        ),
        PopupMenuItem(
          value: 'open',
          child: ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.open_in_new_rounded, size: 17),
            title: Text('在新窗口打开原文', style: TextStyle(fontSize: 14)),
          ),
        ),
      ],
    );
    if (!context.mounted) return;
    if (action == 'copy') {
      await Clipboard.setData(ClipboardData(text: article.link));
      state.toast('链接已复制', 'success');
    } else if (action == 'open') {
      final uri = Uri.tryParse(article.link);
      if (uri != null) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    }
  }

  Offset _shareOffset(BuildContext context) {
    final box = context.findRenderObject() as RenderBox?;
    final size = MediaQuery.sizeOf(context);
    if (box == null) return Offset(size.width - 220, 240);
    final origin = box.localToGlobal(Offset.zero);
    return Offset(
      origin.dx + box.size.width - 220,
      origin.dy + box.size.height - 10,
    );
  }
}

class _ActionBar extends StatelessWidget {
  const _ActionBar({
    required this.article,
    required this.speaking,
    required this.onShare,
  });
  final Article article;
  final bool speaking;
  final VoidCallback onShare;

  @override
  Widget build(BuildContext context) {
    final state = context.read<AppState>();
    final actions = [
      (
        Icons.auto_awesome_rounded,
        '摘要帖子',
        article.aiSummary != null,
        () => showSummarySheet(context, article),
      ),
      (
        Icons.translate_rounded,
        '翻译帖子',
        state.hasTranslation(article),
        () => state.translateArticle(article),
      ),
      (
        speaking ? Icons.volume_up_rounded : Icons.volume_up_outlined,
        speaking ? '停止收听' : '收听帖子',
        speaking,
        () => context.read<SpeechService>().toggle(
          article.id,
          articlePlainText(article),
        ),
      ),
      (Icons.ios_share_rounded, '分享帖子', false, onShare),
      (
        article.starred ? Icons.star_rounded : Icons.star_border_rounded,
        article.starred ? '取消收藏' : '收藏帖子',
        article.starred,
        () => state.toggleStar(article),
      ),
      (
        article.read
            ? Icons.radio_button_unchecked_rounded
            : Icons.check_rounded,
        article.read ? '标为未读' : '标为已读',
        article.read,
        () => state.markRead(article, !article.read),
      ),
    ];
    return RepaintBoundary(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        decoration: BoxDecoration(
          color: Theme.of(context).brightness == Brightness.dark
              ? const Color(0xFF252A22)
              : const Color(0xFFFFFCF4),
          borderRadius: BorderRadius.circular(3),
          border: Border.all(color: lineOf(context)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(
                alpha: Theme.of(context).brightness == Brightness.dark
                    ? 0.5
                    : 0.22,
              ),
              blurRadius: 22,
              offset: const Offset(0, 9),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (icon, tooltip, active, onTap) in actions)
              AppIconButton(
                icon: icon,
                tooltip: tooltip,
                active: active,
                size: 15,
                padding: 6,
                onPressed: onTap,
              ),
          ],
        ),
      ),
    );
  }
}
