import 'dart:convert';

import 'package:collection/collection.dart';
import 'package:html/parser.dart' as html_parser;
import 'package:intl/intl.dart';
import 'package:xml/xml.dart';

import '../models.dart';

class FeedParseError implements Exception {
  FeedParseError(this.message);
  final String message;
  @override
  String toString() => message;
}

String stripHtml(String? input) {
  if (input == null || input.isEmpty) return '';
  try {
    final fragment = html_parser.parseFragment(input);
    fragment
        .querySelectorAll('script,style,noscript,template')
        .forEach((node) => node.remove());
    final text = fragment.text ?? '';
    return text
        .replaceAll(RegExp(r'[ \t\u00a0]+'), ' ')
        .replaceAll(RegExp(r'\n{3,}'), '\n\n')
        .trim();
  } catch (_) {
    return input.replaceAll(RegExp(r'<[^>]+>'), ' ').trim();
  }
}

String truncate(String text, int max) {
  if (text.length <= max) return text;
  return '${text.substring(0, max).trimRight()}…';
}

String absolutizeUrl(String url, String? base) {
  if (url.isEmpty) return url;
  if (RegExp(
    r'^(https?:|mailto:|data:|blob:)',
    caseSensitive: false,
  ).hasMatch(url)) {
    return url;
  }
  if (base == null || base.isEmpty) return url;
  try {
    return Uri.parse(base).resolve(url).toString();
  } catch (_) {
    return url;
  }
}

String firstImageFromHtml(String? html, String? base) {
  if (html == null) return '';
  final match = RegExp(r'<img\b[^>]*>', caseSensitive: false).allMatches(html);
  for (final tag in match) {
    final raw = tag.group(0)!;
    final src =
        RegExp(
          r'''\ssrc\s*=\s*["']([^"']+)''',
          caseSensitive: false,
        ).firstMatch(raw)?.group(1) ??
        RegExp(
          r'''\sdata-src\s*=\s*["']([^"']+)''',
          caseSensitive: false,
        ).firstMatch(raw)?.group(1);
    if (src != null &&
        !src.startsWith('data:') &&
        !RegExp(r'\.svg($|\?)', caseSensitive: false).hasMatch(src)) {
      return absolutizeUrl(src, base);
    }
  }
  return '';
}

String absolutizeHtml(String html, String base) {
  if (html.isEmpty || base.isEmpty) return html;
  return html.replaceAllMapped(
    RegExp(
      r'''(<(?:a|img|video|audio|source|iframe)\b[^>]*?\s(?:href|src|poster)\s*=\s*)(["'])([^"']+)\2''',
      caseSensitive: false,
    ),
    (match) {
      final url = match.group(3)!;
      if (RegExp(
        r'^(https?:|mailto:|data:|javascript:|#)',
        caseSensitive: false,
      ).hasMatch(url)) {
        return match.group(0)!;
      }
      return '${match.group(1)}${match.group(2)}${absolutizeUrl(url, base)}${match.group(2)}';
    },
  );
}

DateTime? parseFeedDate(String? raw) {
  if (raw == null || raw.trim().isEmpty) return null;
  final value = raw.trim();
  final direct = DateTime.tryParse(value);
  if (direct != null) return direct;
  final normalized = value.replaceFirst(' ', 'T');
  final second = DateTime.tryParse(normalized);
  if (second != null) return second;
  for (final pattern in [
    'EEE, dd MMM yyyy HH:mm:ss Z',
    'EEE, dd MMM yyyy HH:mm Z',
    'dd MMM yyyy HH:mm:ss Z',
  ]) {
    try {
      return DateFormat(pattern, 'en_US').parseUtc(value).toLocal();
    } catch (_) {}
  }
  return null;
}

XmlElement? _first(XmlElement node, Set<String> names) {
  for (final child in node.childElements) {
    if (names.contains(child.name.local.toLowerCase())) return child;
  }
  return null;
}

String _text(XmlElement? node) {
  if (node == null) return '';
  return node.descendants
      .where((child) => child is XmlText || child is XmlCDATA)
      .map((child) => child.value)
      .join();
}

String _attr(XmlElement? node, String name) {
  if (node == null) return '';
  for (final attribute in node.attributes) {
    if (attribute.name.local.toLowerCase() == name.toLowerCase()) {
      return attribute.value;
    }
  }
  return '';
}

String _cleanTitle(XmlElement? node) =>
    stripHtml(_text(node)).replaceAll(RegExp(r'\s+'), ' ').trim();

