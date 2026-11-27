import { useEffect, useRef } from 'react';
import { ConfettiFireworksEngine, type CelebrationParticle } from '../game/confettiEngine';
import { soundFx } from '../game/soundFx';

interface VictoryConfettiProps {
  active: boolean;
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const innerAngle = outerAngle + Math.PI / 5;
    const ox = Math.cos(outerAngle) * r;
    const oy = Math.sin(outerAngle) * r;
    const ix = Math.cos(innerAngle) * (r * 0.45);
    const iy = Math.sin(innerAngle) * (r * 0.45);
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
}

function renderParticle(ctx: CanvasRenderingContext2D, p: CelebrationParticle) {
  const lifeRatio = p.age / p.life;
  const alpha = lifeRatio > 0.72 ? Math.max(0, 1 - (lifeRatio - 0.72) / 0.28) : 1;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);

  if (p.kind === 'spark') {
    // Glowing firework spark streak trailing behind velocity
    ctx.strokeStyle = p.color;
    ctx.lineWidth = Math.max(2, p.size * 0.55);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-p.vx * 0.045, -p.vy * 0.045);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.6, p.size * 0.34), 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'star') {
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    drawStar(ctx, p.size * 0.68);
  } else if (p.kind === 'circle') {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 3D tumbling paper confetti ribbon
    ctx.rotate(p.rotation);
    const flipScale = Math.cos(p.tilt);
    ctx.scale(1, Math.abs(flipScale) < 0.16 ? 0.16 : flipScale);
    ctx.fillStyle = p.color;
    const w = p.size;
    const h = p.size * p.aspect;
    ctx.fillRect(-w / 2, -h / 2, w, h);
  }

  ctx.restore();
}

export function VictoryConfetti({ active }: VictoryConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = new ConfettiFireworksEngine();
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Opening twin side confetti cannons
    engine.spawnCannon(width * 0.04, height * 0.92, -Math.PI * 0.34, 64);
    engine.spawnCannon(width * 0.96, height * 0.92, -Math.PI * 0.66, 64);
    // Opening centerpiece aerial firework
    engine.spawnFirework(width * 0.5, height * 0.24, 52);
    soundFx.playFireworkBurst();

    if (reducedMotion) {
      // Advance briefly and render one festive static snapshot for reduced-motion users
      for (let i = 0; i < 8; i++) engine.step(0.03, height);
      ctx.clearRect(0, 0, width, height);
      for (const p of engine.pool) {
        if (p.active) renderParticle(ctx, p);
      }
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    // Choreographed celebratory waves of aerial fireworks & confetti bursts
    const timeouts: number[] = [];
    const scheduleBurst = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(fn, delayMs);
      timeouts.push(id);
    };

    scheduleBurst(380, () => {
      engine.spawnFirework(width * 0.24, height * 0.22, 46);
      soundFx.playFireworkBurst();
    });
    scheduleBurst(760, () => {
      engine.spawnFirework(width * 0.76, height * 0.2, 46);
      soundFx.playFireworkBurst();
    });
    scheduleBurst(1250, () => {
      engine.spawnCannon(width * 0.14, height * 0.96, -Math.PI * 0.38, 44);
      engine.spawnCannon(width * 0.86, height * 0.96, -Math.PI * 0.62, 44);
    });
    scheduleBurst(1750, () => {
      engine.spawnFirework(width * 0.52, height * 0.18, 52);
      soundFx.playFireworkBurst();
    });

    // Ongoing celebratory fireworks every 2.4s while celebrating on the podium
    const ambientId = window.setInterval(() => {
      if (document.hidden) return;
      const fx = width * (0.16 + Math.random() * 0.68);
      const fy = height * (0.14 + Math.random() * 0.28);
      engine.spawnFirework(fx, fy, 42);
      if (Math.random() < 0.5) {
        const leftSide = Math.random() < 0.5;
        engine.spawnCannon(
          leftSide ? width * 0.05 : width * 0.95,
          height * 0.94,
          leftSide ? -Math.PI * 0.35 : -Math.PI * 0.65,
          30
        );
      }
    }, 2400);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(dt, height);
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < engine.pool.length; i++) {
        const p = engine.pool[i];
        if (p.active) {
          renderParticle(ctx, p);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      timeouts.forEach((id) => window.clearTimeout(id));
      window.clearInterval(ambientId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="victory-confetti-canvas"
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none"
    />
  );
}
