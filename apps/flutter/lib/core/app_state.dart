import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:collection/collection.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'ai_prompts.dart';
import 'article_content.dart';
import 'feed_errors.dart';
import 'feed_parser.dart';
import 'network.dart';
import 'opml.dart';
import 'repository.dart';
import '../models.dart';

enum LoadState { idle, loading, ready }

enum AiStatus { idle, running, done, error }

class AiState {
  AiState({
    this.articleId,
    this.status = AiStatus.idle,
    this.mode = SummaryMode.keyPoints,
    this.text = '',
    this.error,
    this.model,
  });

  String? articleId;
  AiStatus status;
  SummaryMode mode;
  String text;
  String? error;
  String? model;
}

class TranslateState {
  TranslateState({
    this.articleId,
    this.status = AiStatus.idle,
    this.targetLanguage = 'zh-CN',
    this.doneBlocks = 0,
    this.totalBlocks = 0,
    this.error,
  });

  String? articleId;
  AiStatus status;
  String targetLanguage;
  int doneBlocks;
  int totalBlocks;
  String? error;

  double get progress => totalBlocks == 0 ? 0 : doneBlocks / totalBlocks;
}

class RefreshProgress {
  bool running = false;
  int done = 0;
  int total = 0;
  int failed = 0;
  int newArticles = 0;
  String? current;

  double get progress => total == 0 ? 0 : done / total;
}

class ToastMessage {
  ToastMessage(this.id, this.message, this.kind);
  final String id;
  final String message;
  final String kind;
}

class ImportResult {
  ImportResult({
    required this.feeds,
    required this.articles,
    required this.skipped,
  });
  final int feeds;
  final int articles;
  final List<Map<String, String>> skipped;
}

class AppState extends ChangeNotifier {
  AppState({Repository? repository}) : _repository = repository ?? Repository();

  /// Changing paragraph filtering changes translation block indexes, so old
  /// extracted HTML and indexed translations must be discarded together.
  static const int readableContentVersion = 3;

  final Repository _repository;

  final List<Feed> feeds = [];
  final List<Folder> folders = [];
  final List<Article> articles = [];
  final List<ToastMessage> toasts = [];
  Settings settings = Settings();
  LoadState loadState = LoadState.idle;
  String? error;

  String? selectedFeedId;
  String? selectedFolderId;
  bool starredOnly = false;
  bool showSubscriptions = false;
  Article? selectedArticle;

  String query = '';
  RefreshProgress refresh = RefreshProgress();
  AiState ai = AiState();
  TranslateState translate = TranslateState();
  TranslationMode translationMode = TranslationMode.bilingual;
  bool summariseOpen = false;
  bool translationOpen = false;

  bool sidebarCollapsed = false;
  bool mobileSidebarOpen = false;
  bool showSettings = false;

  int _importInProgress = 0;
  int _translateToken = 0;
  AiStreamResult? _aiStream;
  final Map<String, Timer> _toastTimers = {};

  bool get ready => loadState == LoadState.ready;
  bool get refreshing => refresh.running;
  int get unreadCount => articles.where((article) => !article.read).length;
  int get starredCount => articles.where((article) => article.starred).length;

  List<Feed> get sortedFeeds {
    final list = [...feeds]
      ..sort((a, b) {
        final index = a.sortIndex.compareTo(b.sortIndex);
        return index != 0
            ? index
            : a.title.toLowerCase().compareTo(b.title.toLowerCase());
      });
    return list;
  }

  List<Article> get visibleArticles {
    final text = query.trim().toLowerCase();
    final filtered = articles.where((article) {
      if (starredOnly && !article.starred) return false;
      if (selectedFeedId != null && article.feedId != selectedFeedId) {
        return false;
      }
      if (selectedFolderId != null) {
        final feed = feeds
            .where((feed) => feed.id == article.feedId)
            .firstOrNull;
        if (feed == null || feed.folderId != selectedFolderId) return false;
      }
      if (settings.unreadOnly && article.read) return false;
      if (text.isNotEmpty) {
        final feed = feeds
            .where((feed) => feed.id == article.feedId)
            .firstOrNull;
        final haystack =
            '${article.title} ${article.summary} ${feed?.title ?? ''}'
                .toLowerCase();
        if (!haystack.contains(text)) return false;
      }
      return true;
    }).toList();
    filtered.sort((a, b) => b.time.compareTo(a.time));
    return filtered;
  }

  Feed? feedById(String? id) =>
      id == null ? null : feeds.where((feed) => feed.id == id).firstOrNull;
  Folder? folderById(String? id) => id == null
      ? null
      : folders.where((folder) => folder.id == id).firstOrNull;

  String get viewTitle {
    if (showSubscriptions) return '订阅源';
    if (starredOnly) return '收藏';
    if (selectedFeedId != null) return feedById(selectedFeedId)?.title ?? '时间线';
    if (selectedFolderId != null) {
      return folderById(selectedFolderId)?.name ?? '时间线';
    }
    return '时间线';
  }

  int get viewCount {
    if (starredOnly) return visibleArticles.length;
    return visibleArticles.length;
  }

