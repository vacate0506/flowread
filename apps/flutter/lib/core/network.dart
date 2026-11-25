import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:charset/charset.dart';
import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';

import '../models.dart';

class FetchException implements Exception {
  FetchException(this.message);
  final String message;
  @override
  String toString() => message;
}

String? normalizeProxyUrl(String? value) {
  final raw = value?.trim();
  if (raw == null || raw.isEmpty) return null;
  final uri = Uri.tryParse(raw);
  if (uri == null || uri.host.isEmpty) return null;
  if (uri.scheme != 'http' && uri.scheme != 'https') return null;
  return uri.toString().replaceFirst(RegExp(r'/$'), '');
}

String? proxyForFeed(Settings settings, Feed? feed) {
  if (!settings.proxy.enabled) return null;
  return normalizeProxyUrl(settings.proxy.url);
}

String? proxyForAi(Settings settings) {
  if (!settings.proxy.enabled) return null;
  return normalizeProxyUrl(settings.proxy.url);
}

http.Client _client(String? proxy) {
  final httpClient = HttpClient()
    ..connectionTimeout = const Duration(seconds: 30)
    ..userAgent = 'FlowRead/0.1 (+https://github.com/flowread)';
  if (proxy != null) {
    final uri = Uri.parse(proxy);
    httpClient.findProxy = (target) =>
        'PROXY ${uri.host}:${uri.port == 0 ? (uri.scheme == 'https' ? 443 : 80) : uri.port}';
    if (uri.userInfo.isNotEmpty) {
      final parts = uri.userInfo.split(':');
      httpClient.authenticateProxy = (host, port, scheme, realm) async {
        final credentials = HttpClientBasicCredentials(
          parts[0],
          parts.length > 1 ? parts[1] : '',
        );
        httpClient.addProxyCredentials(host, port, realm ?? '', credentials);
        return true;
      };
    }
  }
  return IOClient(httpClient);
}

String decodeBody(List<int> bytes, String? contentType) {
  final match = RegExp(
    r'charset\s*=\s*["'
    "'"
    r']?([^;"'
    "'"
    r'\s]+)',
    caseSensitive: false,
  ).firstMatch(contentType ?? '');
  final name = match?.group(1);
  if (name != null) {
    try {
      final encoding = Charset.getByName(name);
      if (encoding != null) return encoding.decode(bytes);
    } catch (_) {}
  }
  try {
    return utf8.decode(bytes, allowMalformed: true);
  } catch (_) {
    return latin1.decode(bytes);
  }
}

class FetchedFeed {
  FetchedFeed({
    required this.body,
    this.etag,
    this.lastModified,
    this.contentType,
  });

  final String body;
  final String? etag;
  final String? lastModified;
  final String? contentType;
}

class NotModifiedException implements Exception {}

Future<FetchedFeed> fetchFeedUrl(
  String url, {
  String? proxy,
  String? etag,
  String? lastModified,
}) async {
  final client = _client(proxy);
  try {
    final request = http.Request('GET', Uri.parse(url))
      ..headers['Accept'] = 'application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml, */*'
      ..headers['Accept-Language'] = 'zh-CN,zh;q=0.9,en;q=0.8';
    if (etag != null) request.headers['If-None-Match'] = etag;
    if (lastModified != null) {
      request.headers['If-Modified-Since'] = lastModified;
    }
    final response = await client
        .send(request)
        .timeout(const Duration(seconds: 45));
    if (response.statusCode == 304) throw NotModifiedException();
    final bytes = await response.stream.toBytes().timeout(
      const Duration(seconds: 45),
    );
    if (bytes.length > 10 * 1024 * 1024) throw FetchException('订阅源内容超过 10MB');
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw FetchException('HTTP ${response.statusCode}');
    }
    final contentType = response.headers['content-type'];
    return FetchedFeed(
      body: decodeBody(bytes, contentType),
      etag: response.headers['etag'],
      lastModified: response.headers['last-modified'],
      contentType: contentType,
    );
  } finally {
    client.close();
  }
}

Future<String> fetchText(
  String url, {
  String? proxy,
  String accept = 'text/html,*/*',
}) async {
  final client = _client(proxy);
  try {
    final request = http.Request('GET', Uri.parse(url))
      ..headers['Accept'] = accept
      ..headers['Accept-Language'] = 'zh-CN,zh;q=0.9,en;q=0.8';
    final response = await client
        .send(request)
        .timeout(const Duration(seconds: 30));
    final bytes = await response.stream.toBytes().timeout(
      const Duration(seconds: 30),
    );
    if (bytes.length > 10 * 1024 * 1024) throw FetchException('页面内容过大');
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw FetchException('HTTP ${response.statusCode}');
    }
    return decodeBody(bytes, response.headers['content-type']);
  } finally {
    client.close();
  }
}

