import 'package:collection/collection.dart';
import 'package:xml/xml.dart';

import '../models.dart';

class OpmlParseError implements Exception {
  OpmlParseError(this.message);
  final String message;
  @override
  String toString() => message;
}

String _attr(XmlElement node, String name) {
  for (final attribute in node.attributes) {
    if (attribute.name.local == name) return attribute.value;
  }
  return '';
}

OpmlDocument parseOpml(String raw) {
  XmlDocument document;
  try {
    document = XmlDocument.parse(raw.replaceFirst('\uFEFF', ''));
  } catch (error) {
    throw OpmlParseError('OPML 解析失败：$error');
  }
  final opml =
      document.findAllElements('opml').firstOrNull ?? document.rootElement;
  final body = opml.childElements
      .where((element) => element.name.local == 'body')
      .firstOrNull;
  if (body == null) throw OpmlParseError('OPML 文件缺少 body 节点');

  final feeds = <OpmlFeed>[];
  final folders = <String>{};

  void walk(XmlElement node, List<String> trail) {
    for (final child in node.childElements.where(
      (element) => element.name.local == 'outline',
    )) {
      final xmlUrl = _attr(child, 'xmlUrl');
      final title =
          (_attr(child, 'title').isNotEmpty
                  ? _attr(child, 'title')
                  : _attr(child, 'text'))
              .trim();
      if (xmlUrl.isNotEmpty) {
        final folder = trail.join(' / ');
        if (folder.isNotEmpty) folders.add(folder);
        feeds.add(
          OpmlFeed(
            title: title.isEmpty ? xmlUrl : title,
            xmlUrl: xmlUrl,
            htmlUrl: _attr(child, 'htmlUrl').isEmpty
                ? null
                : _attr(child, 'htmlUrl'),
            folder: folder.isEmpty ? null : folder,
          ),
        );
        continue;
      }
      walk(child, title.isEmpty ? trail : [...trail, title]);
    }
  }

  walk(body, []);
  if (feeds.isEmpty) throw OpmlParseError('OPML 文件里没有找到任何订阅');
  final head = opml.childElements
      .where((element) => element.name.local == 'head')
      .firstOrNull;
  final title = head == null
      ? ''
      : (_attr(head, 'title').isNotEmpty
                ? _attr(head, 'title')
                : _attr(head, 'text'))
            .trim();
  return OpmlDocument(
    title: title.isEmpty ? 'FlowRead 订阅' : title,
    feeds: feeds,
    folders: folders.toList(),
  );
}

String _escapeXml(String value) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

String generateOpml(List<Feed> feeds, List<Folder> folders) {
  final folderNames = <String, String>{
    for (final folder in folders) folder.id: folder.name,
  };
  final groups = <String, List<Feed>>{};
  for (final feed in feeds) {
    final name = feed.folderId == null
        ? ''
        : (folderNames[feed.folderId] ?? '');
    groups.putIfAbsent(name, () => []).add(feed);
  }
  final keys = groups.keys.toList()..sort();
  final body = keys
      .map((folder) {
        final items = groups[folder]!
            .map(
              (feed) =>
                  '      <outline type="rss" text="${_escapeXml(feed.title)}" '
                  'title="${_escapeXml(feed.title)}" xmlUrl="${_escapeXml(feed.url)}"'
                  '${feed.siteUrl == null ? '' : ' htmlUrl="${_escapeXml(feed.siteUrl!)}"'} />',
            )
            .join('\n');
        if (folder.isEmpty) return items;
        return '    <outline text="${_escapeXml(folder)}" title="${_escapeXml(folder)}">\n$items\n    </outline>';
      })
      .join('\n');

  return '''<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>FlowRead subscriptions</title>
    <dateCreated>${DateTime.now().toUtc().toIso8601String()}</dateCreated>
  </head>
  <body>
$body
  </body>
</opml>
''';
}
