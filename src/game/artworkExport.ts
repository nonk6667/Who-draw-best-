export interface TrophyExportMeta {
  promptText: string;
  playerName: string;
  round: number;
  strokeCount: number;
}

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]+/g;

export function sanitizeFilenamePart(raw: string, maxLength: number = 20): string {
  const cleaned = raw
    .replace(INVALID_FILENAME_CHARS, '')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLength);
  return cleaned || '灵感作品';
}

export function buildTrophyFilename(meta: {
  promptText: string;
  playerName: string;
  round: number;
}): string {
  const safePrompt = sanitizeFilenamePart(meta.promptText, 16);
  const safePlayer = sanitizeFilenamePart(meta.playerName, 12);
  const roundNum = Math.max(1, Math.floor(meta.round || 1));
  return `看谁画的牛逼-第${roundNum}轮-${safePrompt}-${safePlayer}.png`;
}

/**
 * Determines whether the player can save their trophy artwork in DrawingStudio.
 * Allowed once the drawing countdown finishes (secondsLeft <= 0) or after submitting.
 */
export function canSaveTrophyInStudio(params: {
  secondsLeft: number;
  hasSubmitted: boolean;
}): boolean {
  return params.secondsLeft <= 0 || params.hasSubmitted;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Wraps the player's raw canvas PNG into a collectible sunlit sketchbook trophy card
 * featuring the prompt title, round badge, artist signature, and stroke count.
 * Falls back cleanly to the original dataUrl if canvas composition fails.
 */
export async function composeTrophyCardDataUrl(
  sourceDataUrl: string,
  meta: TrophyExportMeta
): Promise<string> {
  if (!sourceDataUrl || typeof document === 'undefined') {
    return sourceDataUrl;
  }

  try {
    const img = await loadImage(sourceDataUrl);
    const cardW = 1040;
    const cardH = 804;
    const padX = 40;
    const padTop = 40;
    const artW = 960;
    const artH = 640;

    const canvas = document.createElement('canvas');
    canvas.width = cardW;
    canvas.height = cardH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceDataUrl;

    // Warm sunlit cream sketchbook backing
    ctx.fillStyle = '#FBF8F0';
    ctx.fillRect(0, 0, cardW, cardH);

    // Subtle outer border frame
    ctx.strokeStyle = '#E2D6BE';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, cardW - 20, cardH - 20);

    // Artwork panel
    ctx.fillStyle = '#FCFBF7';
    ctx.fillRect(padX, padTop, artW, artH);
    ctx.drawImage(img, padX, padTop, artW, artH);

    ctx.strokeStyle = '#DDD2BC';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX, padTop, artW, artH);

    // Translucent masking tape corners on top of painting
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 102, 0.55)';
    ctx.translate(padX + 12, padTop - 4);
    ctx.rotate(-0.18);
    ctx.fillRect(-26, -10, 74, 22);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 102, 0.55)';
    ctx.translate(padX + artW - 12, padTop - 4);
    ctx.rotate(0.18);
    ctx.fillRect(-48, -10, 74, 22);
    ctx.restore();

    // Footer Trophy Metadata Strip
    const footerTop = padTop + artH + 22;
    ctx.fillStyle = '#2EB5FF';
    ctx.fillRect(padX, footerTop + 4, 8, 72);

    ctx.fillStyle = '#1D8AD6';
    ctx.font = 'bold 20px "Noto Sans SC", sans-serif';
    ctx.fillText(`《看谁画的牛逼！！！》战利品收藏 · 第 ${Math.max(1, meta.round)} 轮`, padX + 20, footerTop + 26);

    ctx.fillStyle = '#37322D';
    ctx.font = 'bold 30px "ZCOOL KuaiLe", "Noto Sans SC", sans-serif';
    const clippedPrompt =
      meta.promptText.length > 22 ? `${meta.promptText.slice(0, 22)}…` : meta.promptText;
    ctx.fillText(`题目：${clippedPrompt || '自由发挥'}`, padX + 20, footerTop + 66);

    // Right-aligned artist stamp
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7A6F62';
    ctx.font = 'bold 20px "Noto Sans SC", sans-serif';
    ctx.fillText(`画师：${meta.playerName || '灵魂画手'}`, padX + artW, footerTop + 32);

    ctx.fillStyle = '#D97706';
    ctx.font = 'bold 18px "JetBrains Mono", "Noto Sans SC", monospace';
    ctx.fillText(`共挥毫 ${Math.max(0, Math.floor(meta.strokeCount))} 笔`, padX + artW, footerTop + 64);

    return canvas.toDataURL('image/png');
  } catch {
    return sourceDataUrl;
  }
}

export function triggerLocalImageDownload(dataUrl: string, filename: string): void {
  if (!dataUrl || typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function artworkFileExtension(dataUrl: string): 'png' | 'webp' | 'jpg' {
  if (dataUrl.startsWith('data:image/webp;')) return 'webp';
  if (dataUrl.startsWith('data:image/jpeg;')) return 'jpg';
  return 'png';
}