  Future<void> init() async {
    if (loadState != LoadState.idle) return;
    loadState = LoadState.loading;
    notifyListeners();
    try {
      await _repository.init();
      final snapshot = await _repository.loadAll();
      feeds
        ..clear()
        ..addAll(_dedupe(snapshot.feeds));
      folders
        ..clear()
        ..addAll(_dedupe(snapshot.folders));
      articles
        ..clear()
        ..addAll(_dedupe(snapshot.articles));
      settings = snapshot.settings;
      await _migrateReadableContent();
      _normalizeOrder();
      loadState = LoadState.ready;
      notifyListeners();
      if (!settings.onboardingDone) {
        if (feeds.isEmpty) {
          unawaited(_bootstrapSampleFeeds());
        } else {
          settings.onboardingDone = true;
          unawaited(_repository.putSettings(settings));
        }
      }
      final interval = settings.refreshMinutes * 60 * 1000;
      final last = feeds.fold<int>(
        0,
        (value, feed) => max(value, feed.lastFetchedAt ?? 0),
      );
      if (feeds.isNotEmpty &&
          interval > 0 &&
          DateTime.now().millisecondsSinceEpoch - last > interval) {
        unawaited(refreshAll());
      }
    } catch (exception) {
      loadState = LoadState.ready;
      error = exception.toString();
      notifyListeners();
      toast(error!, 'error');
    }
  }

  Future<void> _bootstrapSampleFeeds() async {
    if (_importInProgress > 0) return;
    try {
      final raw = await rootBundle.loadString('assets/sample-feeds.opml');
      final result = await importOpml(raw, allowUnverified: true);
      if (result.feeds > 0) {
        settings.onboardingDone = true;
        await _repository.putSettings(settings);
        notifyListeners();
        unawaited(refreshAll());
      }
    } catch (exception) {
      toast('载入示例订阅失败：$exception', 'error');
    }
  }

  Future<void> _migrateReadableContent() async {
    if (settings.contentVersion >= readableContentVersion) return;
    final changed = <Article>[];
    for (final article in articles) {
      if (article.extractedHtml == null && article.translations.isEmpty) {
        continue;
      }
      article
        ..extractedHtml = null
        ..extractedAt = null
        ..translations.clear();
      changed.add(article);
    }
    if (changed.isNotEmpty) {
      await _repository.putArticles(changed);
    }
    settings.contentVersion = readableContentVersion;
    await _repository.putSettings(settings);
  }

  List<T> _dedupe<T extends Object>(List<T> items) {
    final map = <String, T>{};
    for (final item in items) {
      if (item is Feed) map[item.id] = item;
      if (item is Folder) map[item.id] = item;
      if (item is Article) map[item.id] = item;
    }
    return map.values.toList();
  }

  void _normalizeOrder() {
    if (feeds.any((feed) => feed.sortIndex == 0)) {
      final sorted = [...feeds]..sort((a, b) => a.title.compareTo(b.title));
      for (var i = 0; i < sorted.length; i++) {
        sorted[i].sortIndex = i + 1;
      }
      unawaited(_repository.putFeeds(feeds));
    }
  }

  Future<void> saveSettings(Settings value) async {
    settings = value;
    notifyListeners();
    await _repository.putSettings(settings);
  }

  Future<void> setThemeMode(AppThemeMode mode) async {
    settings.theme = mode;
    await _repository.putSettings(settings);
    notifyListeners();
  }

  Future<void> setLocale(String locale) async {
    settings.locale = locale == 'en' ? 'en' : 'zh';
    await _repository.putSettings(settings);
    notifyListeners();
  }

  void selectTimeline() {
    selectedFeedId = null;
    selectedFolderId = null;
    starredOnly = false;
    showSubscriptions = false;
    selectedArticle = null;
    mobileSidebarOpen = false;
    notifyListeners();
  }

  void selectStarred() {
    selectedFeedId = null;
    selectedFolderId = null;
    starredOnly = true;
    showSubscriptions = false;
    selectedArticle = null;
    mobileSidebarOpen = false;
    notifyListeners();
  }

  void selectFeed(String feedId) {
    selectedFeedId = feedId;
    selectedFolderId = null;
    starredOnly = false;
    showSubscriptions = false;
    selectedArticle = null;
    mobileSidebarOpen = false;
    notifyListeners();
  }

  void selectFolder(String folderId) {
    selectedFolderId = folderId;
    selectedFeedId = null;
    starredOnly = false;
    showSubscriptions = false;
    selectedArticle = null;
    mobileSidebarOpen = false;
    notifyListeners();
  }

  void openSubscriptions() {
    showSubscriptions = true;
    selectedArticle = null;
    mobileSidebarOpen = false;
    notifyListeners();
  }

  void closeSubscriptions() {
    showSubscriptions = false;
    notifyListeners();
  }

  void selectArticle(Article? article) {
    selectedArticle = article;
    notifyListeners();
    if (article != null && !article.read) {
      unawaited(markRead(article, true));
    }
  }

