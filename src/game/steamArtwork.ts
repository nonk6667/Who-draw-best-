import { MAX_ARTWORK_DATA_URL_BYTES } from '../shared/p2pProtocol';

export async function compressSteamArtwork(dataUrl: string, thumbnail = false): Promise<string> {
  if (!dataUrl) return '';
  if (!thumbnail && dataUrl.length <= MAX_ARTWORK_DATA_URL_BYTES && /^data:image\/(webp|jpeg);base64,/.test(dataUrl)) {
    return dataUrl;
  }
  const source = new Image();
  source.src = dataUrl;
  if (!source.complete) await source.decode();
  if (!source.naturalWidth || !source.naturalHeight) throw new Error('无法读取画作');

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('无法压缩画作');
  const limit = thumbnail ? 12_000 : MAX_ARTWORK_DATA_URL_BYTES;
  let side = thumbnail ? 240 : Math.min(1500, Math.max(source.naturalWidth, source.naturalHeight));
  for (;;) {
    const scale = Math.min(1, side / Math.max(source.naturalWidth, source.naturalHeight));
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.72, 0.56, 0.42]) {
      const webp = canvas.toDataURL('image/webp', quality);
      const image = webp.startsWith('data:image/webp;') ? webp : canvas.toDataURL('image/jpeg', quality);
      if (image.length <= limit) return image;
    }
    if (side <= 32) throw new Error('无法压缩到 Steam 传输上限');
    side = Math.floor(side * 0.72);
  }
}
