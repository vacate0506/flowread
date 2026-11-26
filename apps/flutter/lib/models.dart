import 'dart:convert';

import 'package:crypto/crypto.dart';

String uid([String prefix = '']) {
  final stamp = DateTime.now().microsecondsSinceEpoch;
  final random = identityHashCode(Object()).toRadixString(36);
  return '$prefix$stamp$random';
}

String hashString(String input) {
  final digest = md5.convert(utf8.encode(input));
  return digest.toString().substring(0, 12);
}

enum FeedFormat { rss, atom, json }

enum SummaryMode { tldr, keyPoints, detailed }

enum AppThemeMode { light, dark, system }

enum ViewMode { card, compact }

enum TranslationMode { bilingual, translated }

enum ProxyMode { all, selected }

FeedFormat feedFormatFromString(String? value) {
  switch (value) {
    case 'atom':
      return FeedFormat.atom;
    case 'json':
      return FeedFormat.json;
    default:
      return FeedFormat.rss;
  }
}

SummaryMode summaryModeFromString(String? value) {
  switch (value) {
    case 'tldr':
      return SummaryMode.tldr;
    case 'detailed':
      return SummaryMode.detailed;
    default:
      return SummaryMode.keyPoints;
  }
}

String summaryModeId(SummaryMode mode) {
  switch (mode) {
    case SummaryMode.tldr:
      return 'tldr';
    case SummaryMode.detailed:
      return 'detailed';
    case SummaryMode.keyPoints:
      return 'key-points';
  }
}

class FeedEnclosure {
  const FeedEnclosure({required this.url, this.type, this.length});

  final String url;
  final String? type;
  final int? length;

  Map<String, dynamic> toJson() => {
    'url': url,
    if (type != null) 'type': type,
    if (length != null) 'length': length,
  };

  factory FeedEnclosure.fromJson(Map<String, dynamic> json) => FeedEnclosure(
    url: json['url'] as String? ?? '',
    type: json['type'] as String?,
    length: (json['length'] as num?)?.toInt(),
  );
}

class ParsedItem {
  ParsedItem({
    required this.guid,
    required this.title,
    required this.link,
    required this.summary,
    required this.contentHtml,
    this.author,
    this.publishedAt,
    this.imageUrl,
    this.categories = const [],
    this.enclosures = const [],
    this.audioUrl,
    this.duration,
  });

  final String guid;
  final String title;
  final String link;
  final String summary;
  final String contentHtml;
  final String? author;
  final int? publishedAt;
  final String? imageUrl;
  final List<String> categories;
  final List<FeedEnclosure> enclosures;
  final String? audioUrl;
  final int? duration;
}

class ParsedFeed {
  ParsedFeed({
    required this.url,
    required this.title,
    this.siteUrl,
    this.description,
    this.iconUrl,
    this.language,
    required this.format,
    required this.items,
  });

  final String url;
  final String title;
  final String? siteUrl;
  final String? description;
  final String? iconUrl;
  final String? language;
  final FeedFormat format;
  final List<ParsedItem> items;
}

class Folder {
  Folder({
    required this.id,
    required this.name,
    required this.createdAt,
    this.sortIndex = 0,
  });

  final String id;
  String name;
  final int createdAt;
  int sortIndex;

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'createdAt': createdAt,
    'sortIndex': sortIndex,
  };

  factory Folder.fromJson(Map<String, dynamic> json) => Folder(
    id: json['id'] as String,
    name: json['name'] as String? ?? '',
    createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
    sortIndex: (json['sortIndex'] as num?)?.toInt() ?? 0,
  );

  Folder copyWith({String? name, int? sortIndex}) => Folder(
    id: id,
    name: name ?? this.name,
    createdAt: createdAt,
    sortIndex: sortIndex ?? this.sortIndex,
  );
}

class Feed {
  Feed({
    required this.id,
    required this.url,
    required this.title,
    this.siteUrl,
    this.iconUrl,
    this.description,
    required this.format,
    this.folderId,
    required this.createdAt,
    this.lastFetchedAt,
    this.lastError,
    this.etag,
    this.lastModified,
    this.sortIndex = 0,
    this.titleLocked = false,
    this.useProxy = false,
  });

  final String id;
  String url;
  String title;
  String? siteUrl;
  final String? iconUrl;
  String? description;
  FeedFormat format;
  String? folderId;
  final int createdAt;
  int? lastFetchedAt;
  String? lastError;
  String? etag;
  String? lastModified;
  int sortIndex;
  bool titleLocked;
  bool useProxy;