  /// Moves the reader selection through the currently visible timeline.
  /// Used by the J/K desktop shortcuts.
  void selectRelativeArticle(int delta) {
    final list = visibleArticles;
    if (list.isEmpty) return;
    final current = selectedArticle == null
        ? -1
        : list.indexWhere((article) => article.id == selectedArticle!.id);
    final next = current < 0
        ? (delta >= 0 ? 0 : list.length - 1)
        : min(max(current + delta, 0), list.length - 1);
    selectArticle(list[next]);
  }

  void setQuery(String value) {
    query = value;
    notifyListeners();
  }

  void setUnreadOnly(bool value) {
    settings.unreadOnly = value;
    unawaited(_repository.putSettings(settings));
    notifyListeners();
  }

  void setSidebarCollapsed(bool value) {
    sidebarCollapsed = value;
    notifyListeners();
  }

  void setSidebarHidden(bool value) {
    settings.sidebarHidden = value;
    unawaited(_repository.putSettings(settings));
    notifyListeners();
  }

  void setListHidden(bool value) {
    settings.listHidden = value;
    unawaited(_repository.putSettings(settings));
    notifyListeners();
  }

  void setMobileSidebar(bool value) {
    mobileSidebarOpen = value;
    notifyListeners();
  }

  void setShowSettings(bool value) {
    showSettings = value;
    notifyListeners();
  }

  ToastMessage toast(String message, [String kind = 'info']) {
    final item = ToastMessage(uid('toast'), message, kind);
    toasts.add(item);
    while (toasts.length > 4) {
      final oldest = toasts.removeAt(0);
      _toastTimers.remove(oldest.id)?.cancel();
    }
    notifyListeners();
    _toastTimers[item.id]?.cancel();
    _toastTimers[item.id] = Timer(const Duration(milliseconds: 4200), () {
      toasts.removeWhere((toast) => toast.id == item.id);
      _toastTimers.remove(item.id);
      notifyListeners();
    });
    return item;
  }

  void dismissToast(String id) {
    toasts.removeWhere((toast) => toast.id == id);
    _toastTimers.remove(id)?.cancel();
    notifyListeners();
  }

  Future<Feed> addFeed(
    String url, {
    String? folderId,
    bool useProxy = false,
  }) async {
    final normalized = _normalizeUrl(url);
    if (normalized.isEmpty || !_isHttp(normalized)) {
      throw Exception('请输入有效的订阅链接');
    }
    final direct = feeds.where((feed) => feed.url == normalized).firstOrNull;
    if (direct != null) {
      await refreshFeed(direct.id);
      return direct;
    }
    final proxy = proxyForFeed(
      settings,
      Feed(
        id: '',
        url: normalized,
        title: '',
        format: FeedFormat.rss,
        createdAt: 0,
        useProxy: useProxy,
      ),
    );
    var feedUrl = normalized;
    var fetched = await fetchFeedUrl(feedUrl, proxy: proxy);
    ParsedFeed parsed;
    try {
      parsed = parseFeedDocument(fetched.body, feedUrl);
    } on FeedParseError {
      // A site homepage is often pasted instead of its feed URL. Follow the
      // first <link rel="alternate"> advertised by the page before giving up.
      final homepage = await fetchText(normalized, proxy: proxy);
      final discovered = discoverFeedUrl(homepage, normalized);
      if (discovered == null || discovered == feedUrl) rethrow;
      feedUrl = discovered;
      final duplicate = feeds.where((feed) => feed.url == feedUrl).firstOrNull;
      if (duplicate != null) {
        await refreshFeed(duplicate.id);
        return duplicate;
      }
      fetched = await fetchFeedUrl(feedUrl, proxy: proxy);
      parsed = parseFeedDocument(fetched.body, feedUrl);
    }
    final feed =
        _feedFromParsed(parsed, folderId, fetched.etag, fetched.lastModified)
          ..sortIndex =
              feeds.fold<int>(0, (value, feed) => max(value, feed.sortIndex)) +
              1
          ..useProxy = useProxy;
    final imported = _articlesFromParsed(feed.id, parsed);
    feeds.add(feed);
    articles.addAll(imported);
    _sortArticles();
    await _repository.putFeed(feed);
    await _repository.putArticles(imported);
    notifyListeners();
    toast('已添加「${feed.title}」，获取 ${imported.length} 篇文章', 'success');
    return feed;
  }

