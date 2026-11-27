export type DesktopPlatform = 'macos' | 'windows' | 'linux' | 'web';

export interface SteamDesktopBridge {
  isDesktop: boolean;
  platform: string;
  serverUrl?: string;
  steamName?: string;
  steamEnabled?: boolean;
  toggleFullscreen?: () => Promise<void>;
  quitApp?: () => void;
}

declare global {
  interface Window {
    steamDesktop?: SteamDesktopBridge;
  }
}

const VALID_URL_PREFIX = /^(https?|wss?):\/\/.+/i;

/**
 * Resolves the authoritative Socket.IO server URL.
 * Priority: Electron preload override -> VITE_SERVER_URL env -> same-origin (undefined).
 */
export function resolveSocketServerUrl(options: {
  runtimeUrl?: string;
  envUrl?: string;
} = {}): string | undefined {
  const candidates = [options.runtimeUrl, options.envUrl];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (trimmed && VALID_URL_PREFIX.test(trimmed)) {
      return trimmed;
    }
  }
  return undefined;
}

export function detectDesktopPlatform(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  bridgePlatform?: string
): DesktopPlatform {
  const source = (bridgePlatform || userAgent || '').toLowerCase();
  if (source.includes('darwin') || source.includes('mac os') || source.includes('macintosh')) {
    return 'macos';
  }
  if (source.includes('win32') || source.includes('win64') || source.includes('windows')) {
    return 'windows';
  }
  if (source.includes('linux')) {
    return 'linux';
  }
  return 'web';
}

export function getShortcutLabels(platform: DesktopPlatform): {
  undo: string;
  redo: string;
} {
  if (platform === 'macos') {
    return { undo: '⌘Z', redo: '⇧⌘Z' };
  }
  return { undo: 'Ctrl+Z', redo: 'Ctrl+Y' };
}

export function getDesktopBridge(): SteamDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.steamDesktop ?? null;
}