String _resolveLink(XmlElement? node, String baseUrl) {
  if (node == null) return '';
  final ownHref = _attr(node, 'href');
  if (ownHref.isNotEmpty) return absolutizeUrl(ownHref, baseUrl);
  final direct = _text(node).trim();
  if (direct.isNotEmpty &&
      !node.childElements.any((e) => e.name.local == 'link')) {
    return absolutizeUrl(direct, baseUrl);
  }
  String fallback = '';
  for (final child in node.childElements.where(
    (e) => e.name.local.toLowerCase() == 'link',
  )) {
    final href = _attr(child, 'href').isNotEmpty
        ? _attr(child, 'href')
        : _text(child).trim();
    if (href.isEmpty) continue;
    final rel = _attr(child, 'rel');
    if (rel.isEmpty || rel == 'alternate' || rel == 'self') {
      return absolutizeUrl(href, baseUrl);
    }
    if (fallback.isEmpty) fallback = href;
  }
  if (direct.isNotEmpty) return absolutizeUrl(direct, baseUrl);
  return fallback.isEmpty ? '' : absolutizeUrl(fallback, baseUrl);
}

List<XmlElement> _namedChildren(XmlElement node, String local) => node
    .childElements
    .where((element) => element.name.local.toLowerCase() == local.toLowerCase())
    .toList();

String? discoverFeedUrl(String html, String baseUrl) {
  try {
    final document = html_parser.parse(html);
    final candidates = <String>[];
    for (final link in document.querySelectorAll('link[href]')) {
      final rel = (link.attributes['rel'] ?? '').toLowerCase();
      final type = (link.attributes['type'] ?? '').toLowerCase();
      final href = link.attributes['href']?.trim();
      if (href == null || href.isEmpty) continue;
      if (!rel.split(RegExp(r'\s+')).contains('alternate')) continue;
      if (type.contains('rss') ||
          type.contains('atom') ||
          type.contains('feed+json') ||
          type.contains('application/xml')) {
        candidates.add(absolutizeUrl(href, baseUrl));
      }
    }
    if (candidates.isEmpty) {
      for (final link in document.querySelectorAll('link[href]')) {
        final rel = (link.attributes['rel'] ?? '').toLowerCase();
        final type = (link.attributes['type'] ?? '').toLowerCase();
        if (rel.contains('alternate') &&
            (type.contains('xml') || type.contains('json'))) {
          candidates.add(
            absolutizeUrl(link.attributes['href']!.trim(), baseUrl),
          );
        }
      }
    }
    return candidates.firstOrNull;
  } catch (_) {
    return null;
  }
}

ParsedFeed parseFeedDocument(String raw, String feedUrl) {
  final content = raw.replaceFirst('\uFEFF', '').trim();
  if (content.isEmpty) throw FeedParseError('订阅源返回了空内容');
  if (content.startsWith('{')) return _parseJsonFeed(content, feedUrl);

  XmlDocument document;
  try {
    document = XmlDocument.parse(content);
  } catch (error) {
    throw FeedParseError('XML 解析失败：$error');
  }

  final root = document.rootElement;
  final rootName = root.name.local.toLowerCase();
  late XmlElement channel;
  late List<XmlElement> entries;
  late FeedFormat format;

  if (rootName == 'rss') {
    channel = _first(root, {'channel'}) ?? root;
    entries = _namedChildren(channel, 'item');
    format = FeedFormat.rss;
  } else if (rootName == 'feed') {
    channel = root;
    entries = _namedChildren(root, 'entry');
    format = FeedFormat.atom;
  } else if (rootName == 'rdf') {
    channel = _namedChildren(root, 'channel').firstOrNull ?? root;
    entries = [
      ..._namedChildren(root, 'item'),
      ..._namedChildren(channel, 'item'),
    ];
    format = FeedFormat.rss;
  } else {
    throw FeedParseError('无法识别的订阅格式（支持 RSS 2.0 / RSS 1.0 / Atom / JSON Feed）');
  }

  final siteUrl = _resolveLink(_first(channel, {'link'}), feedUrl);
  final iconNode = _first(channel, {'image', 'icon', 'logo'});
  final iconUrl = iconNode == null
      ? ''
      : _attr(_first(iconNode, {'url'}), 'href').isNotEmpty
      ? _attr(_first(iconNode, {'url'}), 'href')
      : _text(_first(iconNode, {'url'})).trim().isNotEmpty
      ? _text(_first(iconNode, {'url'})).trim()
      : _attr(iconNode, 'href').isNotEmpty
      ? _attr(iconNode, 'href')
      : _text(iconNode).trim();
  final feedImage = iconUrl.isNotEmpty ? absolutizeUrl(iconUrl, feedUrl) : '';

  final items = entries
      .map((entry) => _buildItem(entry, feedUrl, feedImage))
      .where((item) {
        return item.link.isNotEmpty || item.title.isNotEmpty;
      })
      .take(300)
      .toList();

  final title = _cleanTitle(_first(channel, {'title'}));
  final description = stripHtml(
    _text(_first(channel, {'description', 'subtitle', 'tagline'})),
  );

  return ParsedFeed(
    url: feedUrl,
    title: truncate(
      title.isNotEmpty ? title : (Uri.tryParse(feedUrl)?.host ?? feedUrl),
      120,
    ),
    siteUrl: siteUrl.isEmpty ? Uri.tryParse(feedUrl)?.origin : siteUrl,
    description: description.isEmpty ? null : truncate(description, 300),
    iconUrl: feedImage.isEmpty ? null : feedImage,
    language: _text(_first(channel, {'language'})).trim().isEmpty
        ? null
        : _text(_first(channel, {'language'})).trim(),
    format: format,
    items: items,
  );
}

