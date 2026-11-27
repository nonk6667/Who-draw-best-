export type GamePhase =
  | 'LOBBY'
  | 'PROMPT_REVEAL'
  | 'DRAWING'
  | 'VOTING'
  | 'ROUND_RESULTS'
  | 'FINAL_PODIUM';

export type PromptPackId =
  | 'wild'
  | 'classic'
  | 'meme'
  | 'food'
  | 'fantasy'
  | 'animals'
  | 'campus'
  | 'retro'
  | 'custom';

export type AvatarId =
  | 'ink-cat'
  | 'angry-pencil'
  | 'paint-bucket'
  | 'abstract-sage'
  | 'night-owl'
  | 'palette-spirit'
  | 'salty-fish'
  | 'pixel-goose';

export interface Player {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  isReady: boolean;
  connected: boolean;
  totalScore: number;
  totalVotesReceived: number;
  fiveStarCount: number;
  totalStrokes: number;
  fastSubmitCount: number;
  joinedAt: number;
}

export interface RoomSettings {
  packId: PromptPackId;
  drawDurationSec: number; // 45 | 60 | 90 | 120
  totalRounds: number; // 1 | 2 | 3 | 5
  isPublic: boolean;
  customPrompts: string[];
  voteDurationSec: number; // default 18
}

export interface PromptItem {
  id: string;
  text: string;
  twist?: string;
  packId: PromptPackId;
}

export interface DrawingSubmission {
  id: string;
  round: number;
  promptText: string;
  playerId: string;
  playerName: string;
  playerAvatar: AvatarId;
  dataUrl: string;
  strokeCount: number;
  submittedAt: number;
  isAutoSubmitted: boolean;
}

export interface VoteEntry {
  voterId: string;
  stars: number; // 1..5
}

export interface RoundArtworkResult {
  drawing: DrawingSubmission;
  averageStars: number;
  voteCount: number;
  fiveStarVotes: number;
  pointsEarned: number;
  rank: number;
}

export interface RoundSummary {
  round: number;
  prompt: PromptItem;
  results: RoundArtworkResult[];
  mvpPlayerId: string | null;
}

export interface PodiumAward {
  id: string;
  title: string;
  subtitle: string;
  playerId: string;
  playerName: string;
  playerAvatar: AvatarId;
  metricLabel: string;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  playerAvatar: AvatarId;
  text: string;
  timestamp: number;
}

export interface ReactionStampEvent {
  id: string;
  roomCode: string;
  senderId: string;
  senderName: string;
  stampId: string;
  label: string;
  xPercent: number;
}

export interface RoomState {
  code: string;
  createdAt: number;
  phase: GamePhase;
  settings: RoomSettings;
  players: Player[];
  currentRound: number;
  usedPromptIds: string[];
  currentPrompt: PromptItem | null;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  // Current round drawings keyed by playerId
  drawings: Record<string, DrawingSubmission>;
  // Draft stroke counts & latest autosave snapshot for timeout fallback
  draftProgress: Record<string, number>;
  // Voting showcase state
  showcaseOrder: string[]; // playerIds in randomized order
  showcaseIndex: number;
  // votes[targetPlayerId][voterId] = stars (1..5)
  votes: Record<string, Record<string, number>>;
  roundHistory: RoundSummary[];
  awards: PodiumAward[];
  chat: ChatMessage[];
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: GamePhase;
  packId: PromptPackId;
  totalRounds: number;
  drawDurationSec: number;
}

export const MAX_PLAYERS_PER_ROOM = 8;

export const REACTION_STAMPS = [
  { id: 'niubi', label: '卧槽牛逼！', color: '#E6392E' },
  { id: 'haha', label: '哈哈哈哈哈', color: '#EAB308' },
  { id: 'abstract', label: '太抽象了！', color: '#2563EB' },
  { id: 'louvre', label: '进卢浮宫！', color: '#16A34A' },
  { id: 'kneel', label: '给大佬跪了', color: '#9333EA' },
] as const;

export const STAR_LABELS: Record<number, { title: string; points: number }> = {
  1: { title: '抽象派宗师', points: 100 },
  2: { title: '勉强能认出', points: 220 },
  3: { title: '有点东西！', points: 360 },
  4: { title: '卧槽真牛逼', points: 520 },
  5: { title: '神作进卢浮宫', points: 750 },
};
