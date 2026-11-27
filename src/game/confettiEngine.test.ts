import test from 'node:test';
import assert from 'node:assert/strict';
import { ConfettiFireworksEngine } from './confettiEngine';

test('spawnCannon activates requested particles within pool capacity', () => {
  const engine = new ConfettiFireworksEngine(100);
  engine.spawnCannon(40, 860, -Math.PI / 3, 40, () => 0.5);
  assert.equal(engine.activeCount, 40);

  const first = engine.pool[0];
  assert.equal(first.active, true);
  assert.ok(first.vy < 0, 'cannon particles must launch upward');
});

test('spawnFirework creates radial burst and particles expire cleanly over time', () => {
  const engine = new ConfettiFireworksEngine(120);
  engine.spawnFirework(720, 260, 36, () => 0.4);
  assert.equal(engine.activeCount, 36);

  // Step forward 0.2s (in 0.04s clamped increments) -> still alive and spreading
  for (let i = 0; i < 5; i++) {
    engine.step(0.04, 900);
  }
  assert.ok(engine.activeCount > 0);

  // Step forward 5 seconds total -> all particles expire
  for (let i = 0; i < 120; i++) {
    engine.step(0.05, 900);
  }
  assert.equal(engine.activeCount, 0);
});

test('ring buffer safely recycles slots when spawning beyond capacity', () => {
  const engine = new ConfettiFireworksEngine(30);
  engine.spawnFirework(500, 200, 50, () => 0.3);
  assert.equal(engine.activeCount, 30);
});