ParsedItem _buildItem(XmlElement item, String baseUrl, String feedImage) {
  final contentNode = _first(item, {
    'encoded',
    'content',
    'description',
    'summary',
  });
  final descriptionNode = _first(item, {'summary', 'description'});
  final contentRaw = _text(contentNode).trim();
  final contentHtml = absolutizeHtml(contentRaw, baseUrl);
  final plain = stripHtml(contentHtml);
  final link = _resolveLink(_first(item, {'link'}), baseUrl).isNotEmpty
      ? _resolveLink(_first(item, {'link'}), baseUrl)
      : _text(_first(item, {'guid', 'id'})).trim();
  final resolvedLink = link.isNotEmpty ? absolutizeUrl(link, baseUrl) : baseUrl;

  final title = _cleanTitle(_first(item, {'title'}));
  final guid = _text(_first(item, {'guid', 'id'})).trim();
  final author = _cleanTitle(_first(item, {'creator', 'author', 'name'}));
  final published = parseFeedDate(
    _text(_first(item, {'pubdate', 'published', 'updated', 'date'})),
  )?.millisecondsSinceEpoch;

  var imageUrl = '';
  for (final node in [
    ..._namedChildren(item, 'content'),
    ..._namedChildren(item, 'thumbnail'),
    ..._namedChildren(item, 'image'),
  ]) {
    final candidate = _attr(node, 'url').isNotEmpty
        ? _attr(node, 'url')
        : _attr(node, 'href');
    if (candidate.isNotEmpty) {
      imageUrl = absolutizeUrl(candidate, baseUrl);
      break;
    }
  }
  if (imageUrl.isEmpty) {
    for (final enclosure in _namedChildren(item, 'enclosure')) {
      final type = _attr(enclosure, 'type');
      final url = _attr(enclosure, 'url');
      if (url.isNotEmpty && type.startsWith('image/')) {
        imageUrl = absolutizeUrl(url, baseUrl);
        break;
      }
    }
  }
  if (imageUrl.isEmpty) imageUrl = firstImageFromHtml(contentHtml, baseUrl);
  if (imageUrl.isEmpty && feedImage.isNotEmpty) imageUrl = feedImage;

  final categories = <String>[];
  for (final node in [
    ..._namedChildren(item, 'category'),
    ..._namedChildren(item, 'subject'),
  ]) {
    final label = _attr(node, 'term').isNotEmpty
        ? _attr(node, 'term')
        : _attr(node, 'label').isNotEmpty
        ? _attr(node, 'label')
        : _cleanTitle(node);
    if (label.isNotEmpty && !categories.contains(label)) {
      categories.add(truncate(label, 40));
    }
  }

  final enclosures = <FeedEnclosure>[];
  for (final node in [
    ..._namedChildren(item, 'enclosure'),
    ..._namedChildren(item, 'content'),
  ]) {
    final url = _attr(node, 'url');
    if (url.isEmpty) continue;
    final type = _attr(node, 'type');
    final length = int.tryParse(_attr(node, 'length'));
    enclosures.add(
      FeedEnclosure(
        url: absolutizeUrl(url, baseUrl),
        type: type.isEmpty ? null : type,
        length: length,
      ),
    );
  }
  final audio = enclosures
      .where((enclosure) => enclosure.type?.startsWith('audio/') ?? false)
      .firstOrNull;

  final summarySource = stripHtml(_text(descriptionNode)).isNotEmpty
      ? stripHtml(_text(descriptionNode))
      : plain;

  return ParsedItem(
    guid: guid.isNotEmpty ? guid : resolvedLink,
    title: title.isNotEmpty
        ? title
        : (truncate(plain, 80).isNotEmpty ? truncate(plain, 80) : '无标题'),
    link: resolvedLink,
    summary: truncate(
      summarySource.replaceAll(RegExp(r'\s+'), ' ').trim(),
      400,
    ),
    contentHtml: contentHtml,
    author: author.isEmpty ? null : author,
    publishedAt: published,
    imageUrl: imageUrl.isEmpty ? null : imageUrl,
    categories: categories,
    enclosures: enclosures,
    audioUrl: audio?.url,
  );
}

