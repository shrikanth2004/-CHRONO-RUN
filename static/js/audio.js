export class SoundManager {
  constructor() {
    this.ctx = null;
    this.sfxMuted = false;
    this.musicMuted = false;
    this.musicTimer = null;
    this.stepIndex = 0;
    this.isPlayingMusic = false;
    this.tempoFactor = 1;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this._ensureContext();
  }

  setSfxMuted(muted) {
    this.sfxMuted = Boolean(muted);
  }

  setMusicMuted(muted) {
    this.musicMuted = Boolean(muted);
    if (this.musicMuted) {
      this.stopMusic();
    }
  }

  setAllMuted(muted) {
    this.sfxMuted = Boolean(muted);
    this.musicMuted = Boolean(muted);
    if (muted) {
      this.stopMusic();
    }
  }

  isAllMuted() {
    return this.sfxMuted && this.musicMuted;
  }

  _playTone({
    freq = 440,
    endFreq = null,
    duration = 0.12,
    type = "triangle",
    gain = 0.14,
    delay = 0,
  }) {
    if (this.sfxMuted) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(vol);
    vol.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playJump() {
    this._playTone({ freq: 270, endFreq: 590, duration: 0.14, type: "triangle", gain: 0.14 });
  }

  playSlide() {
    this._playTone({ freq: 260, endFreq: 110, duration: 0.1, type: "sine", gain: 0.1 });
  }

  playCoin() {
    this._playTone({ freq: 880, endFreq: 1175, duration: 0.08, type: "sine", gain: 0.11 });
    this._playTone({ freq: 1318, endFreq: 1568, duration: 0.11, type: "triangle", gain: 0.1, delay: 0.05 });
  }

  playPowerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._playTone({ freq: f, duration: 0.11, type: "triangle", gain: 0.11, delay: idx * 0.055 });
    });
  }

  playShieldBreak() {
    this._playTone({ freq: 520, endFreq: 140, duration: 0.22, type: "sawtooth", gain: 0.13 });
    this._playTone({ freq: 320, endFreq: 95, duration: 0.26, type: "triangle", gain: 0.12, delay: 0.04 });
  }

  playMilestone() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this._playTone({ freq: f, duration: 0.12, type: "sine", gain: 0.09, delay: i * 0.06 });
    });
  }

  playUnlock() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this._playTone({ freq: f, duration: 0.14, type: "triangle", gain: 0.12, delay: i * 0.065 });
    });
  }

  playGameOver() {
    this._playTone({ freq: 360, endFreq: 180, duration: 0.18, type: "sawtooth", gain: 0.12 });
    this._playTone({ freq: 240, endFreq: 95, duration: 0.34, type: "sawtooth", gain: 0.12, delay: 0.15 });
  }

  setTempoFactor(factor) {
    this.tempoFactor = Math.max(0.95, Math.min(1.45, factor));
  }

  startMusic() {
    if (this.musicMuted || this.isPlayingMusic) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    this.isPlayingMusic = true;
    const bassPattern = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const leadPattern = [440, 0, 523.25, 587.33, 659.25, 587.33, 523.25, 392];

    const tick = () => {
      if (!this.isPlayingMusic || this.musicMuted) return;
      const now = ctx.currentTime;
      const step = this.stepIndex % bassPattern.length;
      const bassFreq = bassPattern[step];
      const leadFreq = leadPattern[step];

      // Subtle synth bass pulse
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.045, now + 0.015);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.18);

      // Light melodic arpeggio
      if (leadFreq > 0) {
        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = "sine";
        leadOsc.frequency.setValueAtTime(leadFreq, now);
        leadGain.gain.setValueAtTime(0.0001, now);
        leadGain.gain.exponentialRampToValueAtTime(0.028, now + 0.015);
        leadGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        leadOsc.connect(leadGain);
        leadGain.connect(ctx.destination);
        leadOsc.start(now);
        leadOsc.stop(now + 0.15);
      }

      this.stepIndex += 1;
      const stepMs = Math.round(185 / this.tempoFactor);
      this.musicTimer = window.setTimeout(tick, stepMs);
    };

    tick();
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.musicTimer) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
