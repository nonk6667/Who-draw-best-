export type LobbyChatStickerId =
  | 'brush'
  | 'laugh'
  | 'cheer'
  | 'question'
  | 'crown'
  | 'sweat';

export interface LobbyChatSticker {
  id: LobbyChatStickerId;
  shortLabel: string;
  caption: string;
  bg: string;
  border: string;
  textColor: string;
}

export const LOBBY_CHAT_STICKERS: readonly LobbyChatSticker[] = [
  {
    id: 'brush',
    shortLabel: '画笔',
    caption: '神笔就绪！',
    bg: '#EAF7FF',
    border: '#2EB5FF',
    textColor: '#0F6EB3',
  },
  {
    id: 'laugh',
    shortLabel: '大笑',
    caption: '哈哈哈哈！',
    bg: '#FFF8D6',
    border: '#F59E0B',
    textColor: '#B45309',
  },
  {
    id: 'cheer',
    shortLabel: '加油',
    caption: '加油冲鸭！',
    bg: '#FFE9EA',
    border: '#F0656C',
    textColor: '#C92A32',
  },
  {
    id: 'question',
    shortLabel: '问号',
    caption: '满头问号？',
    bg: '#F3EBFF',
    border: '#8B5CF6',
    textColor: '#6D28D9',
  },
  {
    id: 'crown',
    shortLabel: '神作',
    caption: '必进卢浮宫！',
    bg: '#FEF9C3',
    border: '#EAB308',
    textColor: '#A16207',
  },
  {
    id: 'sweat',
    shortLabel: '手抖',
    caption: '灵魂颤抖中',
    bg: '#E6FAF2',
    border: '#10B981',
    textColor: '#047857',
  },
] as const;

const STICKER_MAP = new Map<string, LobbyChatSticker>(
  LOBBY_CHAT_STICKERS.map((sticker) => [sticker.id, sticker])
);

const STICKER_TOKEN_REGEX = /^\[sticker:([a-z-]+)\]$/;

export function formatStickerToken(id: LobbyChatStickerId): string {
  return `[sticker:${id}]`;
}

export function getLobbyChatSticker(id: string): LobbyChatSticker | null {
  return STICKER_MAP.get(id) ?? null;
}

export type ParsedChatContent =
  | { kind: 'sticker'; sticker: LobbyChatSticker }
  | { kind: 'text'; text: string };

export function parseChatMessageContent(rawText: string): ParsedChatContent {
  const trimmed = rawText.trim();
  const match = STICKER_TOKEN_REGEX.exec(trimmed);
  if (match) {
    const sticker = getLobbyChatSticker(match[1]);
    if (sticker) {
      return { kind: 'sticker', sticker };
    }
  }
  return { kind: 'text', text: rawText };
}