  Map<String, dynamic> toJson() => {
    'id': id,
    'url': url,
    'title': title,
    if (siteUrl != null) 'siteUrl': siteUrl,
    if (iconUrl != null) 'iconUrl': iconUrl,
    if (description != null) 'description': description,
    'format': format.name,
    if (folderId != null) 'folderId': folderId,
    'createdAt': createdAt,
    if (lastFetchedAt != null) 'lastFetchedAt': lastFetchedAt,
    if (lastError != null) 'lastError': lastError,
    if (etag != null) 'etag': etag,
    if (lastModified != null) 'lastModified': lastModified,
    'sortIndex': sortIndex,
    if (titleLocked) 'titleLocked': true,
    if (useProxy) 'useProxy': true,
  };

  factory Feed.fromJson(Map<String, dynamic> json) => Feed(
    id: json['id'] as String,
    url: json['url'] as String,
    title: json['title'] as String? ?? '',
    siteUrl: json['siteUrl'] as String?,
    iconUrl: json['iconUrl'] as String?,
    description: json['description'] as String?,
    format: feedFormatFromString(json['format'] as String?),
    folderId: json['folderId'] as String?,
    createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
    lastFetchedAt: (json['lastFetchedAt'] as num?)?.toInt(),
    lastError: json['lastError'] as String?,
    etag: json['etag'] as String?,
    lastModified: json['lastModified'] as String?,
    sortIndex: (json['sortIndex'] as num?)?.toInt() ?? 0,
    titleLocked: json['titleLocked'] as bool? ?? false,
    useProxy: json['useProxy'] as bool? ?? false,
  );

  Feed copyWith({
    String? url,
    String? title,
    String? siteUrl,
    String? iconUrl,
    String? description,
    FeedFormat? format,
    String? folderId,
    bool clearFolder = false,
    int? lastFetchedAt,
    String? lastError,
    bool clearError = false,
    String? etag,
    String? lastModified,
    int? sortIndex,
    bool? titleLocked,
    bool? useProxy,
  }) => Feed(
    id: id,
    url: url ?? this.url,
    title: title ?? this.title,
    siteUrl: siteUrl ?? this.siteUrl,
    iconUrl: iconUrl ?? this.iconUrl,
    description: description ?? this.description,
    format: format ?? this.format,
    folderId: clearFolder ? null : (folderId ?? this.folderId),
    createdAt: createdAt,
    lastFetchedAt: lastFetchedAt ?? this.lastFetchedAt,
    lastError: clearError ? null : (lastError ?? this.lastError),
    etag: etag ?? this.etag,
    lastModified: lastModified ?? this.lastModified,
    sortIndex: sortIndex ?? this.sortIndex,
    titleLocked: titleLocked ?? this.titleLocked,
    useProxy: useProxy ?? this.useProxy,
  );
}

class AiSummary {
  AiSummary({
    required this.text,
    required this.mode,
    required this.model,
    required this.language,
    required this.createdAt,
  });

  final String text;
  final SummaryMode mode;
  final String model;
  final String language;
  final int createdAt;

  Map<String, dynamic> toJson() => {
    'text': text,
    'mode': summaryModeId(mode),
    'model': model,
    'language': language,
    'createdAt': createdAt,
  };

  factory AiSummary.fromJson(Map<String, dynamic> json) => AiSummary(
    text: json['text'] as String? ?? '',
    mode: summaryModeFromString(json['mode'] as String?),
    model: json['model'] as String? ?? '',
    language: json['language'] as String? ?? 'auto',
    createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
  );
}

class ArticleTranslation {
  ArticleTranslation({
    required this.blocks,
    required this.model,
    required this.targetLanguage,
    required this.createdAt,
  });

  final Map<String, String> blocks;
  final String model;
  final String targetLanguage;
  final int createdAt;

  Map<String, dynamic> toJson() => {
    'blocks': blocks,
    'model': model,
    'targetLanguage': targetLanguage,
    'createdAt': createdAt,
  };

  factory ArticleTranslation.fromJson(Map<String, dynamic> json) =>
      ArticleTranslation(
        blocks:
            (json['blocks'] as Map?)?.map(
              (key, value) => MapEntry(key.toString(), value.toString()),
            ) ??
            {},
        model: json['model'] as String? ?? '',
        targetLanguage: json['targetLanguage'] as String? ?? 'zh-CN',
        createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
      );
}

class Article {
  Article({
    required this.id,
    required this.feedId,
    required this.guid,
    required this.title,
    required this.link,
    required this.summary,
    required this.contentHtml,
    this.author,
    this.publishedAt,
    this.imageUrl,
    this.categories = const [],
    this.audioUrl,
    this.read = false,
    this.starred = false,
    required this.savedAt,
    required this.fetchedAt,
    this.extractedHtml,
    this.extractedAt,
    this.aiSummary,
    this.translations = const {},
  });

