import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDesktopPlatform,
  getShortcutLabels,
  resolveSocketServerUrl,
} from './desktopBridge';

test('resolveSocketServerUrl prioritizes runtime override over env and strips trailing slashes', () => {
  assert.equal(
    resolveSocketServerUrl({
      runtimeUrl: 'https://play.niubidraw.com///',
      envUrl: 'https://backup.niubidraw.com',
    }),
    'https://play.niubidraw.com'
  );

  assert.equal(
    resolveSocketServerUrl({
      runtimeUrl: '',
      envUrl: 'https://game.example.com/',
    }),
    'https://game.example.com'
  );

  assert.equal(resolveSocketServerUrl({ runtimeUrl: 'invalid-url', envUrl: '' }), undefined);
  assert.equal(resolveSocketServerUrl({}), undefined);
});

test('detectDesktopPlatform and shortcut labels handle macOS and Windows accurately', () => {
  assert.equal(detectDesktopPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)'), 'macos');
  assert.equal(detectDesktopPlatform('', 'darwin'), 'macos');
  assert.equal(detectDesktopPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'windows');
  assert.equal(detectDesktopPlatform('', 'win32'), 'windows');

  assert.deepEqual(getShortcutLabels('macos'), { undo: '⌘Z', redo: '⇧⌘Z' });
  assert.deepEqual(getShortcutLabels('windows'), { undo: 'Ctrl+Z', redo: 'Ctrl+Y' });
});
