import { AmbientPresetId, AudioTrack } from '../types';

/**
 * Self-contained Web Audio API procedural soundscape engine + local audio file player.
 * Works 100% offline with smooth fades and zero external audio CORS failures.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeIntervals: number[] = [];
  private htmlAudio: HTMLAudioElement | null = null;
  private isPlaying = false;
  private volume = 0.48;
  private fadeMultiplier = 1;
  private currentTrack: AudioTrack | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * this.fadeMultiplier;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private stopAllSources(): void {
    for (const id of this.activeIntervals) {
      window.clearInterval(id);
    }
    this.activeIntervals = [];

    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeNodes = [];

    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number, pink = true): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (pink) {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        } else {
          data[i] = white * 0.15;
        }
      }
    }
    return buffer;
  }

  private playSoftNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = 'sine',
    attack = 0.08
  ): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1800, freq * 3.2), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.1), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const hGain = ctx.createGain();
    hGain.gain.value = 0.14;

    osc.connect(filter);
    harmonic.connect(hGain);
    hGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  }

  private startProceduralPreset(preset: AmbientPresetId): void {
    const ctx = this.ensureContext();
    const master = this.masterGain!;

    if (preset === 'rain-lofi') {
      // Layer 1: Gentle pink rain noise filtered smoothly
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.createNoiseBuffer(ctx, 4, true);
      noiseSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 950;
      rainFilter.Q.value = 0.55;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.45;

      noiseSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      noiseSrc.start();
      this.activeNodes.push(noiseSrc, rainFilter, rainGain);

      // Layer 2: Warm distant Rhodes pad chords
      const chords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G6
        [164.81, 246.94, 293.66, 329.63], // Em7
      ];
      let idx = 0;
      const triggerChord = () => {
        if (!this.isPlaying || !this.ctx || !this.masterGain) return;
        const notes = chords[idx % chords.length];
        idx++;
        notes.forEach((f, i) => {
          window.setTimeout(() => {
            if (!this.isPlaying || !this.ctx || !this.masterGain) return;
            this.playSoftNote(this.ctx, this.masterGain, f, 6.4, 0.042, 'sine', 0.65);
          }, i * 160);
        });
      };
      triggerChord();
      this.activeIntervals.push(window.setInterval(triggerChord, 6800));
    } else if (preset === 'felt-piano') {
      // Minimalist contemplative felt piano progression
      const scale = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33];
      const bass = [98.0, 110.0, 130.81, 146.83];
      let step = 0;

      const triggerBar = () => {
        if (!this.isPlaying || !this.ctx || !this.masterGain) return;
        const root = bass[step % bass.length];
        this.playSoftNote(this.ctx, this.masterGain, root, 5.2, 0.08, 'triangle', 0.06);
        const m1 = scale[(step * 2) % scale.length];
        const m2 = scale[(step * 2 + 3) % scale.length];
        const m3 = scale[(step * 3 + 5) % scale.length];
        this.playSoftNote(this.ctx, this.masterGain, m1, 4.2, 0.065, 'sine', 0.05);
        window.setTimeout(() => {
          if (!this.isPlaying || !this.ctx || !this.masterGain) return;
          this.playSoftNote(this.ctx, this.masterGain, m2, 3.8, 0.055, 'sine', 0.05);
        }, 1250);
        window.setTimeout(() => {
          if (!this.isPlaying || !this.ctx || !this.masterGain) return;
          this.playSoftNote(this.ctx, this.masterGain, m3, 4.0, 0.045, 'sine', 0.08);
        }, 2600);
        step++;
      };
      triggerBar();
      this.activeIntervals.push(window.setInterval(triggerBar, 4600));
    } else if (preset === 'ocean-dusk') {
      // Deep ocean waves with slow LFO filter & amplitude swell
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.createNoiseBuffer(ctx, 5, true);
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.32;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11; // ~9 second surf cycle

      const lfoFreqGain = ctx.createGain();
      lfoFreqGain.gain.value = 210;

      const lfoAmpGain = ctx.createGain();
      lfoAmpGain.gain.value = 0.16;

      lfo.connect(lfoFreqGain);
      lfoFreqGain.connect(filter.frequency);
      lfo.connect(lfoAmpGain);
      lfoAmpGain.connect(waveGain.gain);

      noiseSrc.connect(filter);
      filter.connect(waveGain);
      waveGain.connect(master);

      noiseSrc.start();
      lfo.start();
      this.activeNodes.push(noiseSrc, filter, waveGain, lfo, lfoFreqGain, lfoAmpGain);
    } else if (preset === 'coral-reef') {
      // Deep underwater current wash + soft harmonic drift + sporadic rising bubble blips
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = this.createNoiseBuffer(ctx, 5, true);
      waterSrc.loop = true;

      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 210;
      subFilter.Q.value = 1.4;

      const waterGain = ctx.createGain();
      waterGain.gain.value = 0.44;

      const currentLfo = ctx.createOscillator();
      currentLfo.type = 'sine';
      currentLfo.frequency.value = 0.08;
      const currentDepth = ctx.createGain();
      currentDepth.gain.value = 85;
      currentLfo.connect(currentDepth);
      currentDepth.connect(subFilter.frequency);

      waterSrc.connect(subFilter);
      subFilter.connect(waterGain);
      waterGain.connect(master);
      waterSrc.start();
      currentLfo.start();
      this.activeNodes.push(waterSrc, subFilter, waterGain, currentLfo, currentDepth);

      // Gentle underwater warm drone
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 98.0; // G2
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.032;
      drone.connect(droneGain);
      droneGain.connect(master);
      drone.start();
      this.activeNodes.push(drone, droneGain);

      // Soft rising bubble droplets
      const bubbleLoop = window.setInterval(() => {
        if (!this.isPlaying || !this.ctx || !this.masterGain) return;
        if (Math.random() > 0.55) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const startFreq = 260 + Math.random() * 280;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 1.85, now + 0.14);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.025 + Math.random() * 0.02, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.18);
      }, 620);
      this.activeIntervals.push(bubbleLoop);
    } else if (preset === 'hearth-fire') {
      // Warm low rumble + gentle random crackles
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.createNoiseBuffer(ctx, 4, true);
      rumble.loop = true;

      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = 'lowpass';
      lowFilter.frequency.value = 180;

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.55;

      rumble.connect(lowFilter);
      lowFilter.connect(rumbleGain);
      rumbleGain.connect(master);
      rumble.start();
      this.activeNodes.push(rumble, lowFilter, rumbleGain);

      // Subtle warm drone
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 110;
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.035;
      drone.connect(droneGain);
      droneGain.connect(master);
      drone.start();
      this.activeNodes.push(drone, droneGain);

      // Gentle crackle impulses
      const crackleInterval = window.setInterval(() => {
        if (!this.isPlaying || !this.ctx || !this.masterGain) return;
        if (Math.random() > 0.62) return;
        const burst = this.ctx.createBufferSource();
        burst.buffer = this.createNoiseBuffer(this.ctx, 0.03, false);
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800 + Math.random() * 2400;
        const g = this.ctx.createGain();
        const now = this.ctx.currentTime;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.06 + Math.random() * 0.09, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        burst.connect(hp);
        hp.connect(g);
        g.connect(this.masterGain);
        burst.start(now);
      }, 240);
      this.activeIntervals.push(crackleInterval);
    } else if (preset === 'zen-chimes') {
      // Soft harmonic drone + pentatonic wind chimes
      const drone1 = ctx.createOscillator();
      const drone2 = ctx.createOscillator();
      const droneGain = ctx.createGain();
      drone1.type = 'sine';
      drone1.frequency.value = 146.83; // D3
      drone2.type = 'sine';
      drone2.frequency.value = 220.0; // A3
      droneGain.gain.value = 0.035;
      drone1.connect(droneGain);
      drone2.connect(droneGain);
      droneGain.connect(master);
      drone1.start();
      drone2.start();
      this.activeNodes.push(drone1, drone2, droneGain);

      const pentatonic = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const chime = () => {
        if (!this.isPlaying || !this.ctx || !this.masterGain) return;
        const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        this.playSoftNote(this.ctx, this.masterGain, freq, 5.5, 0.038, 'sine', 0.03);
      };
      chime();
      this.activeIntervals.push(window.setInterval(chime, 3400));
    }
  }

  public play(track: AudioTrack, volume: number): void {
    this.volume = volume;
    this.currentTrack = track;
    this.stopAllSources();
    this.isPlaying = true;
    this.applyVolume();

    if (track.kind === 'custom' && track.customUrl) {
      if (!this.htmlAudio) {
        this.htmlAudio = new Audio();
        this.htmlAudio.loop = true;
      }
      this.htmlAudio.src = track.customUrl;
      this.htmlAudio.volume = Math.max(0, Math.min(1, this.volume * this.fadeMultiplier));
      void this.htmlAudio.play().catch(() => {
        // Browser autoplay policy may require explicit user interaction
      });
    } else if (track.presetId) {
      this.startProceduralPreset(track.presetId);
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.stopAllSources();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyVolume();
  }

  public setFadeMultiplier(multiplier: number): void {
    this.fadeMultiplier = Math.max(0, Math.min(1, multiplier));
    this.applyVolume();
  }

  private applyVolume(): void {
    const effective = Math.max(0, Math.min(1, this.volume * this.fadeMultiplier));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.08);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = effective;
    }
  }

  public getCurrentTrack(): AudioTrack | null {
    return this.currentTrack;
  }
}

export const ambientAudio = new AmbientAudioEngine();