  Future<int> refreshFeed(String feedId) async {
    final feed = feedById(feedId);
    if (feed == null) return 0;
    final proxy = proxyForFeed(settings, feed);
    try {
      final fetched = await fetchFeedUrl(
        feed.url,
        proxy: proxy,
        etag: feed.etag,
        lastModified: feed.lastModified,
      );
      final parsed = parseFeedDocument(fetched.body, feed.url);
      final incoming = _articlesFromParsed(feed.id, parsed);
      final existing = <String, Article>{
        for (final article in articles) article.id: article,
      };
      var newCount = 0;
      for (final article in incoming) {
        final old = existing[article.id];
        if (old == null) {
          newCount++;
          articles.add(article);
        } else {
          article
            ..read = old.read
            ..starred = old.starred
            ..savedAt = old.savedAt
            ..aiSummary = old.aiSummary
            ..translations = old.translations
            ..extractedHtml = old.extractedHtml
            ..extractedAt = old.extractedAt;
          final index = articles.indexWhere(
            (candidate) => candidate.id == article.id,
          );
          if (index >= 0) articles[index] = article;
          existing[article.id] = article;
        }
      }
      feed
        ..title = feed.titleLocked
            ? feed.title
            : (parsed.title.isEmpty ? feed.title : parsed.title)
        ..lastFetchedAt = DateTime.now().millisecondsSinceEpoch
        ..lastError = null
        ..etag = fetched.etag
        ..lastModified = fetched.lastModified;
      _sortArticles();
      await _repository.putFeed(feed);
      await _repository.putArticles(incoming);
      await _pruneFeed(feed.id);
      notifyListeners();
      return newCount;
    } catch (exception) {
      if (exception is NotModifiedException) {
        feed
          ..lastFetchedAt = DateTime.now().millisecondsSinceEpoch
          ..lastError = null;
        await _repository.putFeed(feed);
        notifyListeners();
        return 0;
      }
      feed.lastError = feedErrorMessage(exception);
      await _repository.putFeed(feed);
      notifyListeners();
      rethrow;
    }
  }

  Future<void> refreshAll() async {
    if (refresh.running) return;
    refresh = RefreshProgress()
      ..running = true
      ..total = feeds.length;
    notifyListeners();
    var cursor = 0;
    final workers = List.generate(min(4, feeds.length), (_) async {
      while (true) {
        final index = cursor++;
        if (index >= feeds.length) return;
        final feed = feeds[index];
        refresh.current = feed.title;
        try {
          final count = await refreshFeed(feed.id);
          refresh.newArticles += count;
        } catch (_) {
          refresh.failed++;
        }
        refresh.done++;
        notifyListeners();
      }
    });
    await Future.wait(workers);
    refresh
      ..running = false
      ..current = null;
    notifyListeners();
    toast(
      refresh.failed > 0
          ? '更新完成：${refresh.done - refresh.failed} 个成功，${refresh.failed} 个失败'
          : '更新完成：${refresh.total} 个订阅源，新增 ${refresh.newArticles} 篇',
      refresh.failed > 0 ? 'error' : 'success',
    );
  }

  Future<void> markRead(Article article, bool read) async {
    if (article.read == read) return;
    article.read = read;
    // Reflect the dot and unread counters immediately; persistence can finish
    // in the background without delaying the tap feedback.
    notifyListeners();
    await _repository.putArticle(article);
  }

  Future<void> toggleStar(Article article) async {
    article.starred = !article.starred;
    await _repository.putArticle(article);
    notifyListeners();
  }

  Future<void> markAllRead() async {
    for (final article in visibleArticles) {
      if (!article.read) article.read = true;
    }
    await _repository.putArticles(visibleArticles);
    notifyListeners();
    toast('已将当前列表标为已读', 'success');
  }

  Future<void> markFeedRead(String feedId) async {
    final items = articles
        .where((article) => article.feedId == feedId && !article.read)
        .toList();
    for (final article in items) {
      article.read = true;
    }
    await _repository.putArticles(items);
    notifyListeners();
    toast('已将「${feedById(feedId)?.title ?? '订阅'}」标为已读', 'success');
  }

  Future<void> removeFeed(String feedId, {bool silent = false}) async {
    final feed = feedById(feedId);
    if (feed == null) return;
    feeds.removeWhere((candidate) => candidate.id == feedId);
    articles.removeWhere((article) => article.feedId == feedId);
    if (selectedFeedId == feedId) {
      selectedFeedId = null;
      selectedArticle = null;
    }
    await _repository.deleteFeed(feedId);
    notifyListeners();
    if (!silent) toast('已取消订阅「${feed.title}」', 'info');
  }

  Future<void> bulkRemove(List<String> feedIds) async {
    if (feedIds.isEmpty) return;
    feeds.removeWhere((feed) => feedIds.contains(feed.id));
    articles.removeWhere((article) => feedIds.contains(article.feedId));
    if (selectedFeedId != null && feedIds.contains(selectedFeedId)) {
      selectedFeedId = null;
      selectedArticle = null;
    }
    await _repository.deleteFeeds(feedIds);
    notifyListeners();
    toast('已取消订阅 ${feedIds.length} 个订阅源', 'success');
  }

  Future<void> moveFeed(String feedId, String? folderId) async {
    final feed = feedById(feedId);
    if (feed == null) return;
    feed.folderId = folderId;
    await _repository.putFeed(feed);
    notifyListeners();
  }

  Future<void> toggleFeedProxy(String feedId) async {
    final feed = feedById(feedId);
    if (feed == null) return;
    feed.useProxy = !feed.useProxy;
    await _repository.putFeed(feed);
    notifyListeners();
    toast(
      feed.useProxy ? '已为「${feed.title}」启用代理' : '已关闭「${feed.title}」的代理',
      'info',
    );
  }

  Future<void> bulkMove(List<String> feedIds, String? folderId) async {
    for (final feed in feeds.where((feed) => feedIds.contains(feed.id))) {
      feed.folderId = folderId;
    }
    await _repository.putFeeds(
      feeds.where((feed) => feedIds.contains(feed.id)).toList(),
    );
    notifyListeners();
    toast('已移动 ${feedIds.length} 个订阅源', 'success');
  }