ParsedFeed _parseJsonFeed(String raw, String feedUrl) {
  final dynamic decoded;
  try {
    decoded = jsonDecode(raw);
  } catch (_) {
    throw FeedParseError('不是有效的 JSON Feed');
  }
  if (decoded is! Map || decoded['items'] is! List) {
    throw FeedParseError('JSON Feed 缺少 items 字段');
  }
  final data = Map<String, dynamic>.from(decoded);
  final siteUrl = data['home_page_url'] as String?;
  final icon = (data['icon'] as String?)?.isNotEmpty == true
      ? data['icon'] as String
      : (data['favicon'] as String?)?.isNotEmpty == true
      ? data['favicon'] as String
      : null;

  final items = <ParsedItem>[];
  for (final entry in (data['items'] as List)) {
    if (entry is! Map) continue;
    final item = Map<String, dynamic>.from(entry);
    final contentHtml = (item['content_html'] as String?)?.isNotEmpty == true
        ? item['content_html'] as String
        : (item['content_text'] as String?) != null
        ? '<p>${item['content_text']}</p>'
        : '';
    final plain = stripHtml(contentHtml);
    final title = (item['title'] as String?)?.trim().isNotEmpty == true
        ? (item['title'] as String)
        : (truncate(plain, 80).isNotEmpty ? truncate(plain, 80) : '无标题');
    final link = (item['url'] as String?) ?? feedUrl;
    final summary = (item['summary'] as String?)?.isNotEmpty == true
        ? item['summary'] as String
        : (item['content_text'] as String?) ?? plain;

    String? author;
    final authorNode = item['authors'] ?? item['author'];
    if (authorNode is List &&
        authorNode.isNotEmpty &&
        authorNode.first is Map) {
      author = (authorNode.first as Map)['name'] as String?;
    } else if (authorNode is Map) {
      author = authorNode['name'] as String?;
    }

    final attachments = <FeedEnclosure>[];
    if (item['attachments'] is List) {
      for (final attachment in item['attachments'] as List) {
        if (attachment is! Map) continue;
        final url = attachment['url'] as String?;
        if (url == null || url.isEmpty) continue;
        attachments.add(
          FeedEnclosure(
            url: url,
            type: attachment['mime_type'] as String?,
            length: (attachment['size_in_bytes'] as num?)?.toInt(),
          ),
        );
      }
    }

    final tags = item['tags'] is List
        ? (item['tags'] as List).whereType<String>().take(8).toList()
        : <String>[];

    items.add(
      ParsedItem(
        guid:
            (item['id'] as String?) ??
            (item['url'] as String?) ??
            '$title-${item['date_published']}',
        title: stripHtml(title).replaceAll(RegExp(r'\s+'), ' ').trim(),
        link: link,
        summary: truncate(summary.replaceAll(RegExp(r'\s+'), ' ').trim(), 400),
        contentHtml: contentHtml,
        author: author,
        publishedAt: parseFeedDate(
          item['date_published'] as String? ?? item['date_modified'] as String?,
        )?.millisecondsSinceEpoch,
        imageUrl:
            (item['image'] as String?) ??
            (item['banner_image'] as String?) ??
            firstImageFromHtml(contentHtml, link),
        categories: tags,
        enclosures: attachments,
        audioUrl: attachments
            .where((a) => a.type?.startsWith('audio/') ?? false)
            .firstOrNull
            ?.url,
      ),
    );
  }

  return ParsedFeed(
    url: feedUrl,
    title: truncate(
      (data['title'] as String?) ?? (Uri.tryParse(feedUrl)?.host ?? feedUrl),
      120,
    ),
    siteUrl: siteUrl,
    description: data['description'] as String?,
    iconUrl:
        icon ??
        (siteUrl != null
            ? '${siteUrl.replaceFirst(RegExp(r'/$'), '')}/favicon.ico'
            : null),
    language: data['language'] as String?,
    format: FeedFormat.json,
    items: items.take(300).toList(),
  );
}
