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
    final dark = Theme.of(context).brightness == Brightness.dark;
    final items = state.visibleArticles;
    final built = items.isEmpty
        ? const <Widget>[]
        : _buildList(context, state, items);
    return Container(
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF1B1916) : flowPaper,
        border: Border(
          right: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
        ),
      ),
      child: Column(
        children: [
          _header(context, state, items.length),
          if (_searchOpen)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 10),
              child: SizedBox(
                height: 34,
                child: TextField(
                  controller: _search,
                  autofocus: true,
                  onChanged: state.setQuery,
                  style: const TextStyle(fontSize: 12.5),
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
                : ListView.builder(
                    padding: EdgeInsets.zero,
                    itemCount: built.length,
                    itemBuilder: (context, index) => built[index],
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
            padding: const EdgeInsets.fromLTRB(18, 14, 16, 6),
            child: Row(
              children: [
                Text(
                  label,
                  style: mutedStyle(context, size: 11, weight: FontWeight.w600),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Divider(
                    height: 1,
                    color: Theme.of(context).dividerColor
                        .withValues(alpha: 0.6),
                  ),
                ),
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 10, 8),
      child: Row(
        children: [
          if (!widget.desktop && widget.onMenu != null)
            AppIconButton(
              icon: Icons.menu_rounded,
              tooltip: '导航',
              onPressed: widget.onMenu,
            ),
          if (state.selectedFeedId != null ||
              state.selectedFolderId != null) ...[
            FeedGlyph(feed: state.feedById(state.selectedFeedId), size: 20),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Text(
              state.viewTitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.2,
              ),
            ),
          ),
          const SizedBox(width: 7),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              color: flowOrange.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Text(
              '$count',
              style: const TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: flowOrange,
              ),
            ),
          ),
          const Spacer(),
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
                color: dark ? const Color(0xFFB7B0A5) : const Color(0xFF6B655D),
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    Widget tab(String label, bool selected, VoidCallback onTap) {
      return InkWell(
        borderRadius: BorderRadius.circular(7),
        mouseCursor: SystemMouseCursors.click,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 6),
          decoration: BoxDecoration(
            color: selected
                ? (dark ? const Color(0xFF332D26) : Colors.white)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(7),
            border: Border.all(
              color: selected
                  ? (dark ? const Color(0xFF3A352F) : flowLine)
                  : Colors.transparent,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 0, 14, 8),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              color: dark ? const Color(0xFF27231E) : const Color(0xFFF0EDE6),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                tab(
                  '全部',
                  !state.settings.unreadOnly,
                  () => state.setUnreadOnly(false),
                ),
                tab(
                  '未读',
                  state.settings.unreadOnly,
                  () => state.setUnreadOnly(true),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _empty(BuildContext context, AppState state) {
    if (state.feeds.isEmpty) {
      return _onboarding(context, state);
    }
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: flowOrange.withValues(alpha: 0.09),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.inbox_rounded,
                color: flowOrange,
                size: 27,
              ),
            ),
            const SizedBox(height: 14),
            Text(
              state.query.isEmpty ? '这里还没有文章' : '没有匹配的文章',
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 5),
            Text(
              state.query.isEmpty ? '刷新订阅，或换一个分组看看。' : '试试更短的关键词。',
              style: mutedStyle(context, size: 12),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 14),
            OutlinedButton.icon(
              onPressed: state.refreshAll,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('刷新订阅'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _onboarding(BuildContext context, AppState state) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(24, 26, 24, 30),
      children: [
        Center(
          child: Container(
            width: 68,
            height: 68,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFFFF7A28), flowOrange],
              ),
              borderRadius: BorderRadius.circular(19),
              boxShadow: [
                BoxShadow(
                  color: flowOrange.withValues(alpha: 0.24),
                  blurRadius: 24,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: const Icon(
              Icons.rss_feed_rounded,
              color: Colors.white,
              size: 33,
            ),
          ),
        ),
        const SizedBox(height: 18),
        const Center(
          child: Text(
            '让信息安静地流动',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.4,
            ),
          ),
        ),
        const SizedBox(height: 9),
        Text(
          '导入你现有的订阅，或添加一个新的 RSS / Atom 源。文章与阅读进度保存在本设备，AI 摘要与翻译按需生成。',
          textAlign: TextAlign.center,
          style: mutedStyle(context, size: 12.5).copyWith(height: 1.7),
        ),
        const SizedBox(height: 24),
        FilledButton.icon(
          onPressed: _importingOpml ? null : () => _importOpml(context, state),
          icon: _importingOpml
              ? const SizedBox(
                  width: 15,
                  height: 15,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : const Icon(Icons.file_download_outlined, size: 17),
          label: Text(_importingOpml ? '导入中…' : '导入 OPML'),
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(46)),
        ),
        const SizedBox(height: 9),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => _loadSample(context, state),
                icon: const Icon(Icons.auto_awesome_outlined, size: 16),
                label: const Text('载入示例订阅'),
              ),
            ),
            const SizedBox(width: 9),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: widget.onAddFeed,
                icon: const Icon(Icons.add_rounded, size: 17),
                label: const Text('添加订阅'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 28),
        _feature(
          context,
          Icons.auto_awesome_rounded,
          'AI 摘要与翻译',
          '一键生成速览、要点或详解，支持全文双语对照翻译。',
        ),
        _feature(
          context,
          Icons.storage_rounded,
          '本地优先',
          '订阅与文章存储在本机 SQLite，离线也能阅读。',
        ),
        _feature(
          context,
          Icons.devices_rounded,
          '跨端体验',
          '同一套界面运行在 Windows、Android 与网页。',
        ),
      ],
    );
  }

  Widget _feature(
    BuildContext context,
    IconData icon,
    String title,
    String caption,
  ) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: flowOrange.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(9),
            ),
            child: Icon(icon, size: 17, color: flowOrange),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  caption,
                  style: mutedStyle(context, size: 11.5).copyWith(height: 1.5),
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

  Future<void> _loadSample(BuildContext context, AppState state) async {
    try {
      final raw = await DefaultAssetBundle.of(context)
          .loadString('assets/sample-feeds.opml');
      final result = await state.importOpml(raw, allowUnverified: true);
      state.toast('已载入 ${result.feeds} 个示例订阅，正在获取文章…', 'success');
      unawaited(state.refreshAll());
    } catch (exception) {
      state.toast('载入示例失败：$exception', 'error');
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    final isSpeaking = speech.isSpeaking(article.id);

    return MouseRegion(
      onEnter: (_) => _hover.value = true,
      onExit: (_) => _hover.value = false,
      cursor: SystemMouseCursors.click,
      child: GestureDetector(
        onTap: () => state.selectArticle(article),
        child: Container(
          padding: const EdgeInsets.fromLTRB(16, 13, 14, 14),
          decoration: BoxDecoration(
            color: selected
                ? flowOrange.withValues(alpha: dark ? 0.12 : 0.055)
                : Colors.transparent,
            border: Border(
              bottom: BorderSide(
                color: dark
                    ? const Color(0xFF25221E)
                    : flowLine.withValues(alpha: 0.75),
              ),
              left: BorderSide(
                color: selected ? flowOrange : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Stack(
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            FeedGlyph(feed: feed, size: 14, radius: 4),
                            const SizedBox(width: 5),
                            Flexible(
                              child: Text(
                                feed?.title ?? '未知订阅',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w600,
                                  color: dark
                                      ? const Color(0xFF9E978C)
                                      : const Color(0xFF807A71),
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 5,
                              ),
                              child: Text(
                                '·',
                                style: mutedStyle(context, size: 10),
                              ),
                            ),
                            Text(
                              relativeTime(article.time),
                              style: mutedStyle(context, size: 10.5),
                            ),
                            const SizedBox(width: 6),
                            if (!article.read)
                              Container(
                                width: 5,
                                height: 5,
                                decoration: const BoxDecoration(
                                  color: flowOrange,
                                  shape: BoxShape.circle,
                                ),
                              ),
                            if (article.aiSummary != null)
                              const Padding(
                                padding: EdgeInsets.only(left: 5),
                                child: Pill(label: 'AI'),
                              ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          article.title,
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 14,
                            height: 1.42,
                            fontWeight: article.read
                                ? FontWeight.w500
                                : FontWeight.w700,
                            letterSpacing: -0.1,
                            color: article.read
                                ? (dark
                                      ? const Color(0xFFC9C2B7)
                                      : const Color(0xFF4F4A43))
                                : null,
                          ),
                        ),
                        if (article.summary.trim().isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            article.summary,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: mutedStyle(
                              context,
                              size: 11.5,
                            ).copyWith(height: 1.5),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (article.imageUrl != null &&
                      article.imageUrl!.isNotEmpty) ...[
                    const SizedBox(width: 12),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(9),
                      child: Image.network(
                        article.imageUrl!,
                        width: 78,
                        height: 64,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => const SizedBox.shrink(),
                      ),
                    ),
                  ],
                ],
              ),
              if (widget.desktop)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: -2,
                  child: ValueListenableBuilder<bool>(
                    valueListenable: _hover,
                    builder: (context, hover, _) => hover
                        ? Align(
                            alignment: Alignment.centerRight,
                            child: _ActionBar(
                              article: article,
                              speaking: isSpeaking,
                              onShare: () => _share(context, article),
                            ),
                          )
                        : const SizedBox.shrink(),
                  ),
                ),
              if (!widget.desktop)
                Positioned(
                  top: -6,
                  right: 0,
                  child: PopupMenuButton<String>(
                    padding: EdgeInsets.zero,
                    iconSize: 18,
                    splashRadius: 16,
                    icon: Icon(
                      Icons.more_horiz_rounded,
                      color: dark ? const Color(0xFF8E877C) : flowMuted,
                    ),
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
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      items: const [
        PopupMenuItem(
          value: 'copy',
          child: ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.link_rounded, size: 17),
            title: Text('复制链接', style: TextStyle(fontSize: 12.5)),
          ),
        ),
        PopupMenuItem(
          value: 'open',
          child: ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            leading: Icon(Icons.open_in_new_rounded, size: 17),
            title: Text('在新窗口打开原文', style: TextStyle(fontSize: 12.5)),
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
    final dark = Theme.of(context).brightness == Brightness.dark;
    final actions = [
      (
        Icons.auto_awesome_rounded,
        'AI 摘要',
        article.aiSummary != null,
        () => showSummarySheet(context, article),
      ),
      (
        Icons.translate_rounded,
        '翻译文章',
        state.hasTranslation(article),
        () => state.translateArticle(article),
      ),
      (
        speaking ? Icons.volume_up_rounded : Icons.volume_up_outlined,
        speaking ? '停止收听' : '收听文章',
        speaking,
        () => context.read<SpeechService>().toggle(
          article.id,
          articlePlainText(article),
        ),
      ),
      (Icons.ios_share_rounded, '分享', false, onShare),
      (
        article.starred ? Icons.star_rounded : Icons.star_border_rounded,
        article.starred ? '取消收藏' : '收藏',
        article.starred,
        () => state.toggleStar(article),
      ),
      (
        article.read ? Icons.mark_email_unread_outlined : Icons.check_rounded,
        article.read ? '标为未读' : '标为已读',
        article.read,
        () => state.markRead(article, !article.read),
      ),
    ];
    return RepaintBoundary(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        decoration: BoxDecoration(
          color: dark ? const Color(0xFF292621) : Colors.white,
          borderRadius: BorderRadius.circular(9),
          border: Border.all(color: dark ? const Color(0xFF3C3630) : flowLine),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (icon, tooltip, active, onTap) in actions)
              AppIconButton(
                icon: icon,
                tooltip: tooltip,
                showTooltip: false,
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
