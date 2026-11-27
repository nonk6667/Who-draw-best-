import test from 'node:test';
import assert from 'node:assert/strict';
import { floodFillPixels, hexToRgba, mirrorPointX } from './canvasUtils';

test('hexToRgba parses 6-digit and 3-digit hex codes accurately', () => {
  assert.deepEqual(hexToRgba('#E6392E'), { r: 230, g: 57, b: 46, a: 255 });
  assert.deepEqual(hexToRgba('#0f8', 128), { r: 0, g: 255, b: 136, a: 128 });
});

test('mirrorPointX flips X coordinate symmetrically around canvas center', () => {
  assert.deepEqual(mirrorPointX({ x: 100, y: 250 }, 960), { x: 860, y: 250 });
});

test('floodFillPixels fills interior of bounded box without leaking past border', () => {
  // Create 5x5 white canvas with a black 1px border around center 3x3
  const w = 5;
  const h = 5;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const isWall = x === 1 || x === 3 || y === 1 || y === 3;
      const isOuter = x === 0 || x === 4 || y === 0 || y === 4;
      const v = isWall && !isOuter ? 0 : 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }

  // Fill center pixel (2,2) with vermilion red
  const changed = floodFillPixels(data, w, h, 2, 2, { r: 230, g: 57, b: 46, a: 255 }, 10);
  assert.equal(changed, true);

  // Center (2,2) is red
  const centerIdx = (2 * w + 2) * 4;
  assert.equal(data[centerIdx], 230);
  assert.equal(data[centerIdx + 1], 57);

  // Wall (1,2) stays black
  const wallIdx = (2 * w + 1) * 4;
  assert.equal(data[wallIdx], 0);

  // Outer pixel (0,0) stays white (no leak)
  assert.equal(data[0], 255);
  assert.equal(data[1], 255);
});
