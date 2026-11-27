import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BONUS_TWISTS,
  PROMPT_PACKS,
  getBuiltInPackIds,
  getPackPromptCount,
  getPromptPool,
  getTotalBuiltInPromptCount,
  isValidPromptPackId,
  pickNextPrompt,
} from './prompts';

test('prompt library exposes 8 rich built-in packs totaling at least 200 unique prompts', () => {
  const builtInIds = getBuiltInPackIds();
  assert.equal(builtInIds.length, 8);
  assert.equal(PROMPT_PACKS.length, 9); // 8 built-in + custom

  const seenTexts = new Set<string>();
  let total = 0;
  for (const packId of builtInIds) {
    const pool = getPromptPool(packId);
    assert.ok(pool.length >= 24, `Expected >=24 prompts in pack ${packId}, got ${pool.length}`);
    assert.equal(getPackPromptCount(packId), pool.length);
    for (const item of pool) {
      assert.ok(item.text.trim().length > 0);
      assert.equal(seenTexts.has(item.text), false, `Duplicate prompt found: ${item.text}`);
      seenTexts.add(item.text);
    }
    total += pool.length;
  }

  assert.equal(getTotalBuiltInPromptCount(), total);
  assert.ok(total >= 200, `Expected >=200 total built-in prompts, got ${total}`);
  assert.ok(BONUS_TWISTS.length >= 16);
});

test('pickNextPrompt draws cleanly from newly added themed packs without repeats', () => {
  const newPacks = ['fantasy', 'animals', 'campus', 'retro'] as const;
  for (const packId of newPacks) {
    assert.equal(isValidPromptPackId(packId), true);
    const used: string[] = [];
    for (let i = 0; i < 5; i++) {
      const picked = pickNextPrompt(packId, used, [], () => 0.1 * i);
      assert.equal(picked.packId, packId);
      assert.equal(used.includes(picked.id), false);
      used.push(picked.id);
    }
  }
  assert.equal(isValidPromptPackId('nonexistent'), false);
});
