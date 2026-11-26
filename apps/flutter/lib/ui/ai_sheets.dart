import 'dart:async';

import 'package:flutter/material.dart' hide Text;
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:provider/provider.dart';

import '../core/app_state.dart';
import '../l10n/localized_text.dart';
import '../models.dart';
import '../services/speech_service.dart';
import 'theme.dart';
import 'widgets.dart';

void showSummarySheet(
  BuildContext context,
  Article article, {
  SummaryMode? mode,
}) {
  final state = context.read<AppState>();
  unawaited(
    state.summarize(
      article,
      mode ?? article.aiSummary?.mode ?? SummaryMode.keyPoints,
    ),
  );
  showFlowSheet(context, maxWidth: 580, child: SummarySheet(article: article));
}

class SummarySheet extends StatelessWidget {
  const SummarySheet({super.key, required this.article});
  final Article article;

  void _close(BuildContext context, AppState state) {
    state.closeAi();
    Navigator.of(context).pop();
  }

  void _openArticle(BuildContext context, AppState state) {
    state.closeAi();
    Navigator.of(context).pop();
    state.selectArticle(article);
  }

  String _summarySpeechText(String markdown) {
    return markdown
        .replaceAllMapped(
          RegExp(r'\[([^\]]+)\]\([^)]*\)'),
          (match) => match.group(1) ?? '',
        )
        .replaceAll(RegExp(r'^#{1,6}\s*', multiLine: true), '')
        .replaceAll(RegExp(r'^\s*[-*+]\s*', multiLine: true), '')
        .replaceAll(RegExp(r'^\s*>\s?', multiLine: true), '')
        .replaceAll(RegExp(r'[*_`~]'), '')
        .replaceAll(RegExp(r'\n{3,}'), '\n\n')
        .trim();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final ai = state.ai;
    final feed = state.feedById(article.feedId);
    final speech = context.watch<SpeechService>();
    final speechId = 'summary:${article.id}';
    final speaking = speech.isSpeaking(speechId);
    final text = ai.articleId == article.id
        ? ai.text
        : (article.aiSummary?.text ?? '');
    final speechText = _summarySpeechText(text);
    final ink = inkOf(context);
    final muted = mutedOf(context);
    final paper = paperOf(context);

    return Container(
      color: paper,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 13, 10, 11),
            child: Row(
              children: [
                FeedGlyph(feed: feed, size: 20, radius: 3),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    feed?.title ?? '订阅文章',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12.5,
                      height: 1.2,
                      fontWeight: FontWeight.w600,
                      color: ink,
                    ),
                  ),
                ),
                AppIconButton(
                  icon: Icons.close_rounded,
                  tooltip: '关闭',
                  onPressed: () => _close(context, state),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 1, 18, 14),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                article.title,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: serifStyle(
                  size: 17,
                  height: 1.34,
                  weight: FontWeight.w600,
                  letterSpacing: -0.1,
                  color: ink,
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 2),
            child: Row(
              children: [
                const Icon(
                  Icons.auto_awesome_rounded,
                  size: 14,
                  color: flowOrange,
                ),
                const SizedBox(width: 5),
                Text(
                  'AI 摘要',
                  style: monoStyle(
                    size: 11,
                    color: flowOrange,
                    letterSpacing: 0.4,
                    weight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          if (ai.status == AiStatus.running)
            const Padding(
              padding: EdgeInsets.fromLTRB(18, 6, 18, 0),
              child: LinearProgressIndicator(minHeight: 2),
            ),
          Flexible(
            child: Builder(
              builder: (context) {
                if (ai.status == AiStatus.error && ai.articleId == article.id) {
                  return Padding(
                    padding: const EdgeInsets.fromLTRB(18, 20, 18, 18),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.error_outline_rounded,
                          size: 30,
                          color: flowDanger,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          ai.error ?? '生成失败',
                          textAlign: TextAlign.center,
                          style: serifStyle(size: 13, height: 1.6, color: ink),
                        ),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          children: [
                            FilledButton(
                              onPressed: () =>
                                  state.summarize(article, ai.mode),
                              child: const Text('重试'),
                            ),
                            OutlinedButton(
                              onPressed: () {
                                state.closeAi();
                                Navigator.of(context).pop();
                                state.setShowSettings(true);
                              },
                              child: const Text('AI 设置'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  );
                }
                if (text.trim().isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.all(30),
                    child: Center(
                      child: SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ),
                  );
                }
                return SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(18, 8, 18, 12),
                  child: MarkdownBody(
                    data: text,
                    selectable: true,
                    styleSheet: MarkdownStyleSheet(
                      p: serifStyle(size: 14.5, height: 1.7, color: ink),
                      listBullet: serifStyle(
                        size: 14.5,
                        height: 1.7,
                        color: ink,
                      ),
                      h1: serifStyle(
                        size: 18,
                        weight: FontWeight.w600,
                        color: ink,
                      ),
                      h2: serifStyle(
                        size: 16,
                        weight: FontWeight.w600,
                        color: ink,
                      ),
                      h3: serifStyle(
                        size: 14.5,
                        weight: FontWeight.w600,
                        color: ink,
                      ),
                      code: monoStyle(size: 12, color: ink),
                      blockquoteDecoration: BoxDecoration(
                        border: Border(
                          left: BorderSide(color: flowOrange, width: 2),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 9, 14, 11),
            decoration: BoxDecoration(
              border: Border(top: BorderSide(color: lineOf(context))),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'AI 根据 Feed 文本生成摘要',
                  style: TextStyle(fontSize: 10.5, color: muted),
                ),
                const SizedBox(height: 9),
                Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: speechText.isEmpty
                          ? null
                          : () => speech.toggle(speechId, speechText),
                      icon: Icon(
                        speaking
                            ? Icons.stop_circle_outlined
                            : Icons.volume_up_outlined,
                        size: 15,
                      ),
                      label: Text(speaking ? '停止收听' : '收听摘要'),
                    ),
                    const Spacer(),
                    FilledButton.icon(
                      onPressed: () => _openArticle(context, state),
                      icon: const Icon(Icons.arrow_forward_rounded, size: 15),
                      label: const Text('打开文章'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