  Future<void> editFeed(
    String feedId, {
    required String title,
    required String url,
    String? folderId,
    required bool useProxy,
  }) async {
    final feed = feedById(feedId);
    if (feed == null) return;
    final previousTitle = feed.title;
    final customTitle = title.trim();
    final normalized = _normalizeUrl(url);
    if (!_isHttp(normalized)) throw Exception('请输入有效的订阅链接');
    final duplicate = feeds
        .where(
          (candidate) => candidate.id != feedId && candidate.url == normalized,
        )
        .firstOrNull;
    if (duplicate != null) throw Exception('这个订阅源已经存在');
    final changedUrl = normalized != feed.url;
    String? parsedTitle;
    if (changedUrl) {
      final proxy = proxyForFeed(settings, feed..useProxy = useProxy);
      final fetched = await fetchFeedUrl(normalized, proxy: proxy);
      final parsed = parseFeedDocument(fetched.body, normalized);
      parsedTitle = parsed.title;
      feed
        ..url = normalized
        ..siteUrl = parsed.siteUrl ?? feed.siteUrl
        ..description = parsed.description ?? feed.description
        ..lastFetchedAt = DateTime.now().millisecondsSinceEpoch
        ..lastError = null;
      final previous = {
        for (final article in articles.where(
          (article) => article.feedId == feed.id,
        ))
          article.id: article,
      };
      final incoming = _articlesFromParsed(feed.id, parsed);
      for (final article in incoming) {
        final old = previous[article.id];
        if (old == null) continue;
        article
          ..read = old.read
          ..starred = old.starred
          ..savedAt = old.savedAt
          ..aiSummary = old.aiSummary
          ..translations = old.translations
          ..extractedHtml = old.extractedHtml
          ..extractedAt = old.extractedAt;
      }
      articles
        ..removeWhere((article) => article.feedId == feed.id)
        ..addAll(incoming);
      await _repository.replaceFeedArticles(feed.id, incoming);
    }
    final keepAutomaticTitle =
        customTitle.isEmpty ||
        (customTitle == previousTitle && !feed.titleLocked);
    if (keepAutomaticTitle) {
      feed.titleLocked = false;
      if (parsedTitle != null && parsedTitle.isNotEmpty) {
        feed.title = parsedTitle;
      }
    } else {
      feed.title = customTitle;
      feed.titleLocked = true;
    }
    feed
      ..folderId = folderId
      ..useProxy = useProxy;
    await _repository.putFeed(feed);
    _sortArticles();
    notifyListeners();
    toast('订阅已更新', 'success');
  }

  Future<void> reorderFeed(String feedId, int targetIndex) async {
    final list = sortedFeeds;
    final from = list.indexWhere((feed) => feed.id == feedId);
    if (from < 0) return;
    final item = list.removeAt(from);
    list.insert(targetIndex.clamp(0, list.length), item);
    for (var i = 0; i < list.length; i++) {
      list[i].sortIndex = i + 1;
    }
    await _repository.putFeeds(list);
    notifyListeners();
  }

  Future<Folder> createFolder(String name) async {
    final trimmed = name.trim();
    if (trimmed.isEmpty) throw Exception('分组名不能为空');
    if (folders.any((folder) => folder.name == trimmed)) {
      throw Exception('分组已存在');
    }
    final folder = Folder(
      id: uid('folder-'),
      name: trimmed,
      createdAt: DateTime.now().millisecondsSinceEpoch,
    );
    folders.add(folder);
    await _repository.putFolder(folder);
    notifyListeners();
    return folder;
  }

  Future<void> renameFolder(String folderId, String name) async {
    final folder = folderById(folderId);
    final trimmed = name.trim();
    if (folder == null || trimmed.isEmpty) return;
    folder.name = trimmed;
    await _repository.putFolder(folder);
    notifyListeners();
  }

  Future<void> deleteFolder(String folderId) async {
    for (final feed in feeds.where((feed) => feed.folderId == folderId)) {
      feed.folderId = null;
    }
    await _repository.putFeeds(feeds);
    folders.removeWhere((folder) => folder.id == folderId);
    await _repository.deleteFolder(folderId);
    notifyListeners();
  }

