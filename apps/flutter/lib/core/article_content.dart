import 'package:html/dom.dart';
import 'package:html/parser.dart' as html_parser;

import 'feed_parser.dart';

const _chromeTags = {
  'script',
  'style',
  'noscript',
  'template',
  'iframe',
  'svg',
  'nav',
  'header',
  'footer',
  'aside',
  'form',
  'button',
  'dialog',
  'menu',
};

const _chromeRoles = {
  'navigation',
  'banner',
  'contentinfo',
  'complementary',
  'dialog',
  'menu',
  'menubar',
  'search',
  'tablist',
};

final _chromeToken = RegExp(
  r'^(nav|navbar|navigation|menu|sidebar|drawer|comments?|cookie|consent|subscribe|newsletter|share|social|login|signup|sign-up|banner|skip|breadcrumb|toolbar|modal|popup|advert|ads?|related|recommend|read-more)([-_]|$)',
  caseSensitive: false,
);

const _chromeLabels = {
  'skip to main content',
  'skip to content',
  'skip navigation',
  'the homepage',
  'homepage',
  'navigation drawer',
  'navigation menu',
  'main menu',
  'login / sign up',
  'login/sign up',
  'log in',
  'sign up',
  'subscribe',
  'subscribe now',
  'comments drawer',
  'comments',
  'loading comments',
  'getting the conversation ready',
  'share',
  'share this article',
  'advertisement',
  'advertisements',
  'menu',
  'search',
  'close',
  '跳到主要内容',
  '跳至主要内容',
  '首页',
  '导航抽屉',
  '登录 / 注册',
  '登录/注册',
  '登录',
  '注册',
  '订阅',
  '评论抽屉',
  '评论',
  '正在加载评论',
  '正在准备对话',
  '分享',
  '菜单',
  '搜索',
  '关闭',
};

bool _isChromeElement(Element element) {
  final tag = element.localName ?? '';
  if (tag == 'body' || tag == 'html' || tag == 'article' || tag == 'main') {
    return false;
  }
  if (_chromeTags.contains(tag)) return true;
  final role = (element.attributes['role'] ?? '').toLowerCase().trim();
  if (_chromeRoles.contains(role)) return true;
  final marker =
      '${element.attributes['id'] ?? ''} '
      '${element.attributes['class'] ?? ''}';
  return marker
      .toLowerCase()
      .split(RegExp(r'\s+'))
      .where((token) => token.isNotEmpty)
      .any(_chromeToken.hasMatch);
}

bool isArticleChromeText(String value) => _isChromeText(value);

bool _isChromeText(String value) {
  final normalized = value
      .toLowerCase()
      .replaceAll(RegExp(r'\s+'), ' ')
      .replaceAll(RegExp(r'[.!…。！]+$'), '')
      .trim();
  return _chromeLabels.contains(normalized);
}

enum BlockKind { paragraph, heading, quote, listItem, code, image }

class ArticleBlock {
  ArticleBlock(this.kind, {this.text = '', this.imageUrl = '', this.level = 0});

  final BlockKind kind;
  final String text;
  final String imageUrl;
  final int level;
}

class ArticleExtraction {
  ArticleExtraction({
    required this.url,
    required this.html,
    this.title,
    this.byline,
    this.siteName,
    this.excerpt,
    this.imageUrl,
  });

  final String url;
  final String html;
  final String? title;
  final String? byline;
  final String? siteName;
  final String? excerpt;
  final String? imageUrl;
}

