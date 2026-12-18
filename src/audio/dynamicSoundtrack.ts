import type { GamePhase } from '../game/raceEngine';
import type { SoundtrackMood } from '../game/settings';

export class DynamicSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Supercar engine synth nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Dynamic adaptive synthwave sequencer state
  private stepTimer = 0;
  private currentStep = 0;
  private muted = false;
  private musicVolume = 0.75;
  private sfxVolume = 0.85;
  private mood: SoundtrackMood = 'synthwave';

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.55, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.65, this.ctx.currentTime, 0.04);
    }
  }

  public setMood(mood: SoundtrackMood): void {
    this.mood = mood;
  }

  public ensureStarted(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.75;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.55;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.65;
      this.sfxGain.connect(this.masterGain);

      // Continuous smooth supercar engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 0.85;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sine';
      this.engineOsc1.frequency.value = 56;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 112;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public update(
    dt: number,
    phase: GamePhase,
    speedKmh: number,
    isBoosting: boolean,
    isDrafting: boolean
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Gentle engine purr simulation with smooth 6-speed gear shifts
    if (this.engineGain && this.engineOsc1 && this.engineOsc2 && this.engineFilter) {
      if (phase === 'playing' && this.sfxVolume > 0.01 && speedKmh >= 5) {
        const gearSpan = 48;
        const speedInGear = (speedKmh % gearSpan) / gearSpan;
        const gearRatio = 0.52 + speedInGear * 0.72 + (isBoosting ? 0.18 : 0);
        const baseFreq = 44 + gearRatio * 48 + (speedKmh / 340) * 26;

        this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.06);
        this.engineFilter.frequency.setTargetAtTime(
          isBoosting ? 460 : 160 + (speedKmh / 320) * 240,
          now,
          0.07
        );
        this.engineGain.gain.setTargetAtTime(isBoosting ? 0.068 : 0.045, now, 0.06);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      }
    }

    if (
      this.musicVolume <= 0.01 ||
      phase === 'loading' ||
      phase === 'paused' ||
      phase === 'gameover'
    ) {
      return;
    }

    // 2. Adaptive Web Audio Dynamic Soundtrack Sequencer
    const intensity =
      phase === 'title' ? 0.25 : Math.min(1, (speedKmh - 120) / 160 + (isBoosting ? 0.35 : 0));
    const baseBpm = this.mood === 'turbo' ? 136 : this.mood === 'nocturne' ? 118 : 124;
    const bpm = baseBpm + intensity * 20;
    const stepDuration = 60 / bpm / 4; // 16th note

    this.stepTimer += dt;
    while (this.stepTimer >= stepDuration) {
      this.stepTimer -= stepDuration;
      this.triggerSequencerStep(this.currentStep, phase, intensity, isBoosting, isDrafting);
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private triggerSequencerStep(
    step: number,
    phase: GamePhase,
    intensity: number,
    isBoosting: boolean,
    isDrafting: boolean
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const roots =
      this.mood === 'turbo'
        ? [49.0, 43.65, 38.89, 43.65] // G1 - F1 - Eb1 - F1
        : this.mood === 'nocturne'
        ? [36.71, 32.7, 29.14, 32.7] // D1 - C1 - Bb0 - C1
        : [43.65, 38.89, 34.65, 32.7]; // F1 - Eb1 - Db1 - C1

    const bar = Math.floor(step / 8);
    const rootFreq = roots[bar % 4];

    // Driving analog bassline
    const bassHit = this.mood === 'turbo' ? step % 2 === 0 || step % 8 === 7 : step % 2 === 0;
    if (bassHit) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = this.mood === 'nocturne' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(step % 4 === 2 ? rootFreq * 2 : rootFreq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(phase === 'title' ? 320 : 480 + intensity * 1250, now);
      filter.frequency.exponentialRampToValueAtTime(175, now + 0.14);

      gain.gain.setValueAtTime(phase === 'title' ? 0.12 : 0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Dynamic arpeggio
    if (phase === 'playing' && (intensity > 0.2 || step % 2 === 0)) {
      const arpIntervals =
        this.mood === 'nocturne'
          ? [4, 6, 7, 10, 12, 10, 7, 6]
          : [4, 6, 8, 12, 8, 6, 10, 12];
      const noteFreq = rootFreq * arpIntervals[step % 8];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isBoosting || this.mood === 'turbo' ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(noteFreq, now);

      const amp = (isBoosting ? 0.11 : isDrafting ? 0.085 : 0.06) * (0.5 + intensity * 0.5);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // Kick
    if (phase === 'playing' && step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Snare
    if (phase === 'playing' && step % 8 === 4) {
      this.triggerNoiseBurst(0.09, 1400, 0.22, this.musicGain);
    }

    // Hi-hat
    if (phase === 'playing' && intensity > 0.35 && step % 2 === 1) {
      this.triggerNoiseBurst(0.035, 6500, 0.08, this.musicGain);
    }
  }

  private triggerNoiseBurst(duration: number, highpassHz: number, volume: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
  }

  public playSpark(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    this.triggerNoiseBurst(0.11, 3200 * pitchJitter, 0.24, this.sfxGain);
  }

  public playBump(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(0.32 * Math.max(0.4, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
    this.triggerNoiseBurst(0.08, 900, 0.18 * intensity, this.sfxGain);
  }

  public playNitroStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.26);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playOvertake(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  public playFinishFanfare(podium: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = podium ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 493.88, 587.33];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.2, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playPickupNitro(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playSpeedPad(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.24);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playShieldPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  public playShieldBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playBombLaunch(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playExplosion(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.36);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
    this.triggerNoiseBurst(0.26, 480, 0.28, this.sfxGain);
  }

  public playFlightStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.14, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.14);
    }
    const dur = isGo ? 0.36 : 0.18;
    gain.gain.setValueAtTime(isGo ? 0.28 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
