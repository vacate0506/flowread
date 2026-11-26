import 'dart:async';

import 'feed_parser.dart';
import 'network.dart';

/// Turns low-level fetch exceptions into short, actionable messages. The
/// strings are also localization keys, so English UI can translate them.
String feedErrorMessage(Object error) {
  if (error is TimeoutException) {
    return '连接超时，请检查网络或代理后重试';
  }
  if (error is FeedParseError) {
    return '订阅源内容格式无法解析';
  }
  if (error is FetchException) {
    final status = RegExp(r'HTTP\s+(\d{3})').firstMatch(error.message);
    if (status != null) {
      return _httpMessage(int.parse(status.group(1)!));
    }
    if (error.message.contains('10MB')) {
      return '订阅源内容过大，暂时无法更新';
    }
    return '订阅源暂时无法访问，请稍后重试';
  }
  final raw = error.toString();
  final stored = storedFeedErrorMessage(raw);
  if (stored != null && stored != raw) return stored;
  return '更新失败，请稍后重试';
}

/// Handles values already persisted in older databases as raw exception text.
String? storedFeedErrorMessage(String? raw) {
  if (raw == null || raw.trim().isEmpty) return null;
  if (raw.startsWith('TimeoutException')) {
    return '连接超时，请检查网络或代理后重试';
  }
  if (raw.contains('SocketException') ||
      raw.contains('ClientException') ||
      raw.contains('Failed host lookup') ||
      raw.contains('Connection refused') ||
      raw.contains('Connection closed')) {
    return '网络连接失败，请检查网络或代理设置';
  }
  if (raw.contains('XML 解析失败') ||
      raw.contains('FeedParseError') ||
      raw.contains('无法解析')) {
    return '订阅源内容格式无法解析';
  }
  final status = RegExp(r'HTTP\s+(\d{3})').firstMatch(raw);
  if (status != null) {
    return _httpMessage(int.parse(status.group(1)!));
  }
  if (raw.contains('10MB')) {
    return '订阅源内容过大，暂时无法更新';
  }
  return raw;
}

String _httpMessage(int status) {
  if (status == 401 || status == 403) {
    return '订阅源拒绝访问，请检查地址或权限';
  }
  if (status == 404 || status == 410) {
    return '订阅源地址不存在，请检查地址';
  }
  if (status >= 500) {
    return '订阅源服务器暂时不可用，请稍后重试';
  }
  return '订阅源接口返回错误，请检查地址';
}
