import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
// Keep the plugin import explicit: on Android it registers the platform
// database factory used by openDatabase below.
// ignore: unnecessary_import
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import '../models.dart';

class Snapshot {
  Snapshot({
    required this.feeds,
    required this.folders,
    required this.articles,
    required this.settings,
  });

  final List<Feed> feeds;
  final List<Folder> folders;
  final List<Article> articles;
  final Settings settings;
}

class Repository {
  Database? _db;

  Future<void> init() async {
    if (_db != null) return;
    if (Platform.isWindows || Platform.isLinux || Platform.isMacOS) {
      sqfliteFfiInit();
      databaseFactory = databaseFactoryFfi;
    }
    final directory = Platform.isAndroid
        ? await getDatabasesPath()
        : (await getApplicationSupportDirectory()).path;
    await Directory(directory).create(recursive: true);
    final databasePath = p.join(directory, 'flowread.db');
    if (Platform.isWindows) {
      // The previous Tauri build stored its database under its own app-data
      // folder. Adopt it on first launch so the rewrite keeps the library and
      // reading progress without asking the user to export/import manually.
      final appData = Platform.environment['APPDATA'];
      if (appData != null && !await File(databasePath).exists()) {
        final legacy = File(
          p.join(appData, 'is.flowread.desktop', 'flowread.db'),
        );
        if (await legacy.exists()) {
          try {
            await legacy.copy(databasePath);
          } catch (_) {}
        }
      }
    }
    _db = await openDatabase(
      databasePath,
      version: 1,
      onCreate: (db, version) async {
        // Tauri wrote the same schema but left user_version at 0, so a legacy
        // database enters onCreate. Keep this idempotent to migrate in place.
        await db.execute(
          'CREATE TABLE IF NOT EXISTS feeds (id TEXT PRIMARY KEY, folder_id TEXT, sort_index INTEGER, data TEXT NOT NULL)',
        );
        await db.execute(
          'CREATE TABLE IF NOT EXISTS folders (id TEXT PRIMARY KEY, data TEXT NOT NULL)',
        );
        await db.execute(
          'CREATE TABLE IF NOT EXISTS articles (id TEXT PRIMARY KEY, feed_id TEXT, published_at INTEGER, data TEXT NOT NULL)',
        );
        await db.execute(
          'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
        );
        await db.execute(
          'CREATE INDEX IF NOT EXISTS idx_articles_feed ON articles(feed_id)',
        );
        await db.execute(
          'CREATE INDEX IF NOT EXISTS idx_articles_time ON articles(published_at DESC)',
        );
      },
    );
  }

  Database get db {
    final database = _db;
    if (database == null) throw StateError('Database not initialised');
    return database;
  }

  Future<Snapshot> loadAll() async {
    final feedRows = await db.query('feeds', orderBy: 'sort_index ASC');
    final folderRows = await db.query('folders', orderBy: 'rowid ASC');
    final articleRows = await db.query(
      'articles',
      orderBy: 'published_at DESC',
    );
    final settingsRows = await db.query(
      'settings',
      where: 'key = ?',
      whereArgs: ['app'],
      limit: 1,
    );
    final feeds = <Feed>[];
    for (final row in feedRows) {
      try {
        feeds.add(
          Feed.fromJson(
            jsonDecode(row['data'] as String) as Map<String, dynamic>,
          ),
        );
      } catch (_) {}
    }
    final folders = <Folder>[];
    for (final row in folderRows) {
      try {
        folders.add(
          Folder.fromJson(
            jsonDecode(row['data'] as String) as Map<String, dynamic>,
          ),
        );
      } catch (_) {}
    }
    final articles = <Article>[];
    for (final row in articleRows) {
      try {
        articles.add(
          Article.fromJson(
            jsonDecode(row['data'] as String) as Map<String, dynamic>,
          ),
        );
      } catch (_) {}
    }
    Settings settings;
    if (settingsRows.isEmpty) {
      settings = Settings();
    } else {
      try {
        settings = Settings.fromJson(
          jsonDecode(settingsRows.first['value'] as String)
              as Map<String, dynamic>,
        );
      } catch (_) {
        settings = Settings();
      }
    }
    return Snapshot(
      feeds: feeds,
      folders: folders,
      articles: articles,
      settings: settings,
    );
  }

