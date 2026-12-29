// Procedural WebAudio Lo-Fi & SFX Synthesizer (zero external audio file dependencies)

class IslandAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicOn = false;
  private sfxOn = true;
  private wavesOn = false;
  private wavesNode: AudioBufferSourceNode | null = null;
  private wavesGain: GainNode | null = null;
  private chordIndex = 0;

  private readonly chords: number[][] = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Browser autoplay policy: will resume cleanly on next user gesture
      });
    }

    return this.ctx;
  }

  public unlockFromGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicOn && this.musicTimer === null) {
      this.startMusicLoop();
    }
    if (this.wavesOn && !this.wavesNode) {
      this.startWaves();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicOn = enabled;
    if (enabled) {
      this.ensureContext();
      this.startMusicLoop();
      this.setAmbientWavesEnabled(true);
    } else {
      this.stopMusicLoop();
      this.setAmbientWavesEnabled(false);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxOn = enabled;
  }

  public setAmbientWavesEnabled(enabled: boolean): void {
    this.wavesOn = enabled;
    if (enabled) {
      this.startWaves();
    } else {
      this.stopWaves();
    }
  }

  public playNote(freq: number, delaySec = 0, durationSec = 0.28, gainPeak = 0.08): void {
    if (!this.sfxOn) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  public playTap(): void {
    this.playNote(523.25, 0, 0.11, 0.055);
  }

  public playComplete(): void {
    this.playNote(523.25, 0, 0.22, 0.075);
    this.playNote(659.25, 0.08, 0.26, 0.075);
    this.playNote(783.99, 0.16, 0.34, 0.07);
  }

  public playUndo(): void {
    this.playNote(392.0, 0, 0.14, 0.05);
    this.playNote(329.63, 0.07, 0.18, 0.045);
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playNote(f, idx * 0.1, 0.42, 0.09);
    });
  }

  private playLofiChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const chord = this.chords[this.chordIndex % this.chords.length];
    this.chordIndex += 1;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.032, now + 0.45);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    filter.connect(master);
    master.connect(ctx.destination);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 4, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 3.5);
    });
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;
    this.playLofiChord();
    this.musicTimer = window.setInterval(() => {
      if (this.musicOn) {
        this.playLofiChord();
      }
    }, 3600);
  }

  private stopMusicLoop(): void {
    if (typeof window !== 'undefined' && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startWaves(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || this.wavesNode) return;

    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.5;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.015, ctx.currentTime);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.wavesNode = source;
    this.wavesGain = gain;
  }

  private stopWaves(): void {
    if (this.wavesNode) {
      try {
        this.wavesNode.stop();
        this.wavesNode.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.wavesNode = null;
    }
    if (this.wavesGain) {
      this.wavesGain.disconnect();
      this.wavesGain = null;
    }
  }
}

export const audioEngine = new IslandAudioEngine();
