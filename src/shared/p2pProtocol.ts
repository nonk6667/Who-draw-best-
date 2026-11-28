export const STEAM_PACKET_BYTES = 48_000;
const CHUNK_BYTES = 35_000; // Base64 plus the fragment envelope stays below the packet limit.
const MAX_MESSAGE_BYTES = 12_000_000;
const MAX_FRAGMENTS = Math.ceil(MAX_MESSAGE_BYTES / CHUNK_BYTES);
const MAX_PENDING_BYTES = 16_000_000;
const MAX_PENDING_PER_SENDER = 4;
export const REASSEMBLY_TIMEOUT_MS = 15_000;
export const MAX_ARTWORK_DATA_URL_BYTES = 250_000;

export type P2PMessage = {
  kind: 'req' | 'res' | 'event';
  reqId?: string;
  lobbyId?: string;
  event: string;
  payload?: unknown;
};

type Fragment = { msgId: string; index: number; total: number; chunk: string };
type Incoming = { expiresAt: number; parts: Map<number, Uint8Array>; total: number; bytes: number };
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const validKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9:_-]{1,80}$/.test(value);

function isMessage(value: unknown): value is P2PMessage {
  if (!value || typeof value !== 'object') return false;
  const item = value as P2PMessage;
  return validKey(item.event) && (item.lobbyId === undefined || validKey(item.lobbyId)) && (
    item.kind === 'event' || ((item.kind === 'req' || item.kind === 'res') && validKey(item.reqId))
  );
}

function isFragment(value: unknown): value is Fragment {
  if (!value || typeof value !== 'object') return false;
  const item = value as Fragment;
  return validKey(item.msgId) && Number.isInteger(item.index) && Number.isInteger(item.total)
    && item.total >= 2 && item.total <= MAX_FRAGMENTS && item.index >= 0 && item.index < item.total
    && typeof item.chunk === 'string' && item.chunk.length > 0 && item.chunk.length <= Math.ceil(CHUNK_BYTES / 3) * 4;
}

export function encodeP2PMessage(message: P2PMessage, msgId: string): Uint8Array[] {
  if (!isMessage(message) || !validKey(msgId)) throw new TypeError('无效的 Steam 联机消息');
  const bytes = encoder.encode(JSON.stringify(message));
  if (bytes.byteLength <= STEAM_PACKET_BYTES) return [bytes];
  if (bytes.byteLength > MAX_MESSAGE_BYTES) throw new RangeError('Steam 联机消息过大');

  const total = Math.ceil(bytes.byteLength / CHUNK_BYTES);
  return Array.from({ length: total }, (_, index) => {
    const part = bytes.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES);
    const fragment: Fragment = { msgId, index, total, chunk: btoa(String.fromCharCode(...part)) };
    return encoder.encode(JSON.stringify(fragment));
  });
}

export class P2PReassembler {
  private readonly senders = new Map<string, Map<string, Incoming>>();
  private bufferedBytes = 0;

  expire(now = Date.now()) {
    for (const [sender, messages] of this.senders) {
      for (const [id, incoming] of messages) {
        if (incoming.expiresAt <= now) this.remove(sender, id, incoming);
      }
    }
  }

  get pendingCount() {
    return Array.from(this.senders.values()).reduce((count, messages) => count + messages.size, 0);
  }

  clear(sender?: string) {
    if (sender === undefined) {
      this.senders.clear();
      this.bufferedBytes = 0;
    } else {
      for (const [id, incoming] of this.senders.get(sender) ?? []) this.remove(sender, id, incoming);
    }
  }

  private remove(sender: string, id: string, incoming: Incoming) {
    const messages = this.senders.get(sender);
    messages?.delete(id);
    if (messages?.size === 0) this.senders.delete(sender);
    this.bufferedBytes -= incoming.bytes;
  }

  receive(sender: string, packet: Uint8Array, now = Date.now()): P2PMessage | undefined {
    if (packet.byteLength === 0 || packet.byteLength > STEAM_PACKET_BYTES) return;
    this.expire(now);

    try {
      const parsed: unknown = JSON.parse(decoder.decode(packet));
      if (isMessage(parsed)) return parsed;
      if (!isFragment(parsed)) return;

      const messages = this.senders.get(sender) ?? new Map<string, Incoming>();
      const previous = messages.get(parsed.msgId);
      if (previous && (previous.total !== parsed.total || previous.parts.has(parsed.index))) return;
      if (!previous && messages.size >= MAX_PENDING_PER_SENDER) return;

      const part = Uint8Array.from(atob(parsed.chunk), char => char.charCodeAt(0));
      if (part.byteLength > CHUNK_BYTES || (parsed.index < parsed.total - 1 && part.byteLength !== CHUNK_BYTES)) return;
      const incoming = previous ?? { expiresAt: now + REASSEMBLY_TIMEOUT_MS, parts: new Map(), total: parsed.total, bytes: 0 };
      if (incoming.bytes + part.byteLength > MAX_MESSAGE_BYTES || this.bufferedBytes + part.byteLength > MAX_PENDING_BYTES) return;
      incoming.parts.set(parsed.index, part);
      incoming.bytes += part.byteLength;
      this.bufferedBytes += part.byteLength;
      messages.set(parsed.msgId, incoming);
      this.senders.set(sender, messages);
      if (incoming.parts.size !== incoming.total) return;

      const bytes = new Uint8Array(incoming.bytes);
      for (const [index, chunk] of incoming.parts) bytes.set(chunk, index * CHUNK_BYTES);
      this.remove(sender, parsed.msgId, incoming);
      const message: unknown = JSON.parse(decoder.decode(bytes));
      if (isMessage(message)) return message;
    } catch {
      // Reject malformed JSON, Base64 or UTF-8 without aborting the socket.
    }
  }
}
