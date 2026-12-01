// Synthesised sound effects with the Web Audio API — no audio files, no
// network. Created lazily on the first player gesture so browsers allow it.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx !== null) return;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short oscillator blip: `freq` Hz start, sliding to `endFreq`. */
  blip(freq, endFreq, seconds, type = 'square', volume = 1) {
    if (this.ctx === null || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  paddle() { this.blip(220, 330, 0.07, 'square', 0.7); }
  brick() { this.blip(520, 260, 0.09, 'square', 0.8); }
  golden() { this.blip(880, 1320, 0.16, 'sine', 0.9); }
  powerup() { this.blip(440, 880, 0.18, 'sine', 0.9); }
  laser() { this.blip(1400, 300, 0.08, 'sawtooth', 0.5); }
  loseLife() { this.blip(320, 70, 0.5, 'sawtooth', 0.9); }
  waveClear() {
    this.blip(523, 523, 0.1, 'sine', 0.9);
    setTimeout(() => this.blip(659, 659, 0.1, 'sine', 0.9), 100);
    setTimeout(() => this.blip(784, 784, 0.18, 'sine', 0.9), 200);
  }
  gameOver() {
    this.blip(392, 392, 0.15, 'triangle', 0.9);
    setTimeout(() => this.blip(311, 311, 0.15, 'triangle', 0.9), 160);
    setTimeout(() => this.blip(233, 150, 0.4, 'triangle', 0.9), 320);
  }
}