  Future<ImportResult> importOpml(
    String text, {
    bool allowUnverified = false,
  }) async {
    if (_importInProgress > 0) throw Exception('正在导入订阅，请稍候');
    _importInProgress++;
    try {
      final document = parseOpml(text);
      final existingUrls = feeds.map((feed) => feed.url).toSet();
      final folderByName = <String, Folder>{
        for (final folder in folders) folder.name: folder,
      };
      final pendingFolders = <Folder>[];
      final candidates = <({Feed feed, List<Article> articles})>[];
      final skipped = <Map<String, String>>[];

      var nextIndex =
          feeds.fold<int>(0, (value, feed) => max(value, feed.sortIndex)) + 1;
      for (final opmlFeed in document.feeds) {
        if (existingUrls.contains(opmlFeed.xmlUrl)) continue;
        Folder? folder;
        if (opmlFeed.folder != null) {
          folder = folderByName[opmlFeed.folder!];
          if (folder == null) {
            folder = Folder(
              id: uid('folder-'),
              name: opmlFeed.folder!,
              createdAt: DateTime.now().millisecondsSinceEpoch,
              sortIndex: folders.length + pendingFolders.length,
            );
            folderByName[folder.name] = folder;
            pendingFolders.add(folder);
          }
        }
        if (allowUnverified) {
          final feed = Feed(
            id: hashString(opmlFeed.xmlUrl),
            url: opmlFeed.xmlUrl,
            title: opmlFeed.title,
            siteUrl: opmlFeed.htmlUrl,
            format: FeedFormat.rss,
            folderId: folder?.id,
            createdAt: DateTime.now().millisecondsSinceEpoch,
            sortIndex: nextIndex++,
            lastError: '尚未验证，刷新后确认',
          );
          candidates.add((feed: feed, articles: const []));
          continue;
        }
        try {
          final fetched = await fetchFeedUrl(
            opmlFeed.xmlUrl,
            proxy: proxyForFeed(settings, null),
          );
          final parsed = parseFeedDocument(fetched.body, opmlFeed.xmlUrl);
          final feed = _feedFromParsed(
            parsed,
            folder?.id,
            fetched.etag,
            fetched.lastModified,
          )..sortIndex = nextIndex++;
          candidates.add((
            feed: feed,
            articles: _articlesFromParsed(feed.id, parsed),
          ));
        } catch (exception) {
          skipped.add({
            'title': opmlFeed.title,
            'url': opmlFeed.xmlUrl,
            'error': feedErrorMessage(exception),
          });
        }
      }

      if (candidates.isEmpty && skipped.isNotEmpty) {
        return ImportResult(feeds: 0, articles: 0, skipped: skipped);
      }

      final usedFolders = <String>{
        for (final candidate in candidates)
          if (candidate.feed.folderId != null) candidate.feed.folderId!,
      };
      final newFolders = pendingFolders
          .where((folder) => usedFolders.contains(folder.id))
          .toList();
      for (final folder in newFolders) {
        folders.add(folder);
      }
      if (newFolders.isNotEmpty) await _repository.putFolders(newFolders);
      for (final candidate in candidates) {
        feeds.add(candidate.feed);
        articles.addAll(candidate.articles);
      }
      await _repository.putFeeds(
        candidates.map((candidate) => candidate.feed).toList(),
      );
      await _repository.putArticles(
        candidates.expand((candidate) => candidate.articles).toList(),
      );
      _sortArticles();
      notifyListeners();
      return ImportResult(
        feeds: candidates.length,
        articles: candidates.fold<int>(
          0,
          (value, candidate) => value + candidate.articles.length,
        ),
        skipped: skipped,
      );
    } finally {
      _importInProgress--;
    }
  }

  Future<ImportResult> importFromFile({bool allowUnverified = false}) async {
    final file = await FilePicker.pickFile(type: FileType.any);
    if (file == null) {
      return ImportResult(feeds: 0, articles: 0, skipped: const []);
    }
    final bytes = await file.readAsBytes();
    return importOpml(
      utf8.decode(bytes, allowMalformed: true),
      allowUnverified: allowUnverified,
    );
  }

  Future<String?> exportOpml() async {
    final content = generateOpml(feeds, folders);
    final uri = await FilePicker.saveFile(
      dialogTitle: '导出 OPML',
      fileName: 'flowread-subscriptions.opml',
      mimeType: 'text/x-opml',
      bytes: Uint8List.fromList(utf8.encode(content)),
    );
    if (uri != null) toast('已导出 ${feeds.length} 个订阅源', 'success');
    return uri?.toString();
  }

  Future<String?> exportBackup({bool includeKey = false}) async {
    final config = settings.toJson();
    if (!includeKey) {
      (config['ai'] as Map)['apiKey'] = '';
    }
    final payload = {
      'version': 1,
      'exportedAt': DateTime.now().toUtc().toIso8601String(),
      'settings': config,
      'folders': folders.map((folder) => folder.toJson()).toList(),
      'feeds': feeds.map((feed) => feed.toJson()).toList(),
    };
    final uri = await FilePicker.saveFile(
      dialogTitle: '导出配置',
      fileName: 'flowread-backup.json',
      mimeType: 'application/json',
      bytes: Uint8List.fromList(
        utf8.encode(const JsonEncoder.withIndent('  ').convert(payload)),
      ),
    );
    if (uri != null) toast('配置已导出', 'success');
    return uri?.toString();
  }

