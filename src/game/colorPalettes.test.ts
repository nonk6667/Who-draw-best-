import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_PALETTE_PRESETS,
  addRecentCustomColor,
  getPaletteById,
  normalizeHexColor,
} from './colorPalettes';

test('COLOR_PALETTE_PRESETS defines 5 rich palettes with valid uppercase hex swatches', () => {
  assert.equal(COLOR_PALETTE_PRESETS.length, 5);
  for (const palette of COLOR_PALETTE_PRESETS) {
    assert.ok(palette.swatches.length >= 16, `Expected >=16 swatches in ${palette.id}`);
    assert.equal(getPaletteById(palette.id).id, palette.id);
    for (const swatch of palette.swatches) {
      assert.equal(normalizeHexColor(swatch.hex), swatch.hex);
      assert.ok(swatch.name.trim().length > 0);
    }
  }
});

test('normalizeHexColor handles 3-digit, 6-digit, missing hash, and rejects invalid strings', () => {
  assert.equal(normalizeHexColor('#ff1493'), '#FF1493');
  assert.equal(normalizeHexColor('2eb5ff'), '#2EB5FF');
  assert.equal(normalizeHexColor('#f0a'), '#FF00AA');
  assert.equal(normalizeHexColor('abc'), '#AABBCC');
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('not-a-color'), null);
});

test('addRecentCustomColor deduplicates case-insensitively and enforces maxCount', () => {
  let list: string[] = [];
  list = addRecentCustomColor(list, '#ff1493', 3);
  list = addRecentCustomColor(list, '#00ff87', 3);
  list = addRecentCustomColor(list, '#ffe600', 3);
  assert.deepEqual(list, ['#FFE600', '#00FF87', '#FF1493']);

  // Moving an existing color to the front deduplicates cleanly
  list = addRecentCustomColor(list, 'ff1493', 3);
  assert.deepEqual(list, ['#FF1493', '#FFE600', '#00FF87']);

  // Adding a fourth evicts the oldest
  list = addRecentCustomColor(list, '#3a86ff', 3);
  assert.deepEqual(list, ['#3A86FF', '#FF1493', '#FFE600']);

  // Invalid color leaves list unchanged
  assert.deepEqual(addRecentCustomColor(list, 'zzzzzz', 3), list);
});
