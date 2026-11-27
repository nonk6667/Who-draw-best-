export interface Point {
  x: number;
  y: number;
}

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function hexToRgba(hex: string, alpha: number = 255): RGBA {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);

  const num = parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 0, g: 0, b: 0, a: alpha };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
    a: Math.max(0, Math.min(255, Math.round(alpha))),
  };
}

export function mirrorPointX(point: Point, canvasWidth: number): Point {
  return {
    x: canvasWidth - point.x,
    y: point.y,
  };
}

export function clampPoint(point: Point, width: number, height: number): Point {
  return {
    x: Math.max(0, Math.min(width, point.x)),
    y: Math.max(0, Math.min(height, point.y)),
  };
}

export function midpoint(a: Point, b: Point): Point {
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
  };
}

/**
 * Iterative scanline flood-fill operating directly on an RGBA Uint8ClampedArray.
 * Safe against call-stack overflow and fast for HD drawing canvases.
 */
export function floodFillPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillColor: RGBA,
  tolerance: number = 28
): boolean {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  // Skip if target color already matches fill color within tight delta
  if (
    Math.abs(sr - fillColor.r) <= 2 &&
    Math.abs(sg - fillColor.g) <= 2 &&
    Math.abs(sb - fillColor.b) <= 2 &&
    Math.abs(sa - fillColor.a) <= 2
  ) {
    return false;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [sx, sy];

  const matchesStart = (pixelPos: number): boolean => {
    const i = pixelPos * 4;
    return (
      Math.abs(data[i] - sr) <= tolerance &&
      Math.abs(data[i + 1] - sg) <= tolerance &&
      Math.abs(data[i + 2] - sb) <= tolerance &&
      Math.abs(data[i + 3] - sa) <= tolerance
    );
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;

    let lx = x;
    while (lx >= 0 && !visited[y * width + lx] && matchesStart(y * width + lx)) {
      lx--;
    }
    lx++;

    let rx = x;
    while (rx < width && !visited[y * width + rx] && matchesStart(y * width + rx)) {
      rx++;
    }
    rx--;

    let spanAbove = false;
    let spanBelow = false;

    for (let cx = lx; cx <= rx; cx++) {
      const pos = y * width + cx;
      visited[pos] = 1;
      const idx = pos * 4;
      data[idx] = fillColor.r;
      data[idx + 1] = fillColor.g;
      data[idx + 2] = fillColor.b;
      data[idx + 3] = fillColor.a;

      if (y > 0) {
        const upPos = (y - 1) * width + cx;
        const upMatch = !visited[upPos] && matchesStart(upPos);
        if (!spanAbove && upMatch) {
          stack.push(cx, y - 1);
          spanAbove = true;
        } else if (spanAbove && !upMatch) {
          spanAbove = false;
        }
      }

      if (y < height - 1) {
        const downPos = (y + 1) * width + cx;
        const downMatch = !visited[downPos] && matchesStart(downPos);
        if (!spanBelow && downMatch) {
          stack.push(cx, y + 1);
          spanBelow = true;
        } else if (spanBelow && !downMatch) {
          spanBelow = false;
        }
      }
    }
  }

  return true;
}