  Future<void> importBackupFromFile() async {
    final file = await FilePicker.pickFile(type: FileType.any);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    final payload = jsonDecode(utf8.decode(bytes, allowMalformed: true));
    if (payload is! Map) throw Exception('备份文件格式不正确');
    if (payload['settings'] is Map) {
      settings = Settings.fromJson(
        Map<String, dynamic>.from(payload['settings'] as Map),
      );
    }
    if (payload['folders'] is List) {
      folders
        ..clear()
        ..addAll(
          (payload['folders'] as List).whereType<Map>().map(
            (item) => Folder.fromJson(Map<String, dynamic>.from(item)),
          ),
        );
    }
    if (payload['feeds'] is List) {
      feeds
        ..clear()
        ..addAll(
          (payload['feeds'] as List).whereType<Map>().map(
            (item) => Feed.fromJson(Map<String, dynamic>.from(item)),
          ),
        );
    }
    await _repository.putSettings(settings);
    await _repository.putFolders(folders);
    await _repository.putFeeds(feeds);
    notifyListeners();
    toast('已导入 ${feeds.length} 个订阅源和 ${folders.length} 个分组', 'success');
  }

  Future<void> clearData() async {
    feeds.clear();
    folders.clear();
    articles.clear();
    selectedFeedId = null;
    selectedFolderId = null;
    selectedArticle = null;
    starredOnly = false;
    await _repository.clearUserData();
    notifyListeners();
    toast('本地数据已清空', 'success');
  }

  Future<String> ensureFullText(Article article) async {
    if (article.extractedHtml != null && article.extractedHtml!.isNotEmpty) {
      return article.extractedHtml!;
    }
    try {
      final feed = feedById(article.feedId);
      final proxy = proxyForFeed(settings, feed);
      final html = await fetchText(article.link, proxy: proxy);
      final extracted = extractReadableArticle(html, article.link);
      final content = stripHtml(extracted.html);
      if (content.length < 200) return article.contentHtml;
      article
        ..extractedHtml = extracted.html
        ..extractedAt = DateTime.now().millisecondsSinceEpoch;
      await _repository.putArticle(article);
      notifyListeners();
      return extracted.html;
    } catch (_) {
      return article.contentHtml;
    }
  }

  Future<void> summarize(Article article, SummaryMode mode) async {
    if (settings.ai.apiKey.isEmpty) {
      ai = AiState(
        articleId: article.id,
        status: AiStatus.error,
        mode: mode,
        error: '请先在设置中填写 AI API Key',
      );
      summariseOpen = true;
      notifyListeners();
      return;
    }
    if (article.aiSummary != null &&
        article.aiSummary!.text.isNotEmpty &&
        !summariseOpen) {
      ai = AiState(
        articleId: article.id,
        status: AiStatus.done,
        mode: article.aiSummary!.mode,
        text: article.aiSummary!.text,
        model: article.aiSummary!.model,
      );
      summariseOpen = true;
      notifyListeners();
      return;
    }
    final html = await ensureFullText(article);
    ai = AiState(
      articleId: article.id,
      status: AiStatus.running,
      mode: mode,
      model: settings.ai.model,
    );
    summariseOpen = true;
    notifyListeners();
    final messages = buildSummaryMessages(
      article.title,
      stripHtml(html),
      mode,
      settings.aiLanguage,
      url: article.link,
    );
    final buffer = StringBuffer();
    final stream = streamChat(
      settings.ai,
      messages: messages,
      proxy: proxyForAi(settings),
      onDelta: (delta) {
        buffer.write(delta);
        ai.text = buffer.toString();
        notifyListeners();
      },
    );
    _aiStream = stream;
    try {
      await stream.completion;
      final text = buffer.toString().trim();
      if (text.isEmpty) throw Exception('AI 没有返回内容');
      article.aiSummary = AiSummary(
        text: text,
        mode: mode,
        model: settings.ai.model,
        language: settings.aiLanguage,
        createdAt: DateTime.now().millisecondsSinceEpoch,
      );
      await _repository.putArticle(article);
      ai
        ..status = AiStatus.done
        ..text = text;
    } catch (exception) {
      ai
        ..status = AiStatus.error
        ..error = exception.toString();
    } finally {
      _aiStream = null;
      notifyListeners();
    }
  }

  void stopAi() {
    _aiStream?.cancel();
    _aiStream = null;
    ai.status = AiStatus.error;
    ai.error = '已停止生成';
    notifyListeners();
  }

  bool hasTranslation(Article article) =>
      article.translations.containsKey(settings.targetLanguage);

