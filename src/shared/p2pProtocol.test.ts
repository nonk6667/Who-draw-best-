import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeP2PMessage, P2PReassembler, REASSEMBLY_TIMEOUT_MS, STEAM_PACKET_BYTES } from './p2pProtocol';

const image = 'data:image/png;base64,' + 'A'.repeat(400_000);
const request = {
  kind: 'req', reqId: 'art-1', event: 'game:submitDrawing',
  payload: { dataUrl: image, strokeCount: 12, caption: '灵魂画作🖌️' },
} as const;

test('fragments a 400 KB DataURL and restores UTF-8 packets received out of order', () => {
  const packets = encodeP2PMessage(request, 'message-1');
  assert.ok(packets.length > 8);
  assert.ok(packets.every(packet => packet.byteLength <= STEAM_PACKET_BYTES));
  const decoder = new P2PReassembler();
  assert.equal(decoder.receive('peer-A', packets.at(-1)!, 0), undefined);
  assert.equal(decoder.receive('peer-A', packets.at(-1)!, 1), undefined);
  assert.equal(decoder.receive('peer-B', packets[0], 1), undefined);
  for (const packet of packets.slice(1, -1).reverse()) assert.equal(decoder.receive('peer-A', packet, 2), undefined);
  assert.deepEqual(decoder.receive('peer-A', packets[0], 3), request);
  assert.equal(decoder.pendingCount, 1);
  decoder.clear('peer-B');
  assert.equal(decoder.pendingCount, 0);
});

test('expires incomplete messages and can reuse the recovered buffer', () => {
  const packets = encodeP2PMessage(request, 'message-retry');
  const decoder = new P2PReassembler();
  decoder.receive('peer', packets[0], 0);
  decoder.expire(REASSEMBLY_TIMEOUT_MS);
  assert.equal(decoder.pendingCount, 0);
  let result;
  for (const packet of packets) result = decoder.receive('peer', packet, REASSEMBLY_TIMEOUT_MS + 1);
  assert.deepEqual(result, request);
  assert.equal(decoder.pendingCount, 0);
});

test('validates unfragmented events, malformed packets and sender limits', () => {
  const decoder = new P2PReassembler();
  const event = { kind: 'event', event: 'room:state', payload: { note: '你好' } } as const;
  const [small] = encodeP2PMessage(event, 'small');
  assert.deepEqual(decoder.receive('peer', small, 0), event);
  assert.equal(decoder.receive('peer', new Uint8Array(STEAM_PACKET_BYTES + 1), 0), undefined);
  assert.equal(decoder.receive('peer', new TextEncoder().encode('{bad'), 0), undefined);
  for (let i = 0; i < 8; i++) decoder.receive('peer', encodeP2PMessage(request, `pending-${i}`)[0], i);
  assert.equal(decoder.pendingCount, 4);
});
