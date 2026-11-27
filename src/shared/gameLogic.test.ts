import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPlayerToRoom,
  advanceShowcaseOrFinishRound,
  beginDrawingPhase,
  castVote,
  createPlayer,
  createRoom,
  finalizeMatch,
  generateRoomCode,
  getSortedLeaderboard,
  removePlayerFromRoom,
  resetRoomForRematch,
  startMatchOrNextRound,
  startVotingPhase,
  submitDrawing,
  togglePlayerReady,
  updateRoomSettings,
} from './gameLogic';

test('generateRoomCode produces unique 4-char unambiguous codes', () => {
  const existing = new Set(['ABCD']);
  const code = generateRoomCode(existing, () => 0.15);
  assert.equal(code.length, 4);
  assert.notEqual(code, 'ABCD');
  assert.doesNotMatch(code, /[01OI]/);
});

test('room lifecycle: create, join idempotently, host transfer on leave', () => {
  const host = createPlayer({ id: 'p1', name: '画神阿强', avatar: 'ink-cat', isHost: true, nowMs: 100 });
  let room = createRoom({ code: 'K7M2', host, nowMs: 100 });
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].isHost, true);

  const joinRes = addPlayerToRoom(room, { id: 'p2', name: '抽象大师', avatar: 'angry-pencil' }, 200);
  assert.equal(joinRes.ok, true);
  if (!joinRes.ok) return;
  room = joinRes.room;
  assert.equal(room.players.length, 2);

  // Duplicate join by same playerId should be idempotent (rejoin)
  const rejoinRes = addPlayerToRoom(room, { id: 'p2', name: '抽象大师Pro', avatar: 'angry-pencil' }, 300);
  assert.equal(rejoinRes.ok, true);
  if (!rejoinRes.ok) return;
  assert.equal(rejoinRes.rejoined, true);
  assert.equal(rejoinRes.room.players.length, 2);
  assert.equal(rejoinRes.room.players[1].name, '抽象大师Pro');

  // Toggle ready for guest
  room = togglePlayerReady(rejoinRes.room, 'p2');
  assert.equal(room.players[1].isReady, true);

  // Host leaves in lobby -> p2 becomes host
  room = removePlayerFromRoom(room, 'p1', true);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].id, 'p2');
  assert.equal(room.players[0].isHost, true);
});

test('settings validation restricts edits to host in lobby', () => {
  const host = createPlayer({ id: 'p1', name: '房主', avatar: 'ink-cat', isHost: true });
  let room = createRoom({ code: 'B2C3', host });
  const joined = addPlayerToRoom(room, { id: 'p2', name: '路人', avatar: 'salty-fish' });
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  room = joined.room;

  const guestAttempt = updateRoomSettings(room, 'p2', { totalRounds: 5 });
  assert.equal(guestAttempt.ok, false);

  const hostAttempt = updateRoomSettings(room, 'p1', {
    totalRounds: 2,
    drawDurationSec: 45,
    packId: 'custom',
    customPrompts: ['骑着猫的狗', '   ', '会飞的煎饼'],
  });
  assert.equal(hostAttempt.ok, true);
  if (!hostAttempt.ok) return;
  assert.equal(hostAttempt.room.settings.totalRounds, 2);
  assert.equal(hostAttempt.room.settings.drawDurationSec, 45);
  assert.deepEqual(hostAttempt.room.settings.customPrompts, ['骑着猫的狗', '会飞的煎饼']);
});

test('full 2-player round flow: prompt -> draw -> submit -> vote -> score -> podium -> rematch', () => {
  const host = createPlayer({ id: 'p1', name: '阿强', avatar: 'ink-cat', isHost: true, nowMs: 1000 });
  let room = createRoom({
    code: 'TEST',
    host,
    settings: { totalRounds: 1, drawDurationSec: 60 },
    nowMs: 1000,
  });
  const j = addPlayerToRoom(room, { id: 'p2', name: '小红', avatar: 'pixel-goose' }, 1100);
  assert.equal(j.ok, true);
  if (!j.ok) return;
  room = j.room;

  // Start round 1 -> PROMPT_REVEAL
  const started = startMatchOrNextRound(room, 2000, () => 0.1);
  assert.equal(started.ok, true);
  if (!started.ok) return;
  room = started.room;
  assert.equal(room.phase, 'PROMPT_REVEAL');
  assert.equal(room.currentRound, 1);
  assert.ok(room.currentPrompt);

  // Transition to DRAWING
  room = beginDrawingPhase(room, 5200);
  assert.equal(room.phase, 'DRAWING');
  assert.equal(room.phaseEndsAt, 65200);

  // p1 submits early
  const sub1 = submitDrawing(
    room,
    { playerId: 'p1', dataUrl: 'data:image/png;base64,AAA', strokeCount: 14 },
    15000
  );
  room = sub1.room;
  assert.equal(sub1.allSubmitted, false);

  // p2 submits
  const sub2 = submitDrawing(
    room,
    { playerId: 'p2', dataUrl: 'data:image/png;base64,BBB', strokeCount: 8 },
    25000
  );
  room = sub2.room;
  assert.equal(sub2.allSubmitted, true);

  // Start voting with deterministic order
  room = startVotingPhase(room, 26000, () => 0);
  assert.equal(room.phase, 'VOTING');
  assert.equal(room.showcaseOrder.length, 2);

  const firstTarget = room.showcaseOrder[0];
  const firstVoter = firstTarget === 'p1' ? 'p2' : 'p1';

  // Self-vote must fail in multi-player room
  const selfVote = castVote(room, firstTarget, firstTarget, 5);
  assert.equal(selfVote.ok, false);

  // Opponent votes 5 stars on firstTarget
  const vote1 = castVote(room, firstVoter, firstTarget, 5);
  assert.equal(vote1.ok, true);
  if (!vote1.ok) return;
  assert.equal(vote1.allVotedForCurrent, true);
  room = advanceShowcaseOrFinishRound(vote1.room, 30000);
  assert.equal(room.phase, 'VOTING');
  assert.equal(room.showcaseIndex, 1);

  // Second artwork gets 3 stars
  const secondTarget = room.showcaseOrder[1];
  const secondVoter = secondTarget === 'p1' ? 'p2' : 'p1';
  const vote2 = castVote(room, secondVoter, secondTarget, 3);
  assert.equal(vote2.ok, true);
  if (!vote2.ok) return;
  room = advanceShowcaseOrFinishRound(vote2.room, 35000);

  assert.equal(room.phase, 'ROUND_RESULTS');
  assert.equal(room.roundHistory.length, 1);

  const leaderboard = getSortedLeaderboard(room.players);
  assert.equal(leaderboard[0].id, firstTarget);
  assert.ok(leaderboard[0].totalScore > leaderboard[1].totalScore);
  assert.equal(leaderboard[0].fiveStarCount, 1);

  // Finalize to podium
  room = finalizeMatch(room, 40000);
  assert.equal(room.phase, 'FINAL_PODIUM');
  assert.ok(room.awards.length >= 2);

  // Rematch resets cleanly while preserving players & host
  room = resetRoomForRematch(room, 50000);
  assert.equal(room.phase, 'LOBBY');
  assert.equal(room.players.length, 2);
  assert.equal(room.players[0].totalScore, 0);
  assert.equal(room.roundHistory.length, 0);
});
