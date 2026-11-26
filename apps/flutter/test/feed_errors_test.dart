import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:flowread/core/feed_errors.dart';
import 'package:flowread/core/network.dart';

void main() {
  test('timeout gets a user-facing message', () {
    expect(
      feedErrorMessage(TimeoutException('Future not completed')),
      '连接超时，请检查网络或代理后重试',
    );
  });

  test('http errors keep the useful category without raw exception text', () {
    expect(feedErrorMessage(FetchException('HTTP 404')), '订阅源地址不存在，请检查地址');
    expect(feedErrorMessage(FetchException('HTTP 403')), '订阅源拒绝访问，请检查地址或权限');
    expect(feedErrorMessage(FetchException('HTTP 503')), '订阅源服务器暂时不可用，请稍后重试');
  });

  test('legacy persisted exception text is converted for display', () {
    expect(
      storedFeedErrorMessage(
        'TimeoutException after 0:00:45.000000: Future not completed',
      ),
      '连接超时，请检查网络或代理后重试',
    );
    expect(
      storedFeedErrorMessage('SocketException: Failed host lookup'),
      '网络连接失败，请检查网络或代理设置',
    );
  });

  test('unknown errors fall back to a short message', () {
    expect(feedErrorMessage(StateError('bad state')), '更新失败，请稍后重试');
  });
}