  Future<void> translateArticle(Article article, {bool force = false}) async {
    final target = settings.targetLanguage;
    if (!force && article.translations.containsKey(target)) {
      translationOpen = true;
      notifyListeners();
      return;
    }
    if (settings.ai.apiKey.isEmpty) {
      translate = TranslateState(
        articleId: article.id,
        status: AiStatus.error,
        error: '请先在设置中填写 AI API Key',
      );
      translationOpen = true;
      notifyListeners();
      return;
    }
    final token = ++_translateToken;
    translationOpen = true;
    translate = TranslateState(
      articleId: article.id,
      status: AiStatus.running,
      targetLanguage: target,
    );
    notifyListeners();
    final html = await ensureFullText(article);
    final blocks = translationBlocksFromHtml(html);
    if (blocks.isEmpty) {
      translate
        ..status = AiStatus.error
        ..error = '这篇文章没有可翻译的正文';
      notifyListeners();
      return;
    }
    translate.totalBlocks = blocks.length;
    final result = <String, String>{...?article.translations[target]?.blocks};
    var cursor = 0;
    try {
      while (cursor < blocks.length) {
        if (token != _translateToken) return;
        final batch = <String>[];
        var chars = 0;
        while (cursor + batch.length < blocks.length &&
            batch.length < 8 &&
            chars < 1600) {
          final block = blocks[cursor + batch.length];
          batch.add(block);
          chars += block.length;
        }
        final messages = buildTranslateMessages(
          batch,
          target,
          title: article.title,
        );
        final buffer = StringBuffer();
        final stream = streamChat(
          settings.ai,
          messages: messages,
          proxy: proxyForAi(settings),
          onDelta: (delta) {
            buffer.write(delta);
            var text = buffer.toString().replaceAll('\r', '');
            final lines = text.split('\n');
            text = lines.join('\n');
            for (final line in lines) {
              final parsed = parseTranslationLine(line);
              if (parsed == null) continue;
              final index = cursor + parsed.index;
              if (index < 0 || index >= blocks.length) continue;
              result[index.toString()] = parsed.text;
            }
            article.translations[target] = ArticleTranslation(
              blocks: Map.from(result),
              model: settings.ai.model,
              targetLanguage: target,
              createdAt: DateTime.now().millisecondsSinceEpoch,
            );
            translate.doneBlocks = result.length.clamp(0, blocks.length);
            notifyListeners();
          },
        );
        await stream.completion;
        if (token != _translateToken) return;
        cursor += batch.length;
        translate.doneBlocks = result.length.clamp(0, blocks.length);
        notifyListeners();
      }
      article.translations[target] = ArticleTranslation(
        blocks: result,
        model: settings.ai.model,
        targetLanguage: target,
        createdAt: DateTime.now().millisecondsSinceEpoch,
      );
      await _repository.putArticle(article);
      translate
        ..status = AiStatus.done
        ..doneBlocks = blocks.length;
      notifyListeners();
    } catch (exception) {
      translate
        ..status = AiStatus.error
        ..error = exception.toString();
      notifyListeners();
    }
  }

  void closeAi() {
    summariseOpen = false;
    notifyListeners();
  }

  void closeTranslation() {
    translationOpen = false;
    notifyListeners();
  }

  Future<void> setTranslationMode(TranslationMode mode) async {
    translationMode = mode;
    notifyListeners();
  }

  Future<String?> backupPathForTest() async {
    final directory = await getApplicationSupportDirectory();
    return p.join(directory.path, 'flowread.db');
  }

  @override
  void dispose() {
    for (final timer in _toastTimers.values) {
      timer.cancel();
    }
    super.dispose();
  }

  Feed _feedFromParsed(
    ParsedFeed parsed,
    String? folderId,
    String? etag,
    String? lastModified,
  ) => Feed(
    id: hashString(parsed.url),
    url: parsed.url,
    title: parsed.title,
    siteUrl: parsed.siteUrl,
    iconUrl: parsed.iconUrl,
    description: parsed.description,
    format: parsed.format,
    folderId: folderId,
    createdAt: DateTime.now().millisecondsSinceEpoch,
    lastFetchedAt: DateTime.now().millisecondsSinceEpoch,
    etag: etag,
    lastModified: lastModified,
  );

  List<Article> _articlesFromParsed(String feedId, ParsedFeed parsed) {
    final now = DateTime.now().millisecondsSinceEpoch;
    return parsed.items.map((item) {
      final guid = item.guid.isEmpty
          ? (item.link.isEmpty ? item.title : item.link)
          : item.guid;
      return Article(
        id: '${hashString('$feedId|$guid')}${hashString('$guid|$feedId|flowread')}',
        feedId: feedId,
        guid: guid,
        title: item.title,
        link: item.link,
        summary: item.summary,
        contentHtml: item.contentHtml,
        author: item.author,
        publishedAt: item.publishedAt,
        imageUrl: item.imageUrl,
        categories: item.categories,
        audioUrl: item.audioUrl,
        savedAt: now,
        fetchedAt: now,
      );
    }).toList();
  }

  void _sortArticles() {
    articles.sort((a, b) => b.time.compareTo(a.time));
  }

  Future<void> _pruneFeed(String feedId) async {
    final feedArticles =
        articles.where((article) => article.feedId == feedId).toList()
          ..sort((a, b) => b.time.compareTo(a.time));
    if (feedArticles.length <= 400) return;
    final remove = feedArticles.skip(400).toList();
    articles.removeWhere(
      (article) => remove.any((item) => item.id == article.id),
    );
    await _repository.deleteArticles(
      remove.map((article) => article.id).toList(),
    );
  }

  String _normalizeUrl(String input) {
    final value = input.trim();
    if (value.isEmpty) return '';
    if (RegExp(
      r'^[a-z][a-z0-9+.-]*://',
      caseSensitive: false,
    ).hasMatch(value)) {
      return value;
    }
    return 'https://$value';
  }

  bool _isHttp(String value) {
    final uri = Uri.tryParse(value);
    return uri != null &&
        (uri.scheme == 'http' || uri.scheme == 'https') &&
        uri.host.isNotEmpty;
  }
}
