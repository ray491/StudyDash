export type SynthSfxName = 'powerup' | 'smash';

export type SfxName =
  | 'move'
  | 'jump'
  | 'slide'
  | 'crash'
  | 'quiz'
  | 'tick'
  | 'correct'
  | 'wrong'
  | 'revive'
  | 'gameover'
  | 'star'
  | 'streak'
  | 'milestone'
  | SynthSfxName;

export interface PlayOptions {
  /** Playback rate. 1 is the recorded pitch, 1.06 is one semitone up. */
  pitch?: number;
  /** Extra gain for this one play. 1 leaves the sound unchanged. */
  volume?: number;
}

interface ManifestFile {
  path: string;
  variant: number;
}

interface ManifestSound {
  id: string;
  files: ManifestFile[];
}

interface SfxManifest {
  sounds: ManifestSound[];
}

const MANIFEST_URL = '/audio/sfx-manifest.json';
const MUSIC_URL = '/audio/music/study-dash-theme.mp3';
const MUSIC_VOLUME = 0.32;
const MUSIC_DUCKED_VOLUME = 0.1;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private raw = new Map<SfxName, ArrayBuffer[]>();
  private buffers = new Map<SfxName, AudioBuffer[]>();
  private lastVariant = new Map<SfxName, number>();
  private preloadPromise: Promise<void> | null = null;
  private unlockPromise: Promise<void> | null = null;
  private unlocked = false;
  private decoded = false;

  private music: HTMLAudioElement | null = null;
  private musicWanted = false;
  private musicTarget = MUSIC_VOLUME;
  private musicVolume = MUSIC_VOLUME;
  private fadeTimer: number | null = null;
  private rumbleGain: GainNode | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private resumeMusicOnShow = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!this.music) return;
      if (document.hidden) {
        if (!this.music.paused) {
          this.music.pause();
          this.resumeMusicOnShow = true;
        }
      } else if (this.resumeMusicOnShow) {
        this.resumeMusicOnShow = false;
        this.playMusicElement();
      }
    });
  }

  preload(): void {
    if (this.preloadPromise) return;
    this.preloadPromise = (async () => {
      try {
        const response = await fetch(MANIFEST_URL);
        if (!response.ok) throw new Error(`manifest HTTP ${response.status}`);
        const manifest = (await response.json()) as SfxManifest;
        await Promise.all(
          manifest.sounds.map(async (sound) => {
            const entries = await Promise.all(
              sound.files.map(async (file) => {
                const res = await fetch(`/audio/${file.path}`);
                if (!res.ok) throw new Error(`${file.path} HTTP ${res.status}`);
                return res.arrayBuffer();
              }),
            );
            this.raw.set(sound.id as SfxName, entries);
          }),
        );
      } catch (error) {
        console.warn('[audio] Sound effects could not load:', error);
      }
    })();
  }

  unlock(): void {
    if (this.unlocked) {
      void this.ctx?.resume().catch(() => undefined);
      return;
    }
    if (this.unlockPromise) return;
    this.unlockPromise = (async () => {
      this.preload();
      let ctx: AudioContext;
      try {
        ctx = new AudioContext({ sampleRate: 48000 });
      } catch {
        ctx = new AudioContext();
      }
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.sfxEnabled ? 1 : 0;
      this.master.connect(ctx.destination);
      await ctx.resume().catch(() => undefined);
      await this.preloadPromise;

      if (!this.decoded) {
        for (const [name, entries] of this.raw) {
          const decoded = await Promise.all(
            entries.map((data) => ctx.decodeAudioData(data).catch(() => null)),
          );
          const usable = decoded.filter((buffer): buffer is AudioBuffer => buffer !== null);
          if (usable.length > 0) this.buffers.set(name, usable);
        }
        this.decoded = true;
      }

      this.unlocked = true;
      if (this.musicWanted) this.playMusicElement();
    })().catch((error) => {
      console.warn('[audio] Audio could not start:', error);
      this.unlockPromise = null;
    });
  }

  play(name: SfxName, options?: PlayOptions): void {
    if (!this.sfxEnabled || !this.ctx || !this.master || this.ctx.state !== 'running') return;
    const pitch = Math.min(2, Math.max(0.5, options?.pitch ?? 1));
    const volume = Math.min(1.5, Math.max(0, options?.volume ?? 1));
    const list = this.buffers.get(name);
    if (!list || list.length === 0) {
      if (name === 'powerup' || name === 'smash') this.playSynth(name, pitch, volume);
      return;
    }
    let index = Math.floor(Math.random() * list.length);
    if (list.length > 1 && index === this.lastVariant.get(name)) {
      index = (index + 1) % list.length;
    }
    this.lastVariant.set(name, index);
    const source = this.ctx.createBufferSource();
    source.buffer = list[index];
    source.playbackRate.value = pitch;
    if (volume === 1) {
      source.connect(this.master);
    } else {
      const gain = this.ctx.createGain();
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(this.master);
    }
    source.start();
  }

  /** Short cues made with Web Audio nodes, so power-ups need no extra sound files. */
  private playSynth(name: SynthSfxName, pitch: number, volume: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const out = ctx.createGain();
    out.gain.value = volume;
    out.connect(master);
    const start = ctx.currentTime + 0.01;

    if (name === 'powerup') {
      // Bright four-note rise: C6, E6, G6, C7. The pitch picks the power-up flavor.
      const notes = [1046.5, 1318.51, 1567.98, 2093];
      notes.forEach((hz, i) => {
        const at = start + i * 0.06;
        const last = i === notes.length - 1;
        const osc = ctx.createOscillator();
        osc.type = last ? 'triangle' : 'square';
        osc.frequency.setValueAtTime(hz * pitch, at);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(last ? 0.3 : 0.16, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + (last ? 0.38 : 0.2));
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(5200, at);
        osc.connect(gain);
        gain.connect(filter);
        filter.connect(out);
        osc.start(at);
        osc.stop(at + 0.42);
      });
      return;
    }

    // Smash: a falling thump plus a short band-passed noise crunch.
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(190 * pitch, start);
    thump.frequency.exponentialRampToValueAtTime(58 * pitch, start + 0.16);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, start);
    thumpGain.gain.exponentialRampToValueAtTime(0.42, start + 0.012);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    thump.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(start);
    thump.stop(start + 0.22);

    const length = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.1;
    band.frequency.setValueAtTime(2400 * pitch, start);
    band.frequency.exponentialRampToValueAtTime(480, start + 0.18);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.36, start);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(start);
  }

  /** Low engine rumble for a large vehicle passing close to the runner. Pass 0 to fade it out. */
  setRumble(level: number): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    if (level <= 0.001 && !this.rumbleGain) return;
    if (!this.rumbleGain) {
      const ctx = this.ctx;
      const sampleCount = Math.floor(ctx.sampleRate * 2);
      const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < sampleCount; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 115;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 46;
      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.24;
      source.connect(filter);
      filter.connect(gain);
      osc.connect(oscGain);
      oscGain.connect(gain);
      gain.connect(this.master);
      source.start();
      osc.start();
      this.rumbleGain = gain;
    }
    const volume = this.sfxEnabled ? Math.min(0.6, Math.max(0, level)) * 0.55 : 0;
    this.rumbleGain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.09);
  }

  startMusic(): void {
    this.musicWanted = true;
    this.resumeMusicOnShow = false;
    if (!this.music) {
      const music = new Audio(MUSIC_URL);
      music.loop = true;
      music.preload = 'auto';
      music.volume = this.musicEnabled ? MUSIC_VOLUME : 0;
      this.music = music;
    }
    this.fadeMusicTo(MUSIC_VOLUME, 300);
    if (this.music.paused && this.musicEnabled) {
      this.music.volume = this.musicVolume;
      void this.music.play().catch(() => undefined);
    }
  }

  duckMusic(ducked: boolean): void {
    this.fadeMusicTo(ducked ? MUSIC_DUCKED_VOLUME : MUSIC_VOLUME, 180);
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.resumeMusicOnShow = false;
    this.clearFade();
    this.musicTarget = MUSIC_VOLUME;
    this.musicVolume = this.musicEnabled ? 0 : MUSIC_VOLUME;
    if (this.music) {
      this.music.pause();
      this.music.currentTime = 0;
      this.music.volume = this.musicVolume;
    }
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  setMusicEnabled(enabled: boolean): void {
    if (this.musicEnabled === enabled) return;
    this.musicEnabled = enabled;
    if (!enabled) {
      this.clearFade();
      if (this.music) this.music.volume = 0;
      this.musicVolume = 0;
      return;
    }
    if (!this.music) return;
    this.music.volume = 0;
    this.musicVolume = 0;
    if (this.musicWanted) {
      void this.music.play().catch(() => undefined);
      this.fadeMusicTo(this.musicTarget, 150);
    }
  }

  setSfxEnabled(enabled: boolean): void {
    if (this.sfxEnabled === enabled) return;
    this.sfxEnabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? 1 : 0, this.ctx.currentTime, 0.01);
    }
  }

  private playMusicElement(): void {
    if (!this.music || !this.musicWanted || !this.musicEnabled) return;
    if (this.music.paused) {
      this.music.volume = this.musicVolume;
      void this.music.play().catch(() => undefined);
    }
  }

  private fadeMusicTo(target: number, ms: number): void {
    this.musicTarget = target;
    this.clearFade();
    if (!this.music) return;
    if (!this.musicEnabled) {
      this.music.volume = 0;
      this.musicVolume = 0;
      return;
    }
    const start = this.music.volume;
    if (ms <= 0) {
      this.music.volume = target;
      this.musicVolume = target;
      return;
    }
    const startedAt = performance.now();
    this.fadeTimer = window.setInterval(() => {
      if (!this.music) {
        this.clearFade();
        return;
      }
      const t = Math.min(1, (performance.now() - startedAt) / ms);
      const value = start + (target - start) * t;
      this.music.volume = Math.max(0, Math.min(1, value));
      this.musicVolume = this.music.volume;
      if (t >= 1) this.clearFade();
    }, 30);
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }
}

export const audio = new AudioEngine();
