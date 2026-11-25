import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Small wrapper around the platform TTS engine. It speaks one article at a
/// time, chunked so very long reads do not hit engine limits.
class SpeechService extends ChangeNotifier {
  SpeechService() {
    _tts.setSpeechRate(0.48);
    _tts.setPitch(1.0);
    _tts.setVolume(1.0);
    _tts.setCompletionHandler(() {
      if (!_stopped && _queue.isNotEmpty) {
        final next = _queue.removeAt(0);
        _speak(next);
      } else {
        _finish();
      }
    });
    _tts.setCancelHandler(_finish);
    _tts.setErrorHandler((_) => _finish());
  }

  final FlutterTts _tts = FlutterTts();
  final List<String> _queue = [];
  String? _articleId;
  int _token = 0;
  bool _stopped = false;

  String? get speakingArticleId => _articleId;
  bool isSpeaking(String id) => _articleId == id;

  bool _isChinese(String text) => RegExp(r'[\u4e00-\u9fff]').hasMatch(text);

  Future<void> toggle(String articleId, String text) async {
    if (_articleId == articleId) {
      await stop();
      return;
    }
    await stop();
    final cleaned = text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (cleaned.isEmpty) return;
    _stopped = false;
    _articleId = articleId;
    _token++;
    final chunks = _chunk(cleaned);
    _queue
      ..clear()
      ..addAll(chunks.skip(1));
    notifyListeners();
    await _speak(chunks.first);
  }

  Future<void> _speak(String text) async {
    final token = _token;
    try {
      await _tts.setLanguage(_isChinese(text) ? 'zh-CN' : 'en-US');
      if (token != _token || _stopped) return;
      await _tts.speak(text);
    } catch (_) {
      _finish();
    }
  }

  List<String> _chunk(String text) {
    final chunks = <String>[];
    var start = 0;
    while (start < text.length) {
      var end = (start + 220).clamp(0, text.length);
      if (end < text.length) {
        final slice = text.substring(start, end);
        final stop = [
          slice.lastIndexOf('。'),
          slice.lastIndexOf('！'),
          slice.lastIndexOf('？'),
          slice.lastIndexOf('. '),
        ].reduce((a, b) => a > b ? a : b);
        if (stop > 80) end = start + stop + 1;
      }
      chunks.add(text.substring(start, end).trim());
      start = end;
    }
    return chunks.isEmpty ? [text] : chunks;
  }

  Future<void> stop() async {
    _stopped = true;
    _token++;
    _queue.clear();
    _articleId = null;
    try {
      await _tts.stop();
    } catch (_) {}
    notifyListeners();
  }

  void _finish() {
    if (_stopped) return;
    _stopped = true;
    _articleId = null;
    _queue.clear();
    notifyListeners();
  }

  @override
  void dispose() {
    unawaited(_tts.stop());
    super.dispose();
  }
}