  final String id;
  final String feedId;
  final String guid;
  String title;
  final String link;
  final String summary;
  final String contentHtml;
  final String? author;
  final int? publishedAt;
  final String? imageUrl;
  final List<String> categories;
  final String? audioUrl;
  bool read;
  bool starred;
  int savedAt;
  final int fetchedAt;
  String? extractedHtml;
  int? extractedAt;
  AiSummary? aiSummary;
  Map<String, ArticleTranslation> translations;

  int get time => publishedAt ?? savedAt;

  Map<String, dynamic> toJson() => {
    'id': id,
    'feedId': feedId,
    'guid': guid,
    'title': title,
    'link': link,
    'summary': summary,
    'contentHtml': contentHtml,
    if (author != null) 'author': author,
    if (publishedAt != null) 'publishedAt': publishedAt,
    if (imageUrl != null) 'imageUrl': imageUrl,
    'categories': categories,
    if (audioUrl != null) 'audioUrl': audioUrl,
    'read': read,
    'starred': starred,
    'savedAt': savedAt,
    'fetchedAt': fetchedAt,
    if (extractedHtml != null) 'extractedHtml': extractedHtml,
    if (extractedAt != null) 'extractedAt': extractedAt,
    if (aiSummary != null) 'aiSummary': aiSummary!.toJson(),
    if (translations.isNotEmpty)
      'translations': translations.map(
        (key, value) => MapEntry(key, value.toJson()),
      ),
  };

  factory Article.fromJson(Map<String, dynamic> json) => Article(
    id: json['id'] as String,
    feedId: json['feedId'] as String? ?? '',
    guid: json['guid'] as String? ?? '',
    title: json['title'] as String? ?? '',
    link: json['link'] as String? ?? '',
    summary: json['summary'] as String? ?? '',
    contentHtml: json['contentHtml'] as String? ?? '',
    author: json['author'] as String?,
    publishedAt: (json['publishedAt'] as num?)?.toInt(),
    imageUrl: json['imageUrl'] as String?,
    categories: ((json['categories'] as List?) ?? const [])
        .map((item) => item.toString())
        .toList(),
    audioUrl: json['audioUrl'] as String?,
    read: json['read'] as bool? ?? false,
    starred: json['starred'] as bool? ?? false,
    savedAt: (json['savedAt'] as num?)?.toInt() ?? 0,
    fetchedAt: (json['fetchedAt'] as num?)?.toInt() ?? 0,
    extractedHtml: json['extractedHtml'] as String?,
    extractedAt: (json['extractedAt'] as num?)?.toInt(),
    aiSummary: json['aiSummary'] is Map
        ? AiSummary.fromJson(
            Map<String, dynamic>.from(json['aiSummary'] as Map),
          )
        : null,
    translations:
        (json['translations'] as Map?)?.map(
          (key, value) => MapEntry(
            key.toString(),
            ArticleTranslation.fromJson(
              Map<String, dynamic>.from(value as Map),
            ),
          ),
        ) ??
        {},
  );
}

class AiConfig {
  AiConfig({
    this.provider = 'deepseek',
    this.baseUrl = 'https://api.deepseek.com/v1',
    this.apiKey = '',
    this.model = 'deepseek-chat',
    this.temperature = 0.3,
  });

  String provider;
  String baseUrl;
  String apiKey;
  String model;
  double temperature;

  Map<String, dynamic> toJson() => {
    'provider': provider,
    'baseUrl': baseUrl,
    'apiKey': apiKey,
    'model': model,
    'temperature': temperature,
  };

  factory AiConfig.fromJson(Map<String, dynamic> json) => AiConfig(
    provider: json['provider'] as String? ?? 'deepseek',
    baseUrl: json['baseUrl'] as String? ?? 'https://api.deepseek.com/v1',
    apiKey: json['apiKey'] as String? ?? '',
    model: json['model'] as String? ?? 'deepseek-chat',
    temperature: (json['temperature'] as num?)?.toDouble() ?? 0.3,
  );

  AiConfig copy() => AiConfig(
    provider: provider,
    baseUrl: baseUrl,
    apiKey: apiKey,
    model: model,
    temperature: temperature,
  );
}

class ProxySettings {
  ProxySettings({
    this.enabled = false,
    this.mode = ProxyMode.all,
    this.url = '',
  });

  bool enabled;
  ProxyMode mode;
  String url;

  Map<String, dynamic> toJson() => {
    'enabled': enabled,
    'mode': mode.name,
    'url': url,
  };

