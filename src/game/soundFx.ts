class SoundFxEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = window.localStorage.getItem('niubi_muted') === '1';
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('niubi_muted', this.muted ? '1' : '0');
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak: number = 0.09,
    delay: number = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(420 * jitter, 0.055, 'triangle', 0.06, 0, 260 * jitter);
  }

  public playStrokePop() {
    const jitter = 0.9 + Math.random() * 0.2;
    this.playTone(260 * jitter, 0.04, 'sine', 0.035, 0, 320 * jitter);
  }

  public playCountdownTick(urgent: boolean) {
    if (urgent) {
      this.playTone(880, 0.09, 'square', 0.055, 0, 660);
    } else {
      this.playTone(540, 0.06, 'triangle', 0.04, 0, 440);
    }
  }

  public playTopicSlam() {
    this.playTone(150, 0.22, 'sawtooth', 0.09, 0, 75);
    this.playTone(523.25, 0.18, 'triangle', 0.08, 0.08, 659.25);
  }

  public playSubmitStamp() {
    this.playTone(220, 0.12, 'triangle', 0.1, 0, 110);
    this.playTone(587.33, 0.16, 'sine', 0.08, 0.05, 880);
  }

  public playVoteStar(stars: number) {
    const notes = [330, 392, 440, 523.25, 659.25];
    const base = notes[Math.max(0, Math.min(4, stars - 1))];
    this.playTone(base, 0.15, 'triangle', 0.09, 0, base * 1.15);
    if (stars === 5) {
      this.playTone(783.99, 0.22, 'sine', 0.08, 0.08, 1046.5);
    }
  }

  public playReactionPop() {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(480 * jitter, 0.08, 'sine', 0.06, 0, 760 * jitter);
  }

  public playPodiumFanfare() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      this.playTone(freq, 0.34, 'triangle', 0.09, i * 0.09);
    });
  }

  public playFireworkBurst() {
    const jitter = 0.9 + Math.random() * 0.2;
    this.playTone(190 * jitter, 0.14, 'sawtooth', 0.06, 0, 68);
    this.playTone(720 * jitter, 0.18, 'sine', 0.05, 0.04, 1280 * jitter);
    this.playTone(960 * jitter, 0.22, 'triangle', 0.045, 0.09, 620 * jitter);
  }
}

export const soundFx = new SoundFxEngine();
