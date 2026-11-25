import 'dart:async';

import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';
import 'package:flutter/services.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/app_state.dart';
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

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final ai = state.ai;
    final dark = Theme.of(context).brightness == Brightness.dark;
    final speech = context.watch<SpeechService>();
    final speaking = speech.isSpeaking('summary-${article.id}');
    final text = ai.articleId == article.id
        ? ai.text
        : (article.aiSummary?.text ?? '');
    return Container(
      color: dark ? const Color(0xFF27231E) : Colors.white,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 14, 8, 10),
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
                const Expanded(
                  child: Text(
                    'AI 摘要',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                ),
                AppIconButton(
                  icon: speaking
                      ? Icons.stop_circle_outlined
                      : Icons.volume_up_outlined,
                  tooltip: speaking ? '停止收听' : '收听摘要',
                  active: speaking,
                  onPressed: text.trim().isEmpty
                      ? null
                      : () => context.read<SpeechService>().toggle(
                          'summary-${article.id}',
                          text.replaceAll(RegExp(r'[#*`>_-]'), ''),
                        ),
                ),
                AppIconButton(
                  icon: Icons.close_rounded,
                  tooltip: '关闭',
                  onPressed: () {
                    state.closeAi();
                    Navigator.of(context).pop();
                  },
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 10),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    article.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: mutedStyle(context, size: 11.5),
                  ),
                ),
                const SizedBox(width: 10),
                SegmentedButton<SummaryMode>(
                  segments: const [
                    ButtonSegment(
                      value: SummaryMode.tldr,
                      label: Text('速览', style: TextStyle(fontSize: 10.5)),
                    ),
                    ButtonSegment(
                      value: SummaryMode.keyPoints,
                      label: Text('要点', style: TextStyle(fontSize: 10.5)),
                    ),
                    ButtonSegment(
                      value: SummaryMode.detailed,
                      label: Text('详解', style: TextStyle(fontSize: 10.5)),
                    ),
                  ],
                  selected: {ai.mode},
                  showSelectedIcon: false,
                  style: const ButtonStyle(
                    visualDensity: VisualDensity.compact,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    padding: WidgetStatePropertyAll(
                      EdgeInsets.symmetric(horizontal: 8),
                    ),
                  ),
                  onSelectionChanged: (value) {
                    if (ai.status == AiStatus.running) return;
                    unawaited(state.summarize(article, value.first));
                  },
                ),
              ],
            ),
          ),
          if (ai.status == AiStatus.running)
            ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: const LinearProgressIndicator(minHeight: 2.5),
            ),
          Flexible(
            child: Builder(
              builder: (context) {
                if (ai.status == AiStatus.error && ai.articleId == article.id) {
                  return Padding(
                    padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.error_outline_rounded,
                          size: 34,
                          color: const Color(0xFFD4553D),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          ai.error ?? '生成失败',
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 12.5, height: 1.6),
                        ),
                        const SizedBox(height: 14),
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
                    padding: EdgeInsets.all(34),
                    child: Center(
                      child: SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(strokeWidth: 2.2),
                      ),
                    ),
                  );
                }
                return SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
                  child: MarkdownBody(
                    data: text,
                    selectable: true,
                    styleSheet: MarkdownStyleSheet(
                      p: const TextStyle(fontSize: 13.2, height: 1.75),
                      h1: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                      ),
                      h2: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                      h3: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                      listBullet: const TextStyle(fontSize: 13.2, height: 1.75),
                      blockquoteDecoration: BoxDecoration(
                        border: Border(
                          left: BorderSide(
                            color: flowOrange.withValues(alpha: 0.5),
                            width: 3,
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(14, 9, 14, 10),
            decoration: BoxDecoration(
              border: Border(
                top: BorderSide(color: Theme.of(context).dividerColor),
              ),
            ),
            child: Row(
              children: [
                Text(
                  ai.status == AiStatus.running
                      ? '正在生成…'
                      : '由 ${article.aiSummary?.model ?? state.settings.ai.model} 生成',
                  style: mutedStyle(context, size: 10.5),
                ),
                const Spacer(),
                if (text.trim().isNotEmpty && ai.status != AiStatus.running)
                  TextButton.icon(
                    onPressed: () async {
                      await Clipboard.setData(ClipboardData(text: text));
                      state.toast('摘要已复制', 'success');
                    },
                    icon: const Icon(Icons.copy_rounded, size: 14),
                    label: const Text('复制', style: TextStyle(fontSize: 11.5)),
                  ),
                const SizedBox(width: 4),
                TextButton.icon(
                  onPressed: () async {
                    final uri = Uri.tryParse(article.link);
                    if (uri != null) {
                      await launchUrl(
                        uri,
                        mode: LaunchMode.externalApplication,
                      );
                    }
                  },
                  icon: const Icon(Icons.open_in_new_rounded, size: 14),
                  label: const Text('打开原文', style: TextStyle(fontSize: 11.5)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
