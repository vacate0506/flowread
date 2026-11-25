import '../models.dart';

const int summaryMaxChars = 16000;
const int translateMaxChars = 4000;

String resolveLanguageName(String code) {
  switch (code) {
    case 'auto':
      return '与原文相同的语言';
    case 'zh':
    case 'zh-CN':
      return '简体中文';
    case 'zh-TW':
      return '繁體中文';
    case 'en':
      return 'English';
    case 'ja':
      return '日本語';
    case 'ko':
      return '한국어';
    case 'fr':
      return 'Français';
    case 'de':
      return 'Deutsch';
    case 'es':
      return 'Español';
    default:
      return code.isEmpty ? '与原文相同的语言' : code;
  }
}

String _modeInstruction(SummaryMode mode) {
  switch (mode) {
    case SummaryMode.tldr:
      return '只输出 1–3 句话的极简摘要，直接给结论。\n'
          '不要标题，不要列表，不要任何前后缀说明。\n'
          '语言精炼、信息密度高，保留最关键的数字或结论。';
    case SummaryMode.keyPoints:
      return '输出 3–7 条要点，使用 Markdown 无序列表（每条以 "- " 开头）。\n'
          '每条一行，20–40 字，说明事实、数据或结论，不要空泛套话。\n'
          '如果是技术/教程类文章，请包含方法、工具名或代码要点。';
    case SummaryMode.detailed:
      return '输出结构化 Markdown，严格按以下结构：\n'
          '> 一句话总结（blockquote，不超过 60 字）\n\n'
          '## 核心观点\n2–4 条要点列表。\n\n'
          '## 关键细节\n1–2 段连贯的说明，包含文中出现的关键数据、人物、产品、时间。\n\n'
          '## 值得关注\n1–3 条读者应该进一步行动或思考的点；如果原文没有，请写"无"。';
  }
}

List<Map<String, String>> buildSummaryMessages(
  String title,
  String content,
  SummaryMode mode,
  String language, {
  String? url,
}) {
  final text = content.replaceAll(RegExp(r'\s+\n'), '\n').trim();
  final clipped = text.length > summaryMaxChars
      ? '${text.substring(0, summaryMaxChars)}…'
      : text;
  final system =
      '你是一名资深编辑，擅长把长文章压缩成准确、克制的摘要。\n'
      '规则：\n'
      '1. 只使用原文中出现的信息，绝不编造，也不要把你的背景知识当作原文内容。\n'
      '2. 保留原文的关键数据、人名、产品名、版本号和结论。\n'
      '3. 如果原文是评论，请区分"作者观点"与"事实"。\n'
      '4. 使用${resolveLanguageName(language)}输出。\n'
      '5. 直接输出最终结果，不要写"好的"、"以下是摘要"之类的话。';
  final user = [
    '文章标题：${title.isEmpty ? '（无标题）' : title}',
    if (url != null && url.isNotEmpty) '文章链接：$url',
    '',
    '摘要要求：',
    _modeInstruction(mode),
    '',
    '文章正文：',
    '"""',
    clipped,
    '"""',
  ].join('\n');
  return [
    {'role': 'system', 'content': system},
    {'role': 'user', 'content': user},
  ];
}

List<Map<String, String>> buildTranslateMessages(
  List<String> blocks,
  String targetLanguage, {
  String? title,
}) {
  final system =
      '你是一名专业翻译，负责把文本翻译成${resolveLanguageName(targetLanguage)}。\n'
      '规则：\n'
      '1. 忠实、通顺、符合目标语言的表达习惯，不要逐字硬译。\n'
      '2. 保留数字、代码、URL、专有名词和产品名；必要时可在括号内附原文。\n'
      '3. 输入每行格式为 "[序号] 原文"。\n'
      '4. 输出必须与输入行数完全一致，每行格式为 "序号||译文"，不要输出任何其他内容。\n'
      '5. 不要合并或拆分句子，不要添加解释、标题或空行。';
  final lines = <String>[
    if (title != null && title.isNotEmpty) '文章标题（仅供术语参考，不要翻译此行）：$title',
    '',
    for (var i = 0; i < blocks.length; i++) '[$i] ${blocks[i]}',
  ];
  return [
    {'role': 'system', 'content': system},
    {'role': 'user', 'content': lines.join('\n')},
  ];
}

class TranslationLine {
  TranslationLine(this.index, this.text);
  final int index;
  final String text;
}

TranslationLine? parseTranslationLine(String line) {
  final trimmed = line.trim();
  if (trimmed.isEmpty) return null;
  final bracketed = RegExp(r'^\[(-?\d+)\]\s*\|{0,2}\s*([\s\S]*)$')
      .firstMatch(trimmed);
  if (bracketed != null) {
    return TranslationLine(
      int.parse(bracketed.group(1)!),
      bracketed.group(2)!.trim(),
    );
  }
  final piped = RegExp(r'^(-?\d+)\s*(?:\|\||:|\||：)\s*([\s\S]*)$')
      .firstMatch(trimmed);
  if (piped != null) {
    return TranslationLine(int.parse(piped.group(1)!), piped.group(2)!.trim());
  }
  return null;
}
