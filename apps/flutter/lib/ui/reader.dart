import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/app_state.dart';
import '../core/article_content.dart';
import '../core/feed_parser.dart';
import '../models.dart';
import '../services/speech_service.dart';
import 'ai_sheets.dart';
import 'theme.dart';
import 'utils.dart';
import 'widgets.dart';

class Reader extends StatefulWidget {
  const Reader({super.key, required this.article, required this.onBack});
  final Article article;
  final VoidCallback onBack;

  @override
  State<Reader> createState() => _ReaderState();
}

class _ReaderState extends State<Reader> {
  final ScrollController _scroll = ScrollController();
  bool _showTop = false;
  String? _loadedId;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      final show = _scroll.offset > 220;
      if (show != _showTop) setState(() => _showTop = show);
    });
    _prepare();
  }

  @override
  void didUpdateWidget(covariant Reader oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.article.id != widget.article.id) {
      _prepare();
      if (_scroll.hasClients) _scroll.jumpTo(0);
    }
  }

  void _prepare() {
    final state = context.read<AppState>();
    final article = widget.article;
    if (_loadedId == article.id) return;
    _loadedId = article.id;
    if (article.extractedHtml == null &&
        state.settings.autoExtract &&
        article.link.isNotEmpty) {
      unawaited(state.ensureFullText(article));
    }
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final article = widget.article;
    final feed = state.feedById(article.feedId);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final isAndroid = defaultTargetPlatform == TargetPlatform.android;
    return Container(
      color: dark ? const Color(0xFF1B1916) : flowPaper,
      child: Stack(
        children: [
          Column(
            children: [
              _topBar(context, state, article, feed),
              Expanded(
                child: SingleChildScrollView(
                  controller: _scroll,
                  padding: EdgeInsets.only(bottom: isAndroid ? 142 : 90),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 780),
                      child: Padding(
                        padding: EdgeInsets.fromLTRB(
                          MediaQuery.sizeOf(context).width < 700 ? 20 : 36,
                          22,
                          MediaQuery.sizeOf(context).width < 700 ? 20 : 36,
                          30,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              article.title,
                              style: TextStyle(
                                fontSize: MediaQuery.sizeOf(context).width < 700
                                    ? 24
                                    : 29,
                                height: 1.32,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.5,
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                FeedGlyph(feed: feed, size: 17, radius: 4),
                                const SizedBox(width: 6),
                                Flexible(
                                  child: Text(
                                    feed?.title ?? '',
                                    style: mutedStyle(
                                      context,
                                      size: 11.5,
                                      weight: FontWeight.w600,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                const SizedBox(width: 7),
                                Text('·', style: mutedStyle(context, size: 11)),
                                const SizedBox(width: 7),
                                Text(
                                  relativeTime(article.time),
                                  style: mutedStyle(context, size: 11.5),
                                ),
                                const SizedBox(width: 7),
                                Text('·', style: mutedStyle(context, size: 11)),
                                const SizedBox(width: 7),
                                Text(
                                  readingTime(article),
                                  style: mutedStyle(context, size: 11.5),
                                ),
                              ],
                            ),
                            if (article.categories.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                children: [
                                  for (final category
                                      in article.categories.take(4))
                                    Pill(label: '#$category', color: flowMuted),
                                ],
                              ),
                            ],
                            const SizedBox(height: 20),
                            _summaryCard(context, state, article),
                            if (state.translationOpen &&
                                state.translate.articleId == article.id) ...[
                              const SizedBox(height: 12),
                              _translationBanner(context, state, article),
                            ],
                            const SizedBox(height: 22),
                            _body(context, state, article),
                            const SizedBox(height: 28),
                            _footer(context, article),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
          if (isAndroid)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: _articleNav(context, state, article),
            ),
          _readingProgress(context),
          if (_showTop)
            Positioned(
              right: 22,
              bottom: 22,
              child: AnimatedOpacity(
                opacity: 1,
                duration: const Duration(milliseconds: 160),
                child: Material(
                  color: dark ? const Color(0xFF292621) : Colors.white,
                  shape: const CircleBorder(),
                  elevation: 3,
                  child: AppIconButton(
                    icon: Icons.arrow_upward_rounded,
                    tooltip: '回到顶部',
                    size: 18,
                    padding: 11,
                    onPressed: () => _scroll.animateTo(
                      0,
                      duration: const Duration(milliseconds: 320),
                      curve: Curves.easeOutCubic,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _readingProgress(BuildContext context) {
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: IgnorePointer(
        child: SizedBox(
          height: 2.5,
          child: AnimatedBuilder(
            animation: _scroll,
            builder: (context, _) {
              final max = _scroll.hasClients
                  ? _scroll.position.maxScrollExtent
                  : 0.0;
              final value = max <= 0
                  ? 0.0
                  : (_scroll.offset / max).clamp(0.0, 1.0).toDouble();
              return Stack(
                fit: StackFit.expand,
                children: [
                  const ColoredBox(color: Colors.transparent),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: FractionallySizedBox(
                      widthFactor: value,
                      heightFactor: 1,
                      child: ColoredBox(color: flowOrange),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _articleNav(BuildContext context, AppState state, Article article) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final articles = state.visibleArticles;
    final index = articles.indexWhere((item) => item.id == article.id);
    final hasPrevious = index > 0;
    final hasNext = index >= 0 && index < articles.length - 1;
    Widget button(
      IconData icon,
      String label,
      bool enabled,
      VoidCallback onTap,
    ) {
      return InkWell(
        onTap: enabled ? onTap : null,
        child: Center(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 17,
                color: enabled
                    ? (dark ? const Color(0xFFE9E3D9) : const Color(0xFF4A453D))
                    : (dark
                          ? const Color(0xFF5A544B)
                          : const Color(0xFFB6AFA3)),
              ),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: enabled
                      ? (dark
                            ? const Color(0xFFE9E3D9)
                            : const Color(0xFF4A453D))
                      : (dark
                            ? const Color(0xFF5A544B)
                            : const Color(0xFFB6AFA3)),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Material(
      color: dark ? const Color(0xFF211E1A) : flowPaper,
      child: SafeArea(
        top: false,
        child: Container(
          height: 50,
          decoration: BoxDecoration(
            border: Border(
              top: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: button(
                  Icons.chevron_left_rounded,
                  '上一篇',
                  hasPrevious,
                  () => state.selectRelativeArticle(-1),
                ),
              ),
              Container(
                width: 1,
                height: 18,
                color: dark ? const Color(0xFF3A342C) : flowLine,
              ),
              Expanded(
                child: button(
                  Icons.chevron_right_rounded,
                  '下一篇',
                  hasNext,
                  () => state.selectRelativeArticle(1),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _topBar(
    BuildContext context,
    AppState state,
    Article article,
    Feed? feed,
  ) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final speech = context.watch<SpeechService>();
    final speaking = speech.isSpeaking(article.id);
    return Container(
      height: 54,
      padding: const EdgeInsets.symmetric(horizontal: 8),
      decoration: BoxDecoration(
        color: dark ? const Color(0xFF211E1A) : flowPaper,
        border: Border(
          bottom: BorderSide(color: dark ? const Color(0xFF3A342C) : flowLine),
        ),
      ),
      child: Row(
        children: [
          AppIconButton(
            icon: Icons.arrow_back_rounded,
            tooltip: '返回列表',
            onPressed: widget.onBack,
          ),
          if (state.settings.sidebarHidden)
            AppIconButton(
              icon: Icons.menu_rounded,
              tooltip: '显示侧栏',
              onPressed: () => state.setSidebarHidden(false),
            ),
          if (state.settings.listHidden)
            AppIconButton(
              icon: Icons.view_list_rounded,
              tooltip: '显示文章列表',
              onPressed: () => state.setListHidden(false),
            ),
          const SizedBox(width: 4),
          FeedGlyph(feed: feed, size: 20),
          const SizedBox(width: 7),
          Expanded(
            child: Text(
              feed?.title ?? '',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          AppIconButton(
            icon: Icons.auto_awesome_rounded,
            tooltip: 'AI 摘要',
            active: article.aiSummary != null,
            onPressed: () => showSummarySheet(context, article),
          ),
          AppIconButton(
            icon: Icons.translate_rounded,
            tooltip: '翻译文章',
            active: state.hasTranslation(article),
            onPressed: () => state.translateArticle(article),
          ),
          AppIconButton(
            icon: speaking ? Icons.volume_up_rounded : Icons.volume_up_outlined,
            tooltip: speaking ? '停止收听' : '收听文章',
            active: speaking,
            onPressed: () => context.read<SpeechService>().toggle(
              article.id,
              articlePlainText(article),
            ),
          ),
          AppIconButton(
            icon: article.starred
                ? Icons.star_rounded
                : Icons.star_border_rounded,
            tooltip: article.starred ? '取消收藏' : '收藏',
            active: article.starred,
            onPressed: () => state.toggleStar(article),
          ),
          PopupMenuButton<String>(
            tooltip: '更多',
            icon: Icon(
              Icons.more_horiz_rounded,
              size: 19,
              color: dark ? const Color(0xFFB7B0A5) : const Color(0xFF6B655D),
            ),
            onSelected: (value) async {
              switch (value) {
                case 'copy':
                  await Clipboard.setData(ClipboardData(text: article.link));
                  state.toast('链接已复制', 'success');
                case 'open':
                  final uri = Uri.tryParse(article.link);
                  if (uri != null) {
                    await launchUrl(uri, mode: LaunchMode.externalApplication);
                  }
                case 'read':
                  await state.markRead(article, !article.read);
                case 'refresh':
                  unawaited(state.ensureFullText(article));
                  state.toast('正在重新抓取全文', 'info');
              }
            },
            itemBuilder: (context) => const [
              PopupMenuItem(value: 'copy', child: Text('复制链接')),
              PopupMenuItem(value: 'open', child: Text('在浏览器打开原文')),
              PopupMenuItem(value: 'read', child: Text('标为已读/未读')),
              PopupMenuItem(value: 'refresh', child: Text('重新抓取全文')),
            ],
          ),
        ],
      ),
    );
  }

  Widget _summaryCard(BuildContext context, AppState state, Article article) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final summary = article.aiSummary;
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: () => showSummarySheet(context, article, mode: summary?.mode),
      child: Container(
        padding: const EdgeInsets.fromLTRB(13, 11, 11, 11),
        decoration: BoxDecoration(
          color: flowOrange.withValues(alpha: dark ? 0.08 : 0.045),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: flowOrange.withValues(alpha: 0.24)),
        ),
        child: Row(
          children: [
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(
                color: flowOrange.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(
                Icons.auto_awesome_rounded,
                size: 16,
                color: flowOrange,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Text(
                        'AI 摘要',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if (summary != null) ...[
                        const SizedBox(width: 6),
                        Pill(label: summaryModeLabel(summary.mode)),
                      ],
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    summary == null
                        ? '用 AI 快速抓住这篇文章的重点。'
                        : truncate(stripHtml(summary.text), 86),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: mutedStyle(
                      context,
                      size: 11.5,
                    ).copyWith(height: 1.5),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded, size: 18, color: flowMuted),
          ],
        ),
      ),
    );
  }

  Widget _translationBanner(
    BuildContext context,
    AppState state,
    Article article,
  ) {
    final translate = state.translate;
    final running = translate.status == AiStatus.running;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
      decoration: BoxDecoration(
        color: Theme.of(context).brightness == Brightness.dark
            ? const Color(0xFF27231E)
            : Colors.white,
        borderRadius: BorderRadius.circular(11),
        border: Border.all(color: Theme.of(context).dividerColor),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Icon(
                running ? Icons.translate_rounded : Icons.translate_rounded,
                size: 15,
                color: flowMuted,
              ),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  translate.status == AiStatus.error
                      ? '翻译失败：${translate.error ?? '未知错误'}'
                      : running
                      ? '正在翻译 ${translate.doneBlocks}/${translate.totalBlocks} 段'
                      : '双语对照 · ${languageLabel(state.settings.targetLanguage)}',
                  style: mutedStyle(context, size: 11.5),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              SegmentedButton<TranslationMode>(
                segments: const [
                  ButtonSegment(
                    value: TranslationMode.bilingual,
                    label: Text('双语', style: TextStyle(fontSize: 10)),
                  ),
                  ButtonSegment(
                    value: TranslationMode.translated,
                    label: Text('仅译文', style: TextStyle(fontSize: 10)),
                  ),
                ],
                selected: {state.translationMode},
                showSelectedIcon: false,
                style: ButtonStyle(
                  visualDensity: VisualDensity.compact,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  textStyle: const WidgetStatePropertyAll(
                    TextStyle(fontSize: 10),
                  ),
                  padding: const WidgetStatePropertyAll(
                    EdgeInsets.symmetric(horizontal: 7),
                  ),
                ),
                onSelectionChanged: (value) {
                  unawaited(state.setTranslationMode(value.first));
                },
              ),
              AppIconButton(
                icon: Icons.refresh_rounded,
                tooltip: '重新翻译',
                size: 15,
                onPressed: running
                    ? null
                    : () => state.translateArticle(article, force: true),
              ),
              AppIconButton(
                icon: Icons.close_rounded,
                tooltip: '关闭译文',
                size: 15,
                onPressed: state.closeTranslation,
              ),
            ],
          ),
          if (running) ...[
            const SizedBox(height: 7),
            ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: LinearProgressIndicator(
                value: translate.progress,
                minHeight: 2.5,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _body(BuildContext context, AppState state, Article article) {
    final html = article.extractedHtml ?? article.contentHtml;
    final blocks = parseArticleBlocks(html);
    final translation = article.translations[state.settings.targetLanguage];
    final translatedBlocks = translation?.blocks ?? const <String, String>{};
    final showTranslation =
        state.translationOpen &&
        state.translate.articleId == article.id &&
        translatedBlocks.isNotEmpty;
    final fontSize = state.settings.fontSize.toDouble();
    final dark = Theme.of(context).brightness == Brightness.dark;
    final onlyTranslated = state.translationMode == TranslationMode.translated;

    if (blocks.isEmpty) {
      final text = stripHtml(html);
      if (text.isEmpty || isArticleChromeText(text)) {
        return Text(
          article.summary.isEmpty || isArticleChromeText(article.summary)
              ? '这篇文章没有可显示的正文。'
              : article.summary,
          style: TextStyle(fontSize: fontSize, height: 1.85),
        );
      }
      return SelectableText(
        text,
        style: TextStyle(fontSize: fontSize, height: 1.85),
      );
    }

    var textIndex = 0;
    final widgets = <Widget>[];
    for (final block in blocks) {
      if (block.kind == BlockKind.image) {
        if (!onlyTranslated) {
          widgets.add(
            Padding(
              padding: const EdgeInsets.only(bottom: 18),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.network(
                  block.imageUrl,
                  fit: BoxFit.cover,
                  width: double.infinity,
                  errorBuilder: (_, _, _) => const SizedBox.shrink(),
                ),
              ),
            ),
          );
        }
        continue;
      }
      final translatable = isTranslatableBlock(block);
      final translated = showTranslation && translatable
          ? translatedBlocks['$textIndex']
          : null;
      if (translatable) textIndex++;
      if (block.kind == BlockKind.heading) {
        widgets.add(
          Padding(
            padding: EdgeInsets.only(top: block.level <= 2 ? 14 : 8, bottom: 8),
            child: Text(
              onlyTranslated && translated != null ? translated : block.text,
              style: TextStyle(
                fontSize: (block.level <= 2 ? fontSize + 4 : fontSize + 1),
                fontWeight: FontWeight.w700,
                height: 1.4,
                letterSpacing: -0.2,
              ),
            ),
          ),
        );
        if (!onlyTranslated && translated != null) {
          widgets.add(_translatedText(context, translated, fontSize));
        }
        continue;
      }
      if (block.kind == BlockKind.image) continue;
      if (block.kind == BlockKind.code) {
        widgets.add(
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 14),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: dark ? const Color(0xFF27231E) : const Color(0xFFF2EFE8),
              borderRadius: BorderRadius.circular(8),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: SelectableText(
                block.text,
                style: const TextStyle(
                  fontFamily: 'Consolas',
                  fontSize: 12.5,
                  height: 1.6,
                ),
              ),
            ),
          ),
        );
        continue;
      }
      Widget paragraph;
      if (block.kind == BlockKind.quote) {
        paragraph = Container(
          margin: const EdgeInsets.only(bottom: 14),
          padding: const EdgeInsets.only(left: 12),
          decoration: BoxDecoration(
            border: Border(
              left: BorderSide(
                color: flowOrange.withValues(alpha: 0.5),
                width: 3,
              ),
            ),
          ),
          child: Text(
            block.text,
            style: TextStyle(
              fontSize: fontSize - 0.5,
              height: 1.8,
              color: mutedStyle(context).color,
            ),
          ),
        );
      } else if (block.kind == BlockKind.listItem) {
        paragraph = Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: EdgeInsets.only(top: fontSize * 0.6, right: 8),
              child: Container(
                width: 4,
                height: 4,
                decoration: const BoxDecoration(
                  color: flowOrange,
                  shape: BoxShape.circle,
                ),
              ),
            ),
            Expanded(
              child: SelectableText(
                block.text,
                style: TextStyle(fontSize: fontSize, height: 1.85),
              ),
            ),
          ],
        );
      } else {
        paragraph = SelectableText(
          onlyTranslated && translated != null ? translated : block.text,
          style: TextStyle(
            fontSize: fontSize,
            height: 1.9,
            letterSpacing: 0.05,
          ),
        );
      }
      widgets.add(
        Padding(padding: const EdgeInsets.only(bottom: 15), child: paragraph),
      );
      if (!onlyTranslated &&
          translated != null &&
          block.kind != BlockKind.quote) {
        widgets.add(_translatedText(context, translated, fontSize));
      }
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: widgets,
    );
  }

  Widget _translatedText(BuildContext context, String text, double fontSize) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 15, left: 0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.only(left: 10),
        decoration: BoxDecoration(
          border: Border(
            left: BorderSide(
              color: flowOrange.withValues(alpha: 0.35),
              width: 2,
            ),
          ),
        ),
        child: SelectableText(
          text,
          style: TextStyle(
            fontSize: fontSize - 0.3,
            height: 1.8,
            color: Theme.of(context).brightness == Brightness.dark
                ? const Color(0xFFC7C0B5)
                : const Color(0xFF5D5750),
          ),
        ),
      ),
    );
  }

  Widget _footer(BuildContext context, Article article) {
    return Container(
      padding: const EdgeInsets.only(top: 16),
      decoration: BoxDecoration(
        border: Border(top: BorderSide(color: Theme.of(context).dividerColor)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OutlinedButton.icon(
            onPressed: () async {
              final uri = Uri.tryParse(article.link);
              if (uri != null) {
                await launchUrl(uri, mode: LaunchMode.externalApplication);
              }
            },
            icon: const Icon(Icons.open_in_new_rounded, size: 15),
            label: Text(
              '在浏览器中打开原文${hostOf(article.link).isEmpty ? '' : ' · ${hostOf(article.link)}'}',
              style: const TextStyle(fontSize: 12),
            ),
          ),
        ],
      ),
    );
  }
}
