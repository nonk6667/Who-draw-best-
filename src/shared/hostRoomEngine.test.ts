import assert from 'node:assert/strict';
import test from 'node:test';
import { DRAWING_TIMEUP_GRACE_MS, HostRoomEngine, type RoomRequest } from './hostRoomEngine';
import type { ReactionStampEvent, RoomState } from './types';
import { REACTION_STAMPS } from './types';

const host = { playerId: '101', name: '墨汁猫', avatar: 'ink-cat' } as const;
const guest = { playerId: '102', name: '铅笔汪', avatar: 'angry-pencil' } as const;
const artwork = 'data:image/webp;base64,AAAA';

function fixture() {
  let now = 10;
  let room: RoomState;
  let reaction: ReactionStampEvent | undefined;
  const engine = new HostRoomEngine(notice => {
    if (notice.event === 'room:state') room = notice.payload;
    if (notice.event === 'game:reaction') reaction = notice.payload;
  }, () => now);
  const run = (peer: string, request: RoomRequest) => engine.dispatch(peer, request);
  const time = (newTime: number) => { now = newTime; engine.tick(now); };
  const jump = () => { assert.notEqual(room.phaseEndsAt, null); time(room.phaseEndsAt!); };
  const create = (totalRounds = 1) => {
    assert.equal(run(host.playerId, { event: 'room:create', payload: { ...host, settings: { totalRounds } } }).ok, true);
    assert.equal(run(guest.playerId, { event: 'room:join', payload: { ...guest, roomCode: room.code } }).ok, true);
  };
  const start = () => {
    assert.equal(run(guest.playerId, { event: 'room:ready', payload: undefined }).ok, true);
    assert.equal(run(host.playerId, { event: 'game:start', payload: undefined }).ok, true);
    assert.equal(room.phase, 'PROMPT_REVEAL');
    jump();
    assert.equal(room.phase, 'DRAWING');
  };
  return { engine, run, time, jump, create, start, get now() { return now; }, get room() { return room; }, get reaction() { return reaction; } };
}

test('two players complete two rounds, chat, react, rematch and leave', () => {
  const match = fixture();
  const { engine, run, time, jump } = match;
  match.create(2);
  assert.equal(engine.publicRooms()[0].playerCount, 2);
  assert.equal(run(guest.playerId, { event: 'room:settings', payload: { totalRounds: 3 } }).ok, false);
  assert.equal(run(guest.playerId, { event: 'room:chat', payload: '准备开画' }).ok, true);
  assert.equal(match.room.chat[0].text, '准备开画');
  assert.equal(run(guest.playerId, { event: 'game:reaction', payload: REACTION_STAMPS[0].id }).ok, true);
  assert.equal(match.reaction?.senderId, guest.playerId);
  match.start();

  for (let round = 1; round <= 2; round++) {
    assert.equal(match.room.currentRound, round);
    for (const player of [host, guest]) {
      assert.equal(run(player.playerId, { event: 'game:submitDrawing', payload: { dataUrl: artwork, strokeCount: 4 } }).ok, true);
    }
    assert.equal(match.room.phase, 'VOTING');
    for (let i = 0; i < 2; i++) {
      const target = match.room.showcaseOrder[match.room.showcaseIndex];
      const voter = target === host.playerId ? guest.playerId : host.playerId;
      assert.equal(run(target, { event: 'game:vote', payload: { targetPlayerId: target, stars: 5 } }).ok, false);
      assert.equal(run(voter, { event: 'game:vote', payload: { targetPlayerId: target, stars: 5 } }).ok, true);
      time(match.now + 900);
    }
    assert.equal(match.room.phase, 'ROUND_RESULTS');
    assert.equal(match.room.roundHistory[round - 1].results.length, 2);
    jump();
    if (round === 1) {
      assert.equal(match.room.phase, 'PROMPT_REVEAL');
      jump();
    }
  }

  assert.equal(match.room.phase, 'FINAL_PODIUM');
  assert.equal(run(host.playerId, { event: 'game:rematch', payload: undefined }).ok, true);
  assert.equal(match.room.phase, 'LOBBY');
  assert.equal(match.room.roundHistory.length, 0);
  // A Steam-hosted room ends atomically when its owner exits.
  engine.closeRoom(match.room.code);
  assert.equal(engine.size, 0);
  assert.equal(engine.roomCode(host.playerId), undefined);
  assert.equal(engine.roomCode(guest.playerId), undefined);
});

test('keeps the eight-second trophy grace and accepts a late full autosave', () => {
  const match = fixture();
  match.create();
  match.start();
  assert.equal(match.run(guest.playerId, { event: 'game:draftSync', payload: { dataUrl: artwork, strokeCount: 6 } }).ok, true);
  match.jump();
  assert.equal(match.room.phase, 'DRAWING');
  assert.equal(match.room.drawings[guest.playerId].isAutoSubmitted, true);
  const lateImage = 'data:image/webp;base64,BBBB';
  assert.equal(match.run(guest.playerId, { event: 'game:draftSync', payload: { dataUrl: lateImage, strokeCount: 6 } }).ok, true);
  assert.equal(match.room.drawings[guest.playerId].dataUrl, lateImage);
  match.time(match.now + DRAWING_TIMEUP_GRACE_MS - 1);
  assert.equal(match.room.phase, 'DRAWING');
  match.time(match.now + 1);
  assert.equal(match.room.phase, 'VOTING');
});

test('Socket.IO disconnection permits a rejoin and purges an empty room after 15 seconds', () => {
  const match = fixture();
  match.create();
  match.engine.disconnect(guest.playerId);
  assert.equal(match.room.players.find(player => player.id === guest.playerId)?.connected, false);
  assert.equal(match.run('new-socket', { event: 'room:join', payload: { ...guest, roomCode: match.room.code } }).ok, true);
  match.engine.disconnect(host.playerId);
  assert.equal(match.room.players.find(player => player.id === guest.playerId)?.isHost, true);
  match.engine.disconnect('new-socket');
  match.time(match.now + 14999);
  assert.equal(match.engine.size, 1);
  match.time(match.now + 1);
  assert.equal(match.engine.size, 0);
});
