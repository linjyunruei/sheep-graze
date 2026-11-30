class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(520, 0.08, 'triangle', 0.05);
  }

  nightFall() {
    this.playTone(392, 0.25, 'sine', 0.07, 0);
    this.playTone(330, 0.35, 'sine', 0.06, 0.14);
  }

  dawnBreak() {
    this.playTone(440, 0.16, 'triangle', 0.07, 0);
    this.playTone(554.37, 0.16, 'triangle', 0.07, 0.12);
    this.playTone(659.25, 0.28, 'triangle', 0.08, 0.24);
  }

  sniffResult(isGreedy: boolean) {
    if (isGreedy) {
      this.playTone(311, 0.18, 'sawtooth', 0.05, 0);
      this.playTone(277, 0.26, 'sawtooth', 0.05, 0.15);
    } else {
      this.playTone(523.25, 0.16, 'sine', 0.07, 0);
      this.playTone(659.25, 0.22, 'sine', 0.07, 0.12);
    }
  }

  alert() {
    this.playTone(349.23, 0.18, 'triangle', 0.08, 0);
    this.playTone(293.66, 0.26, 'triangle', 0.08, 0.14);
  }

  victory(goodWon: boolean) {
    const notes = goodWon
      ? [523.25, 659.25, 783.99, 1046.5]
      : [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.25, 'triangle', 0.08, idx * 0.12);
    });
  }
}

export const soundFX = new SoundEffects();
