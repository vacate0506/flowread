import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flowread/core/article_content.dart';
import 'package:flowread/l10n/app_localizations.dart';
import 'package:flowread/core/feed_parser.dart';
import 'package:flowread/core/opml.dart';
import 'package:flowread/models.dart';

void main() {
  test('RSS parser keeps article metadata', () {
    const source = '''
      <rss version="2.0"><channel>
        <title>Example</title>
        <link>https://example.com</link>
        <item>
          <title>Hello FlowRead</title>
          <link>/posts/hello</link>
          <description><![CDATA[<p>A short <b>summary</b>.</p>]]></description>
          <pubDate>Tue, 18 Nov 2025 08:00:00 GMT</pubDate>
          <category>flutter</category>
          <enclosure url="https://example.com/audio.mp3" type="audio/mpeg" />
        </item>
      </channel></rss>
    ''';
    final feed = parseFeedDocument(source, 'https://example.com/feed.xml');
    expect(feed.title, 'Example');
    expect(feed.items, hasLength(1));
    expect(feed.items.first.title, 'Hello FlowRead');
    expect(feed.items.first.link, 'https://example.com/posts/hello');
    expect(feed.items.first.summary, contains('summary'));
    expect(feed.items.first.categories, contains('flutter'));
    expect(feed.items.first.audioUrl, 'https://example.com/audio.mp3');
  });

  test('discovers an alternate feed from a homepage', () {
    const html = '''
      <html><head>
        <link rel="stylesheet" href="/site.css">
        <link rel="alternate" type="application/rss+xml" href="/feed.xml">
      </head><body></body></html>
    ''';
    expect(
      discoverFeedUrl(html, 'https://example.com/'),
      'https://example.com/feed.xml',
    );
  });

  test('OPML parser flattens folders', () {
    const source = '''
      <opml version="2.0"><head><title>Subscriptions</title></head><body>
        <outline text="Tech">
          <outline type="rss" text="Example" xmlUrl="https://example.com/feed.xml" htmlUrl="https://example.com" />
        </outline>
      </body></opml>
    ''';
    final document = parseOpml(source);
    expect(document.feeds, hasLength(1));
    expect(document.feeds.first.title, 'Example');
    expect(document.feeds.first.folder, 'Tech');
  });

  test('readable content ignores site chrome and UI labels', () {
    const html = '''
      <nav>Skip to main content</nav>
      <article class="article-body">
        <h1>Real heading</h1>
        <p>Actual body paragraph.</p>
        <p>Subscribe</p>
      </article>
      <div class="comments"><p>Comments</p><p>Loading comments</p></div>
      <footer>Navigation Drawer</footer>
    ''';
    final blocks = parseArticleBlocks(html);
    expect(blocks.map((block) => block.text), [
      'Real heading',
      'Actual body paragraph.',
    ]);

    final extraction = extractReadableArticle(html, 'https://example.com/post');
    expect(extraction.html, contains('Actual body paragraph.'));
    expect(extraction.html, isNot(contains('Skip to main content')));
    expect(extraction.html, isNot(contains('Loading comments')));
  });

  test('drops a comments-only link block', () {
    expect(
      parseArticleBlocks(
        '<a href="https://news.ycombinator.com/item?id=1">Comments</a>',
      ),
      isEmpty,
    );
  });

  test('keeps paragraphs inside newsletter table layouts', () {
    const html = '''
      <table><tr>
        <td><p>#812 — November 24, 2026</p></td>
        <td><p>Read on the Web</p></td>
      </tr></table>
      <table><tr><td>
        <p>JavaScript Weekly</p>
        <p>Bundler-free imports.</p>
      </td></tr></table>
    ''';
    final blocks = parseArticleBlocks(html);
    expect(blocks.map((block) => block.text), [
      '#812 — November 24, 2026',
      'Read on the Web',
      'JavaScript Weekly',
      'Bundler-free imports.',
    ]);
  });

  test('keeps line breaks and splits on double breaks', () {
    final blocks = parseArticleBlocks(
      '<p>First line<br>Second line<br><br>New paragraph</p>',
    );
    expect(blocks.map((block) => block.text), [
      'First line\nSecond line',
      'New paragraph',
    ]);
  });

  test('translation blocks are single-line and skip images', () {
    final blocks = translationBlocksFromHtml(
      '<p>First<br>still same block</p>'
      '<p><img src="https://example.com/a.png">Caption</p>',
    );
    expect(blocks, ['First still same block', 'Caption']);
  });

  test('keeps list items and images separate', () {
    final blocks = parseArticleBlocks('''
      <p>Intro</p>
      <ul><li>One</li><li>Two</li></ul>
      <p><img src="https://example.com/cover.png">After image</p>
    ''');
    expect(blocks.map((block) => block.kind), [
      BlockKind.paragraph,
      BlockKind.listItem,
      BlockKind.listItem,
      BlockKind.image,
      BlockKind.paragraph,
    ]);
    expect(blocks.map((block) => block.text), [
      'Intro',
      'One',
      'Two',
      '',
      'After image',
    ]);
  });

  test('article JSON survives a round trip', () {
    final article = Article(
      id: uid('article'),
      feedId: 'feed-1',
      guid: 'guid-1',
      title: 'Title',
      link: 'https://example.com/post',
      summary: 'Short summary',
      contentHtml: '<p>Body</p>',
      publishedAt: DateTime(2025, 11, 18).millisecondsSinceEpoch,
      savedAt: 1,
      fetchedAt: 1,
      read: true,
      starred: true,
      aiSummary: AiSummary(
        text: 'Summary',
        mode: SummaryMode.tldr,
        language: 'zh',
        model: 'test',
        createdAt: 1,
      ),
    );
    final restored = Article.fromJson(article.toJson());
    expect(restored.title, 'Title');
    expect(restored.read, isTrue);
    expect(restored.starred, isTrue);
    expect(restored.aiSummary?.text, 'Summary');
  });

  test('English localization translates settings and dynamic dates', () {
    final en = AppLocalizations(const Locale('en'));
    expect(en.translate('设置'), 'Settings');
    expect(en.translate('3 分钟前'), '3 min ago');
    expect(en.translate('打开文章时自动标记已读'), 'Mark as read when opened');
    expect(en.translate('10 个订阅源 · 866 篇文章'), '10 feeds · 866 articles');
    expect(en.translate('中文'), '中文');
    final zh = AppLocalizations(const Locale('zh'));
    expect(zh.translate('设置'), '设置');
  });
}
