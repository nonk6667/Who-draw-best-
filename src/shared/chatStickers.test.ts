import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOBBY_CHAT_STICKERS,
  formatStickerToken,
  parseChatMessageContent,
} from './chatStickers';
import { appendChatMessage, createPlayer, createRoom } from './gameLogic';

test('all preset lobby stickers round-trip cleanly through token formatting and parsing', () => {
  assert.ok(LOBBY_CHAT_STICKERS.length >= 4);
  for (const sticker of LOBBY_CHAT_STICKERS) {
    const token = formatStickerToken(sticker.id);
    const parsed = parseChatMessageContent(token);
    assert.equal(parsed.kind, 'sticker');
    if (parsed.kind === 'sticker') {
      assert.equal(parsed.sticker.id, sticker.id);
      assert.equal(parsed.sticker.caption, sticker.caption);
    }
  }
});

test('unknown sticker tokens and regular chat messages fall back to plain text', () => {
  const unknown = parseChatMessageContent('[sticker:nonexistent]');
  assert.deepEqual(unknown, { kind: 'text', text: '[sticker:nonexistent]' });

  const regular = parseChatMessageContent('这把必进卢浮宫！');
  assert.deepEqual(regular, { kind: 'text', text: '这把必进卢浮宫！' });

  const padded = parseChatMessageContent('  [sticker:brush]  ');
  assert.equal(padded.kind, 'sticker');
  if (padded.kind === 'sticker') {
    assert.equal(padded.sticker.id, 'brush');
  }
});

test('appendChatMessage preserves preset sticker tokens across room chat sync', () => {
  const host = createPlayer({ id: 'p1', name: '灵魂画师', avatar: 'ink-cat', isHost: true });
  let room = createRoom({ code: 'ABCD', host });

  room = appendChatMessage(room, 'p1', formatStickerToken('laugh'), 1000);
  room = appendChatMessage(room, 'p1', '大家加油！', 2000);

  assert.equal(room.chat.length, 2);
  const firstParsed = parseChatMessageContent(room.chat[0].text);
  assert.equal(firstParsed.kind, 'sticker');
  if (firstParsed.kind === 'sticker') {
    assert.equal(firstParsed.sticker.id, 'laugh');
  }

  const secondParsed = parseChatMessageContent(room.chat[1].text);
  assert.deepEqual(secondParsed, { kind: 'text', text: '大家加油！' });
});
