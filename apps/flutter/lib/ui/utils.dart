import 'package:flutter/material.dart';

import '../core/feed_parser.dart';
import '../models.dart';

String relativeTime(int? milliseconds) {
  if (milliseconds == null || milliseconds <= 0) return '';
  final delta = DateTime.now().difference(
    DateTime.fromMillisecondsSinceEpoch(milliseconds),
  );
  if (delta.inMinutes < 1) return '刚刚';
  if (delta.inMinutes < 60) return '${delta.inMinutes} 分钟前';
  if (delta.inHours < 24) return '${delta.inHours} 小时前';
  if (delta.inDays < 7) return '${delta.inDays} 天前';
  final date = DateTime.fromMillisecondsSinceEpoch(milliseconds);
  return '${date.month}月${date.day}日';
}

String dateHeading(int milliseconds) {
  final date = DateTime.fromMillisecondsSinceEpoch(milliseconds);
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(date.year, date.month, date.day);
  final difference = today.difference(day).inDays;
  if (difference <= 0) return '今天';
  if (difference == 1) return '昨天';
  if (difference < 7) return '$difference 天前';
  if (date.year == now.year) return '${date.month}月${date.day}日';
  return '${date.year}年${date.month}月${date.day}日';
}

String readingTime(Article article) {
  final words = stripHtml(
    article.contentHtml.isEmpty ? article.summary : article.contentHtml,
  ).length;
  final minutes = (words / 420).ceil().clamp(1, 99);
  return '$minutes 分钟阅读';
}

String articlePlainText(Article article) {
  final body = stripHtml(article.extractedHtml ?? article.contentHtml);
  final text = body.isEmpty ? article.summary : body;
  return '${article.title}。${stripHtml(text)}';
}

String hostOf(String url) {
  try {
    return Uri.parse(url).host.replaceFirst('www.', '');
  } catch (_) {
    return url;
  }
}

Color colorForKey(String value) {
  const palette = [
    Color(0xFF2DA58E),
    Color(0xFF5B6CFF),
    Color(0xFFE05B45),
    Color(0xFFB05BC4),
    Color(0xFFCF8A2C),
    Color(0xFF2D7DD2),
  ];
  var hash = 0;
  for (final char in value.codeUnits) {
    hash = (hash * 31 + char) & 0x7fffffff;
  }
  return palette[hash % palette.length];
}

String initials(String value) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return '·';
  final first = String.fromCharCode(trimmed.runes.first).toUpperCase();
  return first;
}

String summaryModeLabel(SummaryMode mode) => switch (mode) {
  SummaryMode.tldr => '速览',
  SummaryMode.keyPoints => '要点',
  SummaryMode.detailed => '详解',
};

String languageLabel(String code) => switch (code) {
  'auto' => '跟随原文',
  'zh-CN' => '简体中文',
  'zh-TW' => '繁體中文',
  'en' => 'English',
  'ja' => '日本語',
  'ko' => '한국어',
  _ => code,
};