class AiException implements Exception {
  AiException(this.message);
  final String message;
  @override
  String toString() => message;
}

class AiStreamResult {
  AiStreamResult(this.completion, this.cancel);
  final Future<void> completion;
  final void Function() cancel;
}

AiStreamResult streamChat(
  AiConfig config, {
  required List<Map<String, String>> messages,
  String? proxy,
  required void Function(String delta) onDelta,
}) {
  final client = _client(proxy);
  var cancelled = false;

  Future<void> run() async {
    try {
      final uri = Uri.parse(
        '${config.baseUrl.replaceFirst(RegExp(r'/$'), '')}/chat/completions',
      );
      final request = http.Request('POST', uri)
        ..headers['Content-Type'] = 'application/json'
        ..headers['Accept'] = 'text/event-stream'
        ..body = jsonEncode({
          'model': config.model,
          'messages': messages,
          'stream': true,
          'temperature': config.temperature,
        });
      if (config.apiKey.isNotEmpty) {
        request.headers['Authorization'] = 'Bearer ${config.apiKey}';
      }
      final response = await client
          .send(request)
          .timeout(const Duration(seconds: 90));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        final body = await response.stream.bytesToString();
        throw AiException(
          'AI 请求失败（HTTP ${response.statusCode}）：${_short(body)}',
        );
      }
      var buffer = '';
      await for (final chunk in response.stream.transform(utf8.decoder)) {
        if (cancelled) break;
        buffer += chunk;
        final lines = buffer.split('\n');
        buffer = lines.removeLast();
        for (final rawLine in lines) {
          final line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          final data = line.substring(5).trim();
          if (data == '[DONE]') return;
          try {
            final payload = jsonDecode(data);
            final choices = payload is Map ? payload['choices'] : null;
            if (choices is List && choices.isNotEmpty && choices.first is Map) {
              final delta = (choices.first as Map)['delta'];
              final content = delta is Map ? delta['content'] : null;
              if (content is String && content.isNotEmpty) onDelta(content);
            }
          } catch (_) {
            // Ignore keep-alive lines and provider-specific metadata.
          }
        }
      }
    } catch (error) {
      if (cancelled) return;
      if (error is AiException) rethrow;
      if (error is TimeoutException) throw AiException('AI 请求超时');
      throw AiException(error.toString());
    } finally {
      client.close();
    }
  }

  return AiStreamResult(run(), () {
    cancelled = true;
    client.close();
  });
}

String _short(String body) =>
    body.length > 240 ? '${body.substring(0, 240)}…' : body;

Future<List<String>> fetchModels(AiConfig config, {String? proxy}) async {
  final client = _client(proxy);
  try {
    final uri = Uri.parse(
      '${config.baseUrl.replaceFirst(RegExp(r'/$'), '')}/models',
    );
    final request = http.Request('GET', uri)
      ..headers['Accept'] = 'application/json';
    if (config.apiKey.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer ${config.apiKey}';
    }
    final response = await client
        .send(request)
        .timeout(const Duration(seconds: 20));
    final body = await response.stream.bytesToString();
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw AiException('获取模型失败（HTTP ${response.statusCode}）');
    }
    final payload = jsonDecode(body);
    final list = payload is Map ? (payload['data'] ?? payload['models']) : null;
    if (list is! List) return [];
    final ids = <String>{};
    for (final entry in list) {
      if (entry is String) {
        ids.add(entry);
      } else if (entry is Map) {
        final id = entry['id'] ?? entry['name'] ?? entry['model'];
        if (id is String && id.trim().isNotEmpty) ids.add(id.trim());
      }
    }
    final sorted = ids.toList()..sort();
    return sorted;
  } finally {
    client.close();
  }
}

Future<void> testAiConnection(AiConfig config, {String? proxy}) async {
  final client = _client(proxy);
  try {
    final uri = Uri.parse(
      '${config.baseUrl.replaceFirst(RegExp(r'/$'), '')}/chat/completions',
    );
    final request = http.Request('POST', uri)
      ..headers['Content-Type'] = 'application/json'
      ..body = jsonEncode({
        'model': config.model,
        'messages': [
          {'role': 'user', 'content': 'Reply with OK.'},
        ],
        'max_tokens': 5,
      });
    if (config.apiKey.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer ${config.apiKey}';
    }
    final response = await client
        .send(request)
        .timeout(const Duration(seconds: 20));
    final body = await response.stream.bytesToString();
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw AiException('HTTP ${response.statusCode}：${_short(body)}');
    }
  } finally {
    client.close();
  }
}
