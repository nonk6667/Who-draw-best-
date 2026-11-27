import test from 'node:test';
import assert from 'node:assert/strict';
import { HistoryStack } from './historyStack';

test('HistoryStack supports push, undo, redo, and accurate step counts', () => {
  const stack = new HistoryStack<string>(10);
  stack.reset('blank');
  assert.equal(stack.canUndo(), false);
  assert.equal(stack.canRedo(), false);
  assert.equal(stack.undoCount(), 0);

  stack.push('stroke-1');
  stack.push('stroke-2');
  assert.equal(stack.current(), 'stroke-2');
  assert.equal(stack.canUndo(), true);
  assert.equal(stack.undoCount(), 2);

  assert.equal(stack.undo(), 'stroke-1');
  assert.equal(stack.undoCount(), 1);
  assert.equal(stack.canRedo(), true);
  assert.equal(stack.redoCount(), 1);

  assert.equal(stack.undo(), 'blank');
  assert.equal(stack.canUndo(), false);
  assert.equal(stack.undo(), null);

  assert.equal(stack.redo(), 'stroke-1');
  assert.equal(stack.redo(), 'stroke-2');
  assert.equal(stack.redo(), null);
});

test('HistoryStack truncates redo branch when a new stroke is pushed after undo', () => {
  const stack = new HistoryStack<string>(10);
  stack.reset('blank');
  stack.push('s1');
  stack.push('s2');
  stack.undo(); // back to s1
  stack.push('s3');

  assert.equal(stack.current(), 's3');
  assert.equal(stack.canRedo(), false);
  assert.equal(stack.undo(), 's1');
});

test('HistoryStack enforces maxEntries capacity without losing pointer consistency', () => {
  const stack = new HistoryStack<number>(4);
  stack.reset(0);
  stack.push(1);
  stack.push(2);
  stack.push(3);
  stack.push(4); // evicts 0 -> [1, 2, 3, 4]

  assert.equal(stack.current(), 4);
  assert.equal(stack.undoCount(), 3);
  assert.equal(stack.undo(), 3);
  assert.equal(stack.undo(), 2);
  assert.equal(stack.undo(), 1);
  assert.equal(stack.canUndo(), false);
});
