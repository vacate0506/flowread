import 'package:flutter/material.dart' hide Text;

import '../l10n/localized_text.dart';

import 'package:provider/provider.dart';

import '../core/app_state.dart';
import '../models.dart';
import 'theme.dart';
import 'widgets.dart';

Future<void> showAddFeedDialog(BuildContext context, {String? folderId}) async {
  final state = context.read<AppState>();
  await showDialog<void>(
    context: context,
    builder: (context) => _FeedDialog(
      title: '添加订阅',
      initialUrl: '',
      initialFolderId: folderId,
      onSubmit: (url, title, folder, useProxy) async {
        final feed = await state.addFeed(
          url,
          folderId: folder,
          useProxy: useProxy,
        );
        state.selectFeed(feed.id);
      },
    ),
  );
}

Future<void> showEditFeedDialog(BuildContext context, Feed feed) async {
  final state = context.read<AppState>();
  await showDialog<void>(
    context: context,
    builder: (context) => _FeedDialog(
      title: '编辑订阅',
      initialUrl: feed.url,
      initialTitle: feed.title,
      initialFolderId: feed.folderId,
      initialUseProxy: feed.useProxy,
      isEdit: true,
      onSubmit: (url, title, folder, useProxy) async {
        await state.editFeed(
          feed.id,
          title: title,
          url: url,
          folderId: folder,
          useProxy: useProxy,
        );
      },
    ),
  );
}

class _FeedDialog extends StatefulWidget {
  const _FeedDialog({
    required this.title,
    required this.initialUrl,
    required this.onSubmit,
    this.initialTitle = '',
    this.initialFolderId,
    this.initialUseProxy = false,
    this.isEdit = false,
  });

  final String title;
  final String initialUrl;
  final String initialTitle;
  final String? initialFolderId;
  final bool initialUseProxy;
  final bool isEdit;
  final Future<void> Function(
    String url,
    String title,
    String? folder,
    bool useProxy,
  )
  onSubmit;

  @override
  State<_FeedDialog> createState() => _FeedDialogState();
}

class _FeedDialogState extends State<_FeedDialog> {
  late final TextEditingController _url = TextEditingController(
    text: widget.initialUrl,
  );
  late final TextEditingController _title = TextEditingController(
    text: widget.initialTitle,
  );
  late String _folderId = widget.initialFolderId ?? '';
  late final bool _useProxy = widget.initialUseProxy;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _url.dispose();
    _title.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final url = _url.text.trim();
    if (url.isEmpty) {
      setState(() => _error = '请输入订阅链接');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onSubmit(
        url,
        _title.text.trim(),
        _folderId.isEmpty ? null : _folderId,
        _useProxy,
      );
      if (mounted) Navigator.of(context).pop();
    } catch (exception) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = exception.toString();
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    return AlertDialog(
      backgroundColor: paperOf(context),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(3),
        side: BorderSide(color: lineOf(context)),
      ),
      titlePadding: const EdgeInsets.fromLTRB(22, 20, 12, 0),
      contentPadding: const EdgeInsets.fromLTRB(22, 16, 22, 8),
      actionsPadding: const EdgeInsets.fromLTRB(16, 8, 18, 16),
      title: Row(
        children: [
          Expanded(
            child: Text(
              widget.title,
              style: serifStyle(
                size: 21,
                weight: FontWeight.w600,
                color: inkOf(context),
              ),
            ),
          ),
          AppIconButton(
            icon: Icons.close_rounded,
            tooltip: '关闭',
            onPressed: _busy ? null : () => Navigator.pop(context),
          ),
        ],
      ),
      content: SizedBox(
        width: 430,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: _url,
              autofocus: !widget.isEdit,
              enabled: !_busy,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(
                labelText: '订阅链接',
                hintText: 'https://example.com/feed.xml',
                prefixIcon: Icon(Icons.link_rounded, size: 17),
              ),
              onSubmitted: (_) => _busy ? null : _submit(),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _title,
              enabled: !_busy,
              decoration: const InputDecoration(
                labelText: '显示名称（可选）',
                hintText: '留空则使用订阅源标题',
                prefixIcon: Icon(Icons.title_rounded, size: 17),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _folderId,
              decoration: const InputDecoration(
                labelText: '分组',
                prefixIcon: Icon(Icons.folder_outlined, size: 17),
              ),
              items: [
                const DropdownMenuItem(value: '', child: Text('未分类')),
                for (final folder in state.folders)
                  DropdownMenuItem(value: folder.id, child: Text(folder.name)),
              ],
              onChanged: _busy
                  ? null
                  : (value) => setState(() => _folderId = value ?? ''),
            ),
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(top: 6),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: flowDanger.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(2),
                  border: Border.all(color: flowDanger.withValues(alpha: 0.25)),
                ),
                child: SelectableText(
                  _error!,
                  style: const TextStyle(
                    fontSize: 14,
                    color: flowDanger,
                    height: 1.5,
                  ),
                ),
              ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.pop(context),
          child: const Text('取消'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: _busy
              ? SizedBox(
                  width: 15,
                  height: 15,
                  child: const CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : Text(widget.isEdit ? '保存' : '添加'),
        ),
      ],
    );
  }
}

Future<void> showMoveFeedDialog(BuildContext context, Feed feed) async {
  final state = context.read<AppState>();
  final folderId = await showDialog<String>(
    context: context,
    builder: (context) => SimpleDialog(
      backgroundColor: paperOf(context),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(3),
        side: BorderSide(color: lineOf(context)),
      ),
      title: Text(
        '移动到分组',
        style: serifStyle(
          size: 21,
          weight: FontWeight.w600,
          color: inkOf(context),
        ),
      ),
      children: [
        for (final folder in state.folders)
          SimpleDialogOption(
            onPressed: () => Navigator.pop(context, folder.id),
            child: Row(
              children: [
                Icon(
                  feed.folderId == folder.id
                      ? Icons.radio_button_checked_rounded
                      : Icons.radio_button_unchecked_rounded,
                  size: 17,
                  color: feed.folderId == folder.id
                      ? flowOrange
                      : mutedOf(context),
                ),
                const SizedBox(width: 10),
                Text(folder.name),
              ],
            ),
          ),
        SimpleDialogOption(
          onPressed: () => Navigator.pop(context, ''),
          child: Row(
            children: [
              Icon(
                feed.folderId == null
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_unchecked_rounded,
                size: 17,
                color: feed.folderId == null ? flowOrange : mutedOf(context),
              ),
              const SizedBox(width: 10),
              const Text('未分类'),
            ],
          ),
        ),
      ],
    ),
  );
  if (folderId == null) return;
  await state.moveFeed(feed.id, folderId.isEmpty ? null : folderId);
}
