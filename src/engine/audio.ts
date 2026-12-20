import { EnergyType, Rarity } from '../data/types';

export type BgTrackId = 'mix' | 'gpt' | 'sethron';

const BASE_URL = import.meta.env.BASE_URL || '/';

export const BG_TRACK_SOURCES = [
  {
    id: 'gpt' as const,
    title: 'MONTAGEM GPT',
    src: `${BASE_URL}assets/aistudio/MONTAGEM_GPT_7dd7dcb2.mp3`,
  },
  {
    id: 'sethron' as const,
    title: 'MONTAGEM SETHRON (Slowed)',
    src: `${BASE_URL}assets/aistudio/MONTAGEM_SETHRON__ALT_VERSION_SLOWED__b8e082a0.mp3`,
  },
] as const;

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private bgmAudio: HTMLAudioElement | null = null;
  private bgmEnabled = true;
  private bgmTrack: BgTrackId = 'mix';
  private bgmMixIndex = 0;
  private bgmDucked = false;
  private readonly bgmBaseVolume = 0.26;
  private bgmListenersBound = false;

  public bindAutoplayUnlock() {
    if (this.bgmListenersBound || typeof window === 'undefined') return;
    this.bgmListenersBound = true;
    const unlock = () => {
      this.ensureBgmPlaying();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private getTargetBgmSrc(): string {
    if (this.bgmTrack === 'gpt') return BG_TRACK_SOURCES[0].src;
    if (this.bgmTrack === 'sethron') return BG_TRACK_SOURCES[1].src;
    return BG_TRACK_SOURCES[this.bgmMixIndex % BG_TRACK_SOURCES.length].src;
  }

  private isSameAudioSrc(currentSrc: string, targetSrc: string): boolean {
    const cleanTarget = targetSrc.replace(/^\.\//, '');
    return currentSrc.endsWith(cleanTarget);
  }

  public getCurrentTrackLabel(): string {
    if (!this.bgmEnabled) return 'BGM Off';
    if (this.bgmTrack === 'gpt') return BG_TRACK_SOURCES[0].title;
    if (this.bgmTrack === 'sethron') return BG_TRACK_SOURCES[1].title;
    return BG_TRACK_SOURCES[this.bgmMixIndex % BG_TRACK_SOURCES.length].title;
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio(this.getTargetBgmSrc());
      audio.preload = 'auto';
      audio.volume = this.bgmDucked ? 0.08 : this.bgmBaseVolume;
      audio.loop = this.bgmTrack !== 'mix';
      audio.addEventListener('ended', () => {
        if (this.bgmTrack === 'mix') {
          this.bgmMixIndex = (this.bgmMixIndex + 1) % BG_TRACK_SOURCES.length;
          audio.src = this.getTargetBgmSrc();
          audio.load();
        }
        if (this.bgmEnabled) {
          audio.play().catch(() => {});
        }
      });
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  public ensureBgmPlaying() {
    if (!this.bgmEnabled) return;
    const audio = this.ensureAudioElement();
    if (!audio) return;
    const targetSrc = this.getTargetBgmSrc();
    if (!this.isSameAudioSrc(audio.src, targetSrc)) {
      audio.src = targetSrc;
      audio.load();
    }
    audio.loop = this.bgmTrack !== 'mix';
    audio.volume = this.bgmDucked ? 0.08 : this.bgmBaseVolume;
    if (audio.paused) {
      audio.play().catch(() => {});
    }
  }

  public setBgmConfig(enabled: boolean, track: BgTrackId) {
    const trackChanged = this.bgmTrack !== track;
    this.bgmEnabled = enabled;
    this.bgmTrack = track;

    if (!this.bgmAudio && !enabled) return;
    const audio = this.ensureAudioElement();
    if (!audio) return;

    audio.loop = track !== 'mix';
    audio.volume = this.bgmDucked ? 0.08 : this.bgmBaseVolume;

    if (!enabled) {
      if (!audio.paused) audio.pause();
      return;
    }

    const nextSrc = this.getTargetBgmSrc();
    if (trackChanged && !this.isSameAudioSrc(audio.src, nextSrc)) {
      audio.src = nextSrc;
      audio.currentTime = 0;
      audio.load();
    }
    if (audio.paused || trackChanged) {
      audio.play().catch(() => {});
    }
  }

  public setBgmDuck(ducked: boolean) {
    this.bgmDucked = ducked;
    if (this.bgmAudio) {
      this.bgmAudio.volume = ducked ? 0.08 : this.bgmBaseVolume;
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, highpass: number, lowpass: number, volume = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpass;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lowpass;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playPackSelect() {
    this.playTone(320, 460, 0.09, 'triangle', 0.05);
  }

  public playPackTear() {
    // Crisp metallic foil ripping sound
    this.playNoise(0.28, 1800, 6800, 0.14);
    this.playNoise(0.16, 2800, 8200, 0.1, 0.09);
    this.playTone(220, 520, 0.18, 'sawtooth', 0.025, 0.05);
    // Burst release
    this.playTone(440, 880, 0.3, 'triangle', 0.06, 0.2);
    this.playTone(660, 1320, 0.35, 'sine', 0.045, 0.24);
  }

  public playCardFlip() {
    this.playNoise(0.09, 1200, 4200, 0.05);
    this.playTone(240, 170, 0.07, 'sine', 0.03);
  }

  public playBoxOpen() {
    this.playNoise(0.22, 600, 3200, 0.09);
    const notes = [329.63, 440, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.48, 'triangle', 0.065, i * 0.055);
    });
  }

  private cutsceneBus: GainNode | null = null;

  public stopCutsceneBuildUp() {
    if (!this.ctx || !this.cutsceneBus) return;
    try {
      const now = this.ctx.currentTime;
      this.cutsceneBus.gain.cancelScheduledValues(now);
      this.cutsceneBus.gain.setValueAtTime(this.cutsceneBus.gain.value, now);
      this.cutsceneBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    } catch {
      // ignore audio ramp errors
    }
    this.cutsceneBus = null;
  }

  public playCutsceneBuildUp(tier: 1 | 2 | 3 | 4, chargeDuration: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopCutsceneBuildUp();

    const bus = ctx.createGain();
    const now = ctx.currentTime;
    bus.gain.setValueAtTime(1.0, now);
    bus.connect(ctx.destination);
    this.cutsceneBus = bus;

    // 1. Sub-bass rising tension riser
    const riserOsc = ctx.createOscillator();
    const riserGain = ctx.createGain();
    riserOsc.type = 'sawtooth';
    riserOsc.frequency.setValueAtTime(tier === 4 ? 48 : 55, now);
    riserOsc.frequency.exponentialRampToValueAtTime(tier >= 4 ? 360 : tier === 3 ? 280 : 210, now + chargeDuration);

    const riserFilter = ctx.createBiquadFilter();
    riserFilter.type = 'lowpass';
    riserFilter.frequency.setValueAtTime(180, now);
    riserFilter.frequency.exponentialRampToValueAtTime(tier >= 4 ? 3400 : tier === 3 ? 2400 : 1650, now + chargeDuration);

    riserGain.gain.setValueAtTime(0.0001, now);
    riserGain.gain.linearRampToValueAtTime(tier >= 4 ? 0.095 : tier === 3 ? 0.075 : 0.055, now + chargeDuration * 0.85);
    riserGain.gain.exponentialRampToValueAtTime(0.0001, now + chargeDuration + 0.04);

    riserOsc.connect(riserFilter);
    riserFilter.connect(riserGain);
    riserGain.connect(bus);
    riserOsc.start(now);
    riserOsc.stop(now + chargeDuration + 0.06);

    // 2. Heartbeat anticipation pulses leading to the drop
    const beats =
      tier === 4
        ? [0.02, 0.34, 0.64, 0.9, 1.12, 1.32]
        : tier === 3
        ? [0.02, 0.36, 0.68, 0.96, 1.2]
        : tier === 2
        ? [0.02, 0.36, 0.68, 0.96]
        : [0.02, 0.38, 0.72];
    beats.forEach((delay, idx) => {
      if (delay >= chargeDuration - 0.1) return;
      const t = now + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118 + idx * 14, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 + idx * 0.015, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.26);
    });

    // 3. Ascending crystal arpeggio shimmer
    const scale =
      tier === 4
        ? [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093]
        : tier === 3
        ? [392, 493.88, 587.33, 739.99, 880, 1174.66, 1479.98]
        : tier === 2
        ? [329.63, 440, 523.25, 659.25, 880, 1046.5]
        : [293.66, 392, 493.88, 587.33, 783.99];
    const step = (chargeDuration * 0.88) / scale.length;
    scale.forEach((freq, i) => {
      const t = now + 0.06 + i * step;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t + 0.26);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.044 + i * 0.005, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playCutsceneDrop(rarity: Rarity) {
    this.stopCutsceneBuildUp();
    // Sub-bass impact boom + crystalline burst + full rarity chord
    this.playTone(115, 28, 0.58, 'sine', 0.16);
    this.playTone(180, 46, 0.36, 'triangle', 0.09);
    this.playNoise(0.42, 2400, 11000, 0.12);
    this.playReveal(rarity);
  }

  public playGodPackDrop() {
    this.stopCutsceneBuildUp();
    // Twin cosmic sub-bass drops + white-noise prism shatter + golden 10-note fanfare
    this.playTone(130, 24, 0.72, 'sine', 0.18);
    this.playTone(220, 40, 0.45, 'triangle', 0.11, 0.03);
    this.playNoise(0.6, 2000, 12000, 0.14);
    const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.015, 0.95, 'sine', 0.068, i * 0.048);
      this.playTone(n * 0.5, n * 0.5, 0.8, 'triangle', 0.042, i * 0.048 + 0.02);
    });
  }

  public playReveal(rarity: Rarity) {
    if (rarity === 'Galaxy Secret') {
      const notes = [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.015, 0.85, 'sine', 0.065, i * 0.055);
        this.playTone(n * 0.5, n * 0.5, 0.72, 'triangle', 0.04, i * 0.055 + 0.03);
      });
      this.playNoise(0.45, 3600, 10000, 0.065, 0.08);
    } else if (rarity === 'Prismatic Tera') {
      const notes = [587.33, 739.99, 880, 1174.66, 1479.98, 1760];
      notes.forEach((n, i) => {
        this.playTone(n, n, 0.7, 'sine', 0.065, i * 0.05);
        this.playTone(n * 1.5, n * 1.5, 0.55, 'triangle', 0.03, i * 0.05 + 0.04);
      });
      this.playNoise(0.35, 4800, 10500, 0.06, 0.06);
    } else if (rarity === 'Rainbow Rare') {
      const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.005, 0.68, 'triangle', 0.062, i * 0.052);
      });
      this.playNoise(0.32, 4000, 9500, 0.05, 0.07);
    } else if (rarity === 'Hyper Rare') {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, i) => {
        this.playTone(n, n * 1.005, 0.65, 'triangle', 0.065, i * 0.06);
        this.playTone(n * 2, n * 2, 0.55, 'sine', 0.025, i * 0.06 + 0.02);
      });
      this.playNoise(0.32, 4200, 9500, 0.05, 0.08);
    } else if (rarity === 'Illustration Rare') {
      const notes = [440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((n, i) => {
        this.playTone(n, n, 0.52, 'sine', 0.06, i * 0.055);
      });
      this.playNoise(0.2, 3600, 8800, 0.04, 0.06);
    } else if (rarity === 'Ultra Rare') {
      const notes = [392, 523.25, 659.25, 783.99];
      notes.forEach((n, i) => {
        this.playTone(n, n, 0.42, 'triangle', 0.06, i * 0.05);
      });
    } else if (rarity === 'Holo Rare' || rarity === 'Reverse Holo') {
      this.playTone(587.33, 587.33, 0.25, 'sine', 0.045);
      this.playTone(880, 880, 0.35, 'sine', 0.04, 0.05);
    } else if (rarity === 'Rare') {
      this.playTone(493.88, 587.33, 0.16, 'triangle', 0.035);
    } else {
      this.playCardFlip();
    }
  }

  public playAttack(type: EnergyType) {
    switch (type) {
      case 'Fire':
        this.playNoise(0.26, 400, 2600, 0.14);
        this.playTone(220, 70, 0.25, 'sawtooth', 0.07);
        break;
      case 'Lightning':
        this.playTone(920, 180, 0.16, 'sawtooth', 0.08);
        this.playTone(1440, 320, 0.14, 'square', 0.04, 0.04);
        this.playNoise(0.12, 2400, 7600, 0.09, 0.02);
        break;
      case 'Water':
        this.playNoise(0.28, 700, 3800, 0.11);
        this.playTone(360, 140, 0.22, 'sine', 0.06);
        break;
      case 'Psychic':
        this.playTone(520, 880, 0.24, 'sine', 0.06);
        this.playTone(760, 340, 0.28, 'triangle', 0.05, 0.04);
        break;
      case 'Fighting':
      case 'Metal':
        this.playTone(140, 48, 0.22, 'triangle', 0.12);
        this.playNoise(0.14, 200, 1400, 0.13);
        break;
      default:
        this.playTone(320, 95, 0.18, 'triangle', 0.09);
        this.playNoise(0.12, 900, 3000, 0.07);
    }
  }

  public playKo() {
    this.playTone(320, 58, 0.45, 'sawtooth', 0.08);
    this.playNoise(0.35, 300, 2200, 0.1, 0.04);
  }

  public playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, n, 0.45, 'triangle', 0.075, i * 0.09));
  }

  public playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.playTone(n, n * 0.98, 0.4, 'sine', 0.06, i * 0.11));
  }

  public playUiClick() {
    this.playTone(460, 520, 0.05, 'sine', 0.03);
  }

  public playFootstep() {
    this.playNoise(0.045, 250, 950, 0.022);
  }

  public playWheelTick() {
    this.playTone(760, 420, 0.035, 'triangle', 0.035);
  }

  public playGradeReveal(grade: 8 | 9 | 9.5 | 10) {
    if (grade === 10) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, i) => this.playTone(n, n * 1.01, 0.55, 'triangle', 0.065, i * 0.06));
      this.playNoise(0.3, 4200, 9800, 0.05, 0.08);
    } else if (grade === 9.5) {
      [440, 554.37, 659.25, 880].forEach((n, i) => this.playTone(n, n, 0.42, 'sine', 0.055, i * 0.06));
    } else {
      this.playTone(392, 523.25, 0.25, 'triangle', 0.045);
    }
  }

  public playQuestComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.playTone(n, n, 0.28, 'sine', 0.055, i * 0.055));
  }

  public playLevelUp() {
    [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((n, i) =>
      this.playTone(n, n * 1.01, 0.45, 'triangle', 0.065, i * 0.065)
    );
  }

  public playPhoneOpen() {
    this.playTone(580, 740, 0.08, 'sine', 0.045);
    this.playTone(880, 1020, 0.09, 'sine', 0.035, 0.045);
  }

  public playBidTick() {
    this.playTone(620, 820, 0.06, 'triangle', 0.045);
  }

  public playCashRegister() {
    this.playTone(987.77, 987.77, 0.09, 'sine', 0.055);
    this.playTone(1318.51, 1318.51, 0.24, 'triangle', 0.065, 0.06);
  }

  public playJackpot() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.32, 'triangle', 0.065, i * 0.055);
    });
    this.playNoise(0.25, 3600, 9000, 0.05, 0.05);
  }
}

export const soundEngine = new SoundEngine();

