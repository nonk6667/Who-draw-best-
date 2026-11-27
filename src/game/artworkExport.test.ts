import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrophyFilename,
  canSaveTrophyInStudio,
  sanitizeFilenamePart,
} from './artworkExport';

test('sanitizeFilenamePart strips unsafe filesystem characters and trims length', () => {
  assert.equal(sanitizeFilenamePart('A/B:C*?"<>|  D', 20), 'ABC_D');
  assert.equal(sanitizeFilenamePart('   ', 10), '灵感作品');
  assert.equal(sanitizeFilenamePart('超级无敌长的一段创作题目名称测试', 8), '超级无敌长的一段');
});

test('buildTrophyFilename creates readable PNG trophy filenames', () => {
  const filename = buildTrophyFilename({
    promptText: '在暴雨里坚持吃冰淇淋的霸总',
    playerName: '灵魂毕加索',
    round: 2,
  });
  assert.equal(filename.endsWith('.png'), true);
  assert.equal(filename.includes('第2轮'), true);
  assert.equal(filename.includes('灵魂毕加索'), true);
  assert.equal(/[\\/:*?"<>|]/.test(filename), false);
});

test('canSaveTrophyInStudio unlocks after countdown ends or once submitted', () => {
  assert.equal(canSaveTrophyInStudio({ secondsLeft: 30, hasSubmitted: false }), false);
  assert.equal(canSaveTrophyInStudio({ secondsLeft: 1, hasSubmitted: false }), false);
  assert.equal(canSaveTrophyInStudio({ secondsLeft: 0, hasSubmitted: false }), true);
  assert.equal(canSaveTrophyInStudio({ secondsLeft: 25, hasSubmitted: true }), true);
  assert.equal(canSaveTrophyInStudio({ secondsLeft: 0, hasSubmitted: true }), true);
});
