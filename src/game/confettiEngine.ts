export type ParticleKind = 'ribbon' | 'circle' | 'star' | 'spark';

export interface CelebrationParticle {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  aspect: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  swayPhase: number;
  swayAmp: number;
  age: number;
  life: number;
}

export const CELEBRATION_COLORS = [
  '#2EB5FF', // 天空蓝
  '#FFD43B', // 阳光黄
  '#F0656C', // 珊瑚红
  '#22C55E', // 翡翠绿
  '#4E86E4', // 钴蓝
  '#A855F7', // 葡萄紫
  '#FF8C24', // 活力橙
  '#FF6B9D', // 草莓粉
] as const;

export const MAX_CONFETTI_PARTICLES = 420;

export class ConfettiFireworksEngine {
  public readonly pool: CelebrationParticle[];
  private cursor = 0;
  public activeCount = 0;

  constructor(capacity: number = MAX_CONFETTI_PARTICLES) {
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      kind: 'ribbon',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gravity: 520,
      drag: 0.985,
      size: 10,
      aspect: 0.55,
      color: CELEBRATION_COLORS[0],
      rotation: 0,
      rotationSpeed: 0,
      tilt: 0,
      tiltSpeed: 0,
      swayPhase: 0,
      swayAmp: 0,
      age: 0,
      life: 1,
    }));
  }

  private alloc(): CelebrationParticle {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      if (!this.pool[idx].active) {
        this.cursor = (idx + 1) % len;
        return this.pool[idx];
      }
    }
    // Ring-buffer overwrite oldest slot when full
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % len;
    return p;
  }

  /**
   * Fires a bottom corner confetti cannon shooting fluttering paper ribbons & stars upward.
   */
  public spawnCannon(
    originX: number,
    originY: number,
    baseAngleRad: number,
    count: number = 56,
    randomFn: () => number = Math.random
  ): void {
    const kinds: ParticleKind[] = ['ribbon', 'ribbon', 'ribbon', 'circle', 'star'];
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      const spread = (randomFn() - 0.5) * 0.72;
      const angle = baseAngleRad + spread;
      const speed = 560 + randomFn() * 540;

      p.active = true;
      p.kind = kinds[Math.floor(randomFn() * kinds.length)];
      p.x = originX + (randomFn() - 0.5) * 24;
      p.y = originY + (randomFn() - 0.5) * 16;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.gravity = 420 + randomFn() * 190;
      p.drag = 0.978 + randomFn() * 0.012;
      p.size = 9 + randomFn() * 8;
      p.aspect = 0.45 + randomFn() * 0.35;
      p.color = CELEBRATION_COLORS[Math.floor(randomFn() * CELEBRATION_COLORS.length)];
      p.rotation = randomFn() * Math.PI * 2;
      p.rotationSpeed = (randomFn() - 0.5) * 9;
      p.tilt = randomFn() * Math.PI * 2;
      p.tiltSpeed = 5 + randomFn() * 7;
      p.swayPhase = randomFn() * Math.PI * 2;
      p.swayAmp = 45 + randomFn() * 65;
      p.age = 0;
      p.life = 2.6 + randomFn() * 1.6;
    }
    this.recountActive();
  }

  /**
   * Fires an aerial radial firework burst with vibrant sparks and mini confetti stars.
   */
  public spawnFirework(
    centerX: number,
    centerY: number,
    count: number = 46,
    randomFn: () => number = Math.random
  ): void {
    const primaryColor = CELEBRATION_COLORS[Math.floor(randomFn() * CELEBRATION_COLORS.length)];
    const secondaryColor = CELEBRATION_COLORS[Math.floor(randomFn() * CELEBRATION_COLORS.length)];

    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      const ringFraction = (i / count) * Math.PI * 2;
      const angle = ringFraction + (randomFn() - 0.5) * 0.16;
      const isOuter = i % 3 !== 0;
      const speed = isOuter ? 240 + randomFn() * 210 : 100 + randomFn() * 120;

      p.active = true;
      p.kind = i % 5 === 0 ? 'star' : i % 4 === 0 ? 'ribbon' : 'spark';
      p.x = centerX;
      p.y = centerY;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.gravity = p.kind === 'spark' ? 230 : 320;
      p.drag = p.kind === 'spark' ? 0.955 : 0.972;
      p.size = p.kind === 'spark' ? 4.5 + randomFn() * 4 : 8 + randomFn() * 6;
      p.aspect = 0.55;
      p.color = i % 3 === 0 ? '#FFD43B' : i % 2 === 0 ? primaryColor : secondaryColor;
      p.rotation = angle;
      p.rotationSpeed = (randomFn() - 0.5) * 8;
      p.tilt = randomFn() * Math.PI * 2;
      p.tiltSpeed = 4 + randomFn() * 6;
      p.swayPhase = randomFn() * Math.PI * 2;
      p.swayAmp = p.kind === 'spark' ? 0 : 30 + randomFn() * 35;
      p.age = 0;
      p.life = p.kind === 'spark' ? 1.15 + randomFn() * 0.65 : 2.0 + randomFn() * 1.1;
    }
    this.recountActive();
  }

  /**
   * Advances all active particles in-place with clamped dt (<= 0.05s) for stability.
   */
  public step(rawDt: number, viewportHeight: number): number {
    const dt = Math.max(0, Math.min(rawDt, 0.05));
    const dragPow = dt * 60;
    let alive = 0;

    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life || p.y > viewportHeight + 60) {
        p.active = false;
        continue;
      }

      const damping = Math.pow(p.drag, dragPow);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;

      const swayOffset =
        p.swayAmp > 0 ? Math.sin(p.swayPhase + p.age * 4.2) * p.swayAmp * dt : 0;

      p.x += p.vx * dt + swayOffset;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;
      p.tilt += p.tiltSpeed * dt;
      alive++;
    }

    this.activeCount = alive;
    return alive;
  }

  private recountActive(): void {
    let count = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) count++;
    }
    this.activeCount = count;
  }
}
