import { config } from '../data/tuning';

export type AudioTrack = 'local' | 'remote';

export interface SoundEngine {
  click(): void;
  open(): void;
  error(): void;
  unlock(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  startAmbient(): void;
  playVoicemail(track: AudioTrack, filterHz: number): void;
  updateVoicemailFilter(filterHz: number): void;
  getSpectrum(): Uint8Array;
  getWaveform(): Uint8Array;
  stopVoicemail(): void;
  dispose(): void;
}

export function createSoundEngine(): SoundEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let activeNodes: AudioNode[] = [];
  let ambientNodes: AudioNode[] = [];
  let spectrumAnalyser: AnalyserNode | null = null;
  let pulseTimer: number | null = null;
  let muted = false;
  let volume = config.volume;

  function ensureContext(): AudioContext {
    if (!context) {
      const AudioContextConstructor = window.AudioContext;
      if (!AudioContextConstructor) throw new Error('Web Audio is not available in this browser.');
      context = new AudioContextConstructor();
      master = context.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(frequency: number, duration: number, waveform: OscillatorType, gainAmount: number): void {
    if (muted) return;
    const audio = ensureContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(gainAmount, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain).connect(master!);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  function stopVoicemail(): void {
    if (pulseTimer !== null) {
      window.clearInterval(pulseTimer);
      pulseTimer = null;
    }
    for (const node of activeNodes) {
      if (node instanceof OscillatorNode) {
        try {
          node.stop();
        } catch {
          // A stopped oscillator cannot be stopped twice.
        }
      }
      node.disconnect();
    }
    activeNodes = [];
    spectrumAnalyser = null;
  }

  function stopAmbient(): void {
    for (const node of ambientNodes) {
      if (node instanceof OscillatorNode) {
        try {
          node.stop();
        } catch {
          // A stopped oscillator cannot be stopped twice.
        }
      }
      node.disconnect();
    }
    ambientNodes = [];
  }

  return {
    click() {
      tone(880, 0.025, 'square', 0.018);
    },
    open() {
      tone(440, 0.05, 'sine', 0.025);
      tone(660, 0.07, 'sine', 0.018);
    },
    error() {
      tone(120, 0.14, 'sawtooth', 0.025);
    },
    unlock() {
      tone(1046, 0.08, 'sine', 0.03);
      window.setTimeout(() => tone(1568, 0.12, 'sine', 0.025), 70);
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : volume;
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (master && !muted) master.gain.value = volume;
    },
    startAmbient() {
      if (ambientNodes.length) return;
      const audio = ensureContext();
      const low = audio.createOscillator();
      const high = audio.createOscillator();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      low.type = 'sine';
      low.frequency.value = 58;
      high.type = 'sine';
      high.frequency.value = 83;
      filter.type = 'lowpass';
      filter.frequency.value = 160;
      gain.gain.value = 0.006;
      low.connect(filter);
      high.connect(filter);
      filter.connect(gain).connect(master!);
      low.start();
      high.start();
      ambientNodes = [low, high, filter, gain];
    },
    playVoicemail(track, filterHz) {
      this.stopVoicemail();
      const audio = ensureContext();
      const carrier = audio.createOscillator();
      const filter = audio.createBiquadFilter();
      const envelope = audio.createGain();
      const analyser = audio.createAnalyser();
      const carrierFrequency = track === 'local'
        ? config.audio.localVaultPhraseHz
        : config.audio.remoteVaultPhraseHz;
      const pulseDurations = track === 'local'
        ? [0.12, 0.12, 0.32, 0.12]
        : [0.32, 0.12, 0.12, 0.32];
      carrier.type = 'sine';
      carrier.frequency.value = carrierFrequency;
      filter.type = 'bandpass';
      filter.Q.value = 14;
      filter.frequency.value = filterHz;
      analyser.fftSize = 256;
      envelope.gain.value = 0.0001;
      carrier.connect(filter);
      filter.connect(envelope).connect(analyser).connect(master!);
      carrier.start();
      const playPulsePattern = () => {
        const start = audio.currentTime + 0.02;
        pulseDurations.forEach((duration, index) => {
          const pulseStart = start + index * 0.42;
          envelope.gain.setValueAtTime(0.0001, pulseStart);
          envelope.gain.linearRampToValueAtTime(0.045, pulseStart + 0.012);
          envelope.gain.setValueAtTime(0.045, pulseStart + duration);
          envelope.gain.linearRampToValueAtTime(0.0001, pulseStart + duration + 0.014);
        });
      };
      playPulsePattern();
      pulseTimer = window.setInterval(playPulsePattern, 1800);
      spectrumAnalyser = analyser;
      activeNodes = [carrier, filter, envelope, analyser];
    },
    updateVoicemailFilter(filterHz) {
      const filter = activeNodes.find((node): node is BiquadFilterNode => node instanceof BiquadFilterNode);
      if (filter && context) filter.frequency.setTargetAtTime(filterHz, context.currentTime, 0.04);
    },
    getSpectrum() {
      if (!spectrumAnalyser) return new Uint8Array(64);
      const values = new Uint8Array(spectrumAnalyser.frequencyBinCount);
      spectrumAnalyser.getByteFrequencyData(values);
      return values;
    },
    getWaveform() {
      if (!spectrumAnalyser) return new Uint8Array(64).fill(128);
      const values = new Uint8Array(spectrumAnalyser.fftSize);
      spectrumAnalyser.getByteTimeDomainData(values);
      return values;
    },
    stopVoicemail,
    dispose() {
      stopVoicemail();
      stopAmbient();
      if (context) void context.close();
      context = null;
      master = null;
    },
  };
}