  factory ProxySettings.fromJson(Map<String, dynamic> json) => ProxySettings(
    enabled: json['enabled'] as bool? ?? false,
    mode: json['mode'] == 'selected' ? ProxyMode.selected : ProxyMode.all,
    url: json['url'] as String? ?? '',
  );
}

class Settings {
  Settings({
    this.theme = AppThemeMode.system,
    this.locale = 'zh',
    AiConfig? ai,
    this.aiLanguage = 'auto',
    this.targetLanguage = 'zh-CN',
    this.fontSize = 16,
    this.view = ViewMode.card,
    this.unreadOnly = false,
    this.markReadOnOpen = true,
    this.autoExtract = true,
    this.refreshMinutes = 30,
    this.onboardingDone = false,
    ProxySettings? proxy,
    this.sidebarHidden = false,
    this.listHidden = false,
    this.sidebarWidth = 252,
    this.listWidth = 400,
    this.contentVersion = 0,
  }) : ai = ai ?? AiConfig(),
       proxy = proxy ?? ProxySettings();

  AppThemeMode theme;
  String locale;
  AiConfig ai;
  String aiLanguage;
  String targetLanguage;
  double fontSize;
  ViewMode view;
  bool unreadOnly;
  bool markReadOnOpen;
  bool autoExtract;
  int refreshMinutes;
  bool onboardingDone;
  ProxySettings proxy;
  bool sidebarHidden;
  bool listHidden;
  double sidebarWidth;
  double listWidth;

  /// Bumped when readable-content extraction or translation block indexing
  /// changes. Older extracted HTML and indexed translations are cleared once.
  int contentVersion;

  Map<String, dynamic> toJson() => {
    'theme': theme.name,
    'locale': locale,
    'ai': ai.toJson(),
    'aiLanguage': aiLanguage,
    'targetLanguage': targetLanguage,
    'fontSize': fontSize,
    'view': view.name,
    'unreadOnly': unreadOnly,
    'markReadOnOpen': markReadOnOpen,
    'autoExtract': autoExtract,
    'refreshMinutes': refreshMinutes,
    'onboardingDone': onboardingDone,
    'proxy': proxy.toJson(),
    'sidebarHidden': sidebarHidden,
    'listHidden': listHidden,
    'sidebarWidth': sidebarWidth,
    'listWidth': listWidth,
    'contentVersion': contentVersion,
  };

  factory Settings.fromJson(Map<String, dynamic> json) => Settings(
    theme: switch (json['theme']) {
      'light' => AppThemeMode.light,
      'dark' => AppThemeMode.dark,
      _ => AppThemeMode.system,
    },
    locale: json['locale'] as String? ?? 'zh',
    ai: json['ai'] is Map
        ? AiConfig.fromJson(Map<String, dynamic>.from(json['ai'] as Map))
        : AiConfig(),
    aiLanguage: json['aiLanguage'] as String? ?? 'auto',
    targetLanguage: json['targetLanguage'] as String? ?? 'zh-CN',
    fontSize: (json['fontSize'] as num?)?.toDouble() ?? 16,
    view: json['view'] == 'compact' ? ViewMode.compact : ViewMode.card,
    unreadOnly: json['unreadOnly'] as bool? ?? false,
    markReadOnOpen: json['markReadOnOpen'] as bool? ?? true,
    autoExtract: json['autoExtract'] as bool? ?? true,
    refreshMinutes: (json['refreshMinutes'] as num?)?.toInt() ?? 30,
    onboardingDone: json['onboardingDone'] as bool? ?? false,
    proxy: json['proxy'] is Map
        ? ProxySettings.fromJson(
            Map<String, dynamic>.from(json['proxy'] as Map),
          )
        : ProxySettings(),
    sidebarHidden: json['sidebarHidden'] as bool? ?? false,
    listHidden: json['listHidden'] as bool? ?? false,
    sidebarWidth: (json['sidebarWidth'] as num?)?.toDouble() ?? 252,
    listWidth: (json['listWidth'] as num?)?.toDouble() ?? 400,
    contentVersion: (json['contentVersion'] as num?)?.toInt() ?? 0,
  );

  Settings copy() => Settings.fromJson(
    jsonDecode(jsonEncode(toJson())) as Map<String, dynamic>,
  );
}

class OpmlFeed {
  OpmlFeed({
    required this.title,
    required this.xmlUrl,
    this.htmlUrl,
    this.folder,
  });

  final String title;
  final String xmlUrl;
  final String? htmlUrl;
  final String? folder;
}

class OpmlDocument {
  OpmlDocument({
    required this.title,
    required this.feeds,
    required this.folders,
  });

  final String title;
  final List<OpmlFeed> feeds;
  final List<String> folders;
}
