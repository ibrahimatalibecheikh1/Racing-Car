import type { GamePhase } from '../game/raceEngine';
import type { SoundtrackMood } from '../game/settings';

export class DynamicSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Upgraded V10/V12 luxury supercar engine synth nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineOsc3: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private lastGear = 1;

  // Continuous speed wind + nitro/flight turbine jet layer
  private airNoiseSrc: AudioBufferSourceNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private airGain: GainNode | null = null;

  // Dynamic adaptive synthwave sequencer state
  private stepTimer = 0;
  private currentStep = 0;
  private muted = false;
  private musicVolume = 0.78;
  private sfxVolume = 0.9;
  private mood: SoundtrackMood = 'synthwave';

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.58, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.75, this.ctx.currentTime, 0.04);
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

      // Mastering compressor/limiter for punchy, balanced arcade mix with zero clipping
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.58;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume * 0.75;
      this.sfxGain.connect(this.masterGain);

      // Richer 3-oscillator V10/V12 supercar engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 220;
      this.engineFilter.Q.value = 1.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 60;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 120;

      this.engineOsc3 = this.ctx.createOscillator();
      this.engineOsc3.type = 'sine';
      this.engineOsc3.frequency.value = 30;

      const osc1Trim = this.ctx.createGain();
      osc1Trim.gain.value = 0.36;
      const osc2Trim = this.ctx.createGain();
      osc2Trim.gain.value = 0.42;
      const osc3Trim = this.ctx.createGain();
      osc3Trim.gain.value = 0.55;

      this.engineOsc1.connect(osc1Trim);
      this.engineOsc2.connect(osc2Trim);
      this.engineOsc3.connect(osc3Trim);
      osc1Trim.connect(this.engineFilter);
      osc2Trim.connect(this.engineFilter);
      osc3Trim.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineOsc3.start();

      // Continuous looping wind / nitro jet / flight turbine noise bed
      const noiseLen = Math.floor(this.ctx.sampleRate * 2.0);
      const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < noiseLen; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.8;
      }
      this.airNoiseSrc = this.ctx.createBufferSource();
      this.airNoiseSrc.buffer = noiseBuf;
      this.airNoiseSrc.loop = true;

      this.airFilter = this.ctx.createBiquadFilter();
      this.airFilter.type = 'bandpass';
      this.airFilter.frequency.value = 600;
      this.airFilter.Q.value = 1.2;

      this.airGain = this.ctx.createGain();
      this.airGain.gain.value = 0;

      this.airNoiseSrc.connect(this.airFilter);
      this.airFilter.connect(this.airGain);
      this.airGain.connect(this.sfxGain);
      this.airNoiseSrc.start();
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
    isDrafting: boolean,
    isFlying = false
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Luxury V10/V12 engine synth with dynamic 6-speed gear shifts & exhaust pop
    if (
      this.engineGain &&
      this.engineOsc1 &&
      this.engineOsc2 &&
      this.engineOsc3 &&
      this.engineFilter
    ) {
      if (phase === 'playing' && this.sfxVolume > 0.01 && speedKmh >= 5) {
        const gearSpan = 46;
        const currentGear = Math.min(6, Math.max(1, Math.floor(speedKmh / gearSpan) + 1));
        if (currentGear > this.lastGear && speedKmh > 65) {
          this.playGearShift();
        }
        this.lastGear = currentGear;

        const speedInGear = (speedKmh % gearSpan) / gearSpan;
        const gearRatio = 0.55 + speedInGear * 0.85 + (isBoosting ? 0.24 : 0) + (isFlying ? 0.14 : 0);
        const baseFreq = 52 + gearRatio * 56 + (speedKmh / 340) * 32;

        this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.055);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.503, now, 0.055);
        this.engineOsc3.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.055);
        this.engineFilter.frequency.setTargetAtTime(
          isBoosting
            ? 880
            : isFlying
              ? 640
              : 240 + (speedKmh / 320) * 420 + (isDrafting ? 120 : 0),
          now,
          0.06
        );
        this.engineGain.gain.setTargetAtTime(
          isBoosting ? 0.115 : isFlying ? 0.085 : 0.078,
          now,
          0.06
        );
      } else {
        this.lastGear = 1;
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    // 2. Speed wind, drafting slipstream, nitro jet roar & flight turbine whoosh
    if (this.airGain && this.airFilter) {
      if (phase === 'playing' && this.sfxVolume > 0.01 && (speedKmh > 120 || isBoosting || isFlying)) {
        const speedAir = Math.max(0, Math.min(1, (speedKmh - 120) / 220));
        const targetAirGain =
          isBoosting ? 0.22 : isFlying ? 0.18 : isDrafting ? 0.12 : speedAir * 0.085;
        const targetAirFreq =
          isBoosting ? 1850 : isFlying ? 1150 : 480 + speedAir * 920;
        this.airFilter.frequency.setTargetAtTime(targetAirFreq, now, 0.08);
        this.airGain.gain.setTargetAtTime(targetAirGain, now, 0.08);
      } else {
        this.airGain.gain.setTargetAtTime(0, now, 0.1);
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

    // 3. Adaptive Web Audio Dynamic Soundtrack Sequencer
    const intensity =
      phase === 'title'
        ? 0.28
        : Math.max(
            0,
            Math.min(1, (speedKmh - 110) / 170 + (isBoosting ? 0.35 : 0) + (isFlying ? 0.2 : 0))
          );
    const baseBpm = this.mood === 'turbo' ? 136 : this.mood === 'nocturne' ? 118 : 126;
    const bpm = baseBpm + intensity * 20;
    const stepDuration = 60 / bpm / 4;

    this.stepTimer += dt;
    while (this.stepTimer >= stepDuration) {
      this.stepTimer -= stepDuration;
      this.triggerSequencerStep(this.currentStep, phase, intensity, isBoosting, isDrafting, isFlying);
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private triggerSequencerStep(
    step: number,
    phase: GamePhase,
    intensity: number,
    isBoosting: boolean,
    isDrafting: boolean,
    isFlying: boolean
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const roots =
      this.mood === 'turbo'
        ? [49.0, 43.65, 38.89, 43.65]
        : this.mood === 'nocturne'
        ? [36.71, 32.7, 29.14, 32.7]
        : [43.65, 38.89, 34.65, 32.7];

    const bar = Math.floor(step / 8);
    const rootFreq = roots[bar % 4];

    // Warm lush synthwave pad chord on bar downbeats
    if (step % 8 === 0) {
      const chordMults = this.mood === 'nocturne' ? [2, 2.38, 3] : [2, 2.5, 3];
      chordMults.forEach((mult) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(rootFreq * mult, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(phase === 'title' ? 520 : isFlying ? 1400 : 780 + intensity * 600, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(phase === 'title' ? 0.038 : 0.052, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.0);
      });
    }

    // Driving analog octave bassline
    const bassHit = this.mood === 'turbo' ? step % 2 === 0 || step % 8 === 7 : step % 2 === 0;
    if (bassHit) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = this.mood === 'nocturne' ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(step % 4 === 2 ? rootFreq * 2 : rootFreq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(phase === 'title' ? 360 : 540 + intensity * 1350, now);
      filter.frequency.exponentialRampToValueAtTime(185, now + 0.14);

      gain.gain.setValueAtTime(phase === 'title' ? 0.14 : 0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Sparkling dynamic arpeggio
    if (phase === 'playing' && (intensity > 0.18 || step % 2 === 0)) {
      const arpIntervals =
        this.mood === 'nocturne'
          ? [4, 6, 7, 10, 12, 10, 7, 6]
          : [4, 6, 8, 12, 8, 6, 10, 12];
      const noteFreq = rootFreq * arpIntervals[step % 8] * (isFlying ? 1.5 : 1);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = isBoosting || this.mood === 'turbo' ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(noteFreq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isBoosting ? 2800 : 1900, now);

      const amp = (isBoosting ? 0.11 : isDrafting ? 0.088 : 0.068) * (0.55 + intensity * 0.45);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // Punchy sub-kick
    if (phase === 'playing' && step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.13);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Layered clap/snare
    if (phase === 'playing' && step % 8 === 4) {
      this.triggerNoiseBurst(0.11, 1300, 0.24, this.musicGain);
      this.triggerNoiseBurst(0.055, 2900, 0.12, this.musicGain);
    }

    // Crisp off-beat hi-hat
    if (phase === 'playing' && intensity > 0.3 && step % 2 === 1) {
      this.triggerNoiseBurst(0.036, 6800, 0.09, this.musicGain);
    }
  }

  private triggerNoiseBurst(duration: number, highpassHz: number, volume: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(Math.max(40, highpassHz), now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
  }

  public playGearShift(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(0.055, 750, 0.11, this.sfxGain);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.075);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playSpark(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    this.triggerNoiseBurst(0.11, 3200 * pitchJitter, 0.25, this.sfxGain);
  }

  public playBump(intensity: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    gain.gain.setValueAtTime(0.38 * Math.max(0.4, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
    this.triggerNoiseBurst(0.1, 880, 0.22 * intensity, this.sfxGain);
  }

  public playSpikeDrop(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Metallic spring clank + sharp throw zip
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
    this.triggerNoiseBurst(0.09, 2800, 0.2, this.sfxGain);
  }

  public playSpikeHit(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Tire puncture pop + prolonged air leak hiss
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
    this.triggerNoiseBurst(0.28, 3600, 0.26, this.sfxGain);
  }

  public playAnimalHit(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Heavy impact thump + startled low animal growl
    this.playBump(1.0);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.26);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 3.2;
    gain.gain.setValueAtTime(0.26, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.3);
  }

  public playNitroStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Dual-layer plasma jet ignition whoosh + rising harmonic surge
    this.triggerNoiseBurst(0.32, 1600, 0.28, this.sfxGain);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(180, now);
    osc1.frequency.exponentialRampToValueAtTime(760, now + 0.28);
    osc2.frequency.setValueAtTime(360, now);
    osc2.frequency.exponentialRampToValueAtTime(1140, now + 0.28);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.34);
    osc2.stop(now + 0.34);
  }

  public playOvertake(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  public playFinishFanfare(podium: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = podium
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [392.0, 493.88, 587.33];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.22, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
    if (podium) {
      this.triggerNoiseBurst(0.24, 4200, 0.12, this.sfxGain);
    }
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51, 1567.98].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(idx === 2 ? 0.09 : 0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    });
  }

  public playPickupNitro(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.22);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playSpeedPad(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.triggerNoiseBurst(0.18, 2400, 0.16, this.sfxGain);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.25);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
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
      gain.gain.setValueAtTime(0.15, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  }

  public playShieldBlock(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.2);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playFlightStart(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Turbine lift-off whoosh + shimmering ascending major chord
    this.triggerNoiseBurst(0.38, 1200, 0.22, this.sfxGain);
    [440, 554.37, 659.25, 880, 1108.73].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx >= 3 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t0 + 0.26);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = isGo ? [880, 1174.66, 1760] : [440, 880];
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isGo ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (isGo) {
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.2);
      }
      const dur = isGo ? 0.38 : 0.18;
      gain.gain.setValueAtTime(isGo ? 0.18 / (idx + 1) + 0.06 : 0.16 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
    if (isGo) {
      this.triggerNoiseBurst(0.22, 1800, 0.16, this.sfxGain);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