List<ArticleBlock> parseArticleBlocks(String html) {
  if (html.trim().isEmpty) return const [];
  final document = html_parser.parseFragment(html);
  final blocks = <ArticleBlock>[];
  final buffer = StringBuffer();

  void addText(BlockKind kind, String value, {int level = 0}) {
    final lines = value
        .replaceAll('\r\n', '\n')
        .replaceAll('\r', '\n')
        .replaceAll('\u00a0', ' ')
        .split('\n')
        .map((line) => line.replaceAll(RegExp(r'[ \t]+'), ' ').trim())
        .toList();
    final normalized = lines
        .join('\n')
        .replaceAll(RegExp(r'\n{3,}'), '\n\n')
        .trim();
    if (normalized.isEmpty) return;

    // A run of two or more <br> tags is a paragraph break in newsletter feeds.
    for (final part in normalized.split(RegExp(r'\n{2,}'))) {
      final text = part.trim();
      if (text.isEmpty || _isChromeText(text)) continue;
      blocks.add(ArticleBlock(kind, text: text, level: level));
    }
  }

  void flush(BlockKind kind, int level) {
    if (buffer.isEmpty) return;
    addText(kind, buffer.toString(), level: level);
    buffer.clear();
  }

  void addImage(Element image, BlockKind kind, int level) {
    final src = image.attributes['src'] ?? image.attributes['data-src'] ?? '';
    if (src.isEmpty || src.startsWith('data:')) return;
    flush(kind, level);
    blocks.add(ArticleBlock(BlockKind.image, imageUrl: src));
  }

  void addCode(Element element) {
    flush(BlockKind.code, 0);
    final text = element.text
        .replaceAll('\r\n', '\n')
        .replaceAll('\r', '\n')
        .trim();
    if (text.isNotEmpty && !_isChromeText(text)) {
      blocks.add(ArticleBlock(BlockKind.code, text: text));
    }
  }

  const blockTags = {
    'address',
    'article',
    'aside',
    'blockquote',
    'center',
    'dd',
    'details',
    'dialog',
    'dir',
    'div',
    'dl',
    'dt',
    'fieldset',
    'figcaption',
    'figure',
    'footer',
    'form',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'header',
    'hgroup',
    'hr',
    'li',
    'main',
    'menu',
    'nav',
    'ol',
    'p',
    'pre',
    'section',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'ul',
  };

  void walk(Node node, BlockKind kind, int level) {
    if (node is Text) {
      final value = node.text.replaceAll('\u00a0', ' ');
      if (value.trim().isEmpty) {
        if (buffer.isNotEmpty && !buffer.toString().endsWith(' ')) {
          buffer.write(' ');
        }
        return;
      }
      // Whitespace that only formats the HTML source is not meaningful.
      buffer.write(value.replaceAll(RegExp(r'\s+'), ' '));
      return;
    }
    if (node is! Element) return;
    if (_isChromeElement(node)) return;

    final tag = node.localName ?? '';
    if (const {
      'script',
      'style',
      'noscript',
      'template',
      'iframe',
      'form',
      'button',
    }.contains(tag)) {
      return;
    }
    if (tag == 'br') {
      buffer.write('\n');
      return;
    }
    if (tag == 'img') {
      addImage(node, kind, level);
      return;
    }
    if (tag == 'hr') {
      flush(kind, level);
      return;
    }

    final headingLevel = RegExp(r'^h([1-6])$').firstMatch(tag);
    if (headingLevel != null) {
      flush(kind, level);
      final heading = BlockKind.heading;
      for (final child in node.nodes) {
        walk(child, heading, int.parse(headingLevel.group(1)!));
      }
      flush(heading, int.parse(headingLevel.group(1)!));
      return;
    }

    if (tag == 'pre') {
      addCode(node);
      return;
    }

    if (tag == 'li') {
      flush(kind, level);
      for (final child in node.nodes) {
        walk(child, BlockKind.listItem, level);
      }
      flush(BlockKind.listItem, level);
      return;
    }

    if (tag == 'blockquote') {
      flush(kind, level);
      for (final child in node.nodes) {
        walk(child, BlockKind.quote, level);
      }
      flush(BlockKind.quote, level);
      return;
    }

    if (blockTags.contains(tag)) {
      // Table cells, divs and paragraphs are layout boundaries. Inheriting the
      // surrounding kind keeps <li><p>…</p></li> a list item.
      flush(kind, level);
      for (final child in node.nodes) {
        walk(child, kind, level);
      }
      flush(kind, level);
      return;
    }

    for (final child in node.nodes) {
      walk(child, kind, level);
    }
  }

  for (final child in document.nodes) {
    walk(child, BlockKind.paragraph, 0);
  }
  flush(BlockKind.paragraph, 0);
  return blocks;
}

ArticleExtraction extractReadableArticle(String rawHtml, String url) {
  final document = html_parser.parse(rawHtml);
  for (final element in document.querySelectorAll('*').toList()) {
    if (_isChromeElement(element)) {
      element.remove();
    }
  }
  document
      .querySelectorAll('[aria-hidden="true"]')
      .forEach((node) => node.remove());

  Element? best;
  var bestScore = 0;
  for (final candidate in document.querySelectorAll(
    'article,main,[role="main"],section,div',
  )) {
    final paragraphs = candidate.querySelectorAll('p');
    var score = 0;
    for (final paragraph in paragraphs) {
      score += paragraph.text.trim().length;
    }
    if (paragraphs.isNotEmpty) score += paragraphs.length * 40;
    if (candidate.localName == 'article') score += 100;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  final container = best ?? document.body;
  if (container == null) {
    throw Exception('无法读取这篇文章');
  }

  for (final element in container.querySelectorAll('a,img')) {
    final attribute = element.localName == 'img' ? 'src' : 'href';
    final value = element.attributes[attribute];
    if (value != null && value.isNotEmpty) {
      element.attributes[attribute] = absolutizeUrl(value, url);
    }
    for (final attr in element.attributes.keys.toList()) {
      if (attr.toString().toLowerCase().startsWith('on')) {
        element.attributes.remove(attr);
      }
    }
  }
  for (final element in container.querySelectorAll('a')) {
    final href = element.attributes['href'] ?? '';
    if (href.toLowerCase().startsWith('javascript:')) {
      element.attributes.remove('href');
    }
  }

  final html = container.innerHtml;
  final image = firstImageFromHtml(html, url);
  final title =
      document
          .querySelector('meta[property="og:title"]')
          ?.attributes['content'] ??
      document.querySelector('title')?.text.trim();
  final byline = document
      .querySelector('meta[name="author"]')
      ?.attributes['content'];
  final site = document
      .querySelector('meta[property="og:site_name"]')
      ?.attributes['content'];
  final description = document
      .querySelector('meta[name="description"]')
      ?.attributes['content'];

  return ArticleExtraction(
    url: url,
    html: html,
    title: title,
    byline: byline,
    siteName: site,
    excerpt: description,
    imageUrl: image.isEmpty ? null : image,
  );
}

bool isTranslatableBlock(ArticleBlock block) =>
    block.kind != BlockKind.image && block.text.trim().length > 1;

/// Split readable HTML into short blocks for paragraph-by-paragraph translation.
List<String> translationBlocksFromHtml(String html, {int limit = 120}) {
  return parseArticleBlocks(html)
      .where(isTranslatableBlock)
      .map((block) => block.text.trim().replaceAll(RegExp(r'\s*\n\s*'), ' '))
      .take(limit)
      .toList();
}