  Future<void> putFeed(Feed feed) async {
    await db.insert('feeds', {
      'id': feed.id,
      'folder_id': feed.folderId,
      'sort_index': feed.sortIndex,
      'data': jsonEncode(feed.toJson()),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> putFeeds(List<Feed> feeds) async {
    final batch = db.batch();
    for (final feed in feeds) {
      batch.insert('feeds', {
        'id': feed.id,
        'folder_id': feed.folderId,
        'sort_index': feed.sortIndex,
        'data': jsonEncode(feed.toJson()),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  Future<void> deleteFeed(String id) async {
    await db.transaction((txn) async {
      await txn.delete('feeds', where: 'id = ?', whereArgs: [id]);
      await txn.delete('articles', where: 'feed_id = ?', whereArgs: [id]);
    });
  }

  Future<void> deleteFeeds(List<String> ids) async {
    if (ids.isEmpty) return;
    final placeholders = List.filled(ids.length, '?').join(',');
    await db.transaction((txn) async {
      await txn.delete('feeds', where: 'id IN ($placeholders)', whereArgs: ids);
      await txn.delete(
        'articles',
        where: 'feed_id IN ($placeholders)',
        whereArgs: ids,
      );
    });
  }

  /// Replaces every stored article for a feed in one transaction. Used when a
  /// subscription URL changes and its old entries no longer belong to it.
  Future<void> replaceFeedArticles(String feedId, List<Article> items) async {
    await db.transaction((txn) async {
      await txn.delete('articles', where: 'feed_id = ?', whereArgs: [feedId]);
      final batch = txn.batch();
      for (final article in items) {
        batch.insert('articles', {
          'id': article.id,
          'feed_id': article.feedId,
          'published_at': article.publishedAt ?? article.fetchedAt,
          'data': jsonEncode(article.toJson()),
        }, conflictAlgorithm: ConflictAlgorithm.replace);
      }
      await batch.commit(noResult: true);
    });
  }

  Future<void> putFolder(Folder folder) async {
    await db.insert('folders', {
      'id': folder.id,
      'data': jsonEncode(folder.toJson()),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> putFolders(List<Folder> folders) async {
    final batch = db.batch();
    for (final folder in folders) {
      batch.insert('folders', {
        'id': folder.id,
        'data': jsonEncode(folder.toJson()),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  Future<void> deleteFolder(String id) async {
    await db.delete('folders', where: 'id = ?', whereArgs: [id]);
  }

  Future<void> putArticle(Article article) async {
    await db.insert('articles', {
      'id': article.id,
      'feed_id': article.feedId,
      'published_at': article.time,
      'data': jsonEncode(article.toJson()),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> putArticles(List<Article> articles) async {
    if (articles.isEmpty) return;
    final batch = db.batch();
    for (final article in articles) {
      batch.insert('articles', {
        'id': article.id,
        'feed_id': article.feedId,
        'published_at': article.time,
        'data': jsonEncode(article.toJson()),
      }, conflictAlgorithm: ConflictAlgorithm.replace);
    }
    await batch.commit(noResult: true);
  }

  Future<void> deleteArticles(List<String> ids) async {
    if (ids.isEmpty) return;
    final batch = db.batch();
    for (final id in ids) {
      batch.delete('articles', where: 'id = ?', whereArgs: [id]);
    }
    await batch.commit(noResult: true);
  }

  Future<void> putSettings(Settings settings) async {
    await db.insert('settings', {
      'key': 'app',
      'value': jsonEncode(settings.toJson()),
    }, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<void> clearUserData() async {
    await db.transaction((txn) async {
      await txn.delete('articles');
      await txn.delete('feeds');
      await txn.delete('folders');
    });
  }

  Future<void> close() async {
    await _db?.close();
    _db = null;
  }
}
