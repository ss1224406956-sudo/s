// Pure-local Web Audio API Cozy Village Music Box & Folk BGM Player
// Uses a look-ahead step scheduler, warm Rhodes/flute oscillators, gentle echo, and AnalyserNode.

export interface SynthTrack {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  vibe: string;
  accent: string;
  chords: number[][];
  bassPattern: (number | null)[];
  melody: (number | null)[];
  kickGain: number;
  snareGain: number;
  hatGain: number;
  padFilterHz: number;
  leadWave: OscillatorType;
}

export const SYNTH_TRACKS: SynthTrack[] = [
  {
    id: 'morning_meadow',
    title: '晨露牧歌',
    subtitle: 'Morning Meadow · 温暖田园风',
    bpm: 94,
    vibe: '晴朗晨光',
    accent: '#34D399',
    // Cmaj7 - G - Am7 - Fmaj7
    chords: [
      [48, 55, 60, 64],
      [43, 50, 55, 59],
      [45, 52, 57, 60],
      [41, 48, 53, 57],
    ],
    bassPattern: [0, null, null, null, 7, null, null, null, 0, null, null, null, 7, null, 12, null],
    melody: [
      76, null, 79, null, 84, null, 83, 79, 76, null, null, null, 74, null, 76, null,
      74, null, 79, null, 83, null, 79, null, 74, null, 76, null, 79, null, null, null,
      72, null, 76, null, 81, null, 79, 76, 72, null, null, null, 74, null, 76, null,
      77, null, 81, null, 84, null, 81, 79, 76, null, null, null, 74, null, 72, null,
    ],
    kickGain: 0.24,
    snareGain: 0.08,
    hatGain: 0.035,
    padFilterHz: 980,
    leadWave: 'triangle',
  },
  {
    id: 'creek_afternoon',
    title: '溪桥午后',
    subtitle: 'Creekside Breeze · 慵懒八音盒',
    bpm: 84,
    vibe: '悠闲治愈',
    accent: '#F59E0B',
    // Am7 - Fmaj7 - Cmaj7 - Em7
    chords: [
      [45, 52, 55, 60],
      [41, 48, 52, 57],
      [48, 55, 59, 64],
      [40, 47, 50, 55],
    ],
    bassPattern: [0, null, null, 0, null, null, 7, null, 0, null, null, 0, null, 12, null, null],
    melody: [
      72, null, null, 76, null, null, 79, null, 76, null, 72, null, null, null, 71, null,
      69, null, null, 72, null, null, 76, null, 74, null, 72, null, null, null, null, null,
      76, null, null, 79, null, null, 83, null, 79, null, 76, null, 74, null, 72, null,
      71, null, null, 74, null, null, 76, null, 74, null, 71, null, null, null, null, null,
    ],
    kickGain: 0.2,
    snareGain: 0.07,
    hatGain: 0.03,
    padFilterHz: 880,
    leadWave: 'sine',
  },
  {
    id: 'harvest_market',
    title: '丰收集市',
    subtitle: 'Harvest Market · 欢快乡村舞曲',
    bpm: 108,
    vibe: '集市欢歌',
    accent: '#F472B6',
    // F - C - Dm - Bb
    chords: [
      [41, 48, 53, 57],
      [48, 55, 60, 64],
      [50, 57, 62, 65],
      [46, 53, 58, 62],
    ],
    bassPattern: [0, null, 7, null, 0, null, 12, null, 0, null, 7, null, 0, null, 7, null],
    melody: [
      77, null, 81, null, 84, null, 81, 79, 77, null, 76, null, 77, null, 81, null,
      79, null, 84, null, 88, null, 84, null, 79, null, 76, null, 79, null, null, null,
      81, null, 84, null, 86, null, 84, 81, 77, null, 79, null, 81, null, null, null,
      77, null, 74, null, 77, null, 81, null, 79, null, 77, null, 76, null, null, null,
    ],
    kickGain: 0.28,
    snareGain: 0.11,
    hatGain: 0.045,
    padFilterHz: 1120,
    leadWave: 'triangle',
  },
  {
    id: 'harbor_starlight',
    title: '灯塔星夜',
    subtitle: 'Harbor Starlight · 宁静海风夜曲',
    bpm: 74,
    vibe: '星夜安眠',
    accent: '#38BDF8',
    // Cmaj9 - Am9 - Fmaj7 - G6
    chords: [
      [48, 55, 59, 62],
      [45, 52, 55, 59],
      [41, 48, 52, 57],
      [43, 50, 55, 59],
    ],
    bassPattern: [0, null, null, null, null, null, null, null, 0, null, null, null, 7, null, null, null],
    melody: [
      79, null, null, null, 76, null, null, null, 74, null, null, null, 72, null, null, null,
      76, null, null, null, 79, null, null, null, 81, null, null, null, null, null, null, null,
      77, null, null, null, 76, null, null, null, 72, null, null, null, 69, null, null, null,
      74, null, null, null, 76, null, null, null, 79, null, null, null, null, null, null, null,
    ],
    kickGain: 0.14,
    snareGain: 0.04,
    hatGain: 0.02,
    padFilterHz: 720,
    leadWave: 'sine',
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SynthwavePlayerEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private volume = 0.45;
  private muted = false;
  private trackIndex = 0;

  private currentStep = 0;
  private nextNoteTime = 0;
  private schedulerId: number | null = null;

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master compressor to keep synth layers warm & glue-compressed
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : this.volume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.9;

      // Analog tape-style dotted-eighth echo bus
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = 0.36;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2100;
      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0.34;
      const delayWet = ctx.createGain();
      delayWet.gain.value = 0.28;

      musicBus.connect(compressor);
      musicBus.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(compressor);

      compressor.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      // Pre-build 0.4s white noise buffer for classic synthwave snare & hi-hat
      const bufferSize = Math.floor(ctx.sampleRate * 0.4);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.masterGain = masterGain;
      this.musicBus = musicBus;
      this.delayNode = delay;
      this.delayFeedback = delayFeedback;
      this.analyser = analyser;
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getTrack(): SynthTrack {
    return SYNTH_TRACKS[this.trackIndex] ?? SYNTH_TRACKS[0];
  }

  public getTrackIndex(): number {
    return this.trackIndex;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getVolume(): number {
    return this.volume;
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying || this.muted) {
      target.fill(0);
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    this.applyGain();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    this.applyGain();
  }

  private applyGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  public selectTrack(index: number, autoPlay = false) {
    const safeIdx = ((index % SYNTH_TRACKS.length) + SYNTH_TRACKS.length) % SYNTH_TRACKS.length;
    this.trackIndex = safeIdx;
    this.currentStep = 0;

    // Tune echo delay to dotted-eighth of track BPM
    if (this.ctx && this.delayNode) {
      const track = this.getTrack();
      const dottedEighth = (60 / track.bpm) * 0.75;
      this.delayNode.delayTime.setTargetAtTime(dottedEighth, this.ctx.currentTime, 0.08);
    }

    if (autoPlay && !this.isPlaying) {
      this.play();
    } else if (this.isPlaying && this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.06;
    }
  }

  public play() {
    const ctx = this.ensureAudioGraph();
    if (!ctx) return;
    if (this.isPlaying) return;

    this.isPlaying = true;
    const track = this.getTrack();
    if (this.delayNode) {
      this.delayNode.delayTime.setValueAtTime((60 / track.bpm) * 0.75, ctx.currentTime);
    }
    this.applyGain();
    this.nextNoteTime = ctx.currentTime + 0.05;

    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  public pause() {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ctx && this.delayFeedback) {
      // Gently dampen tail when pausing
      this.delayFeedback.gain.setTargetAtTime(0.12, this.ctx.currentTime, 0.08);
      window.setTimeout(() => {
        if (this.delayFeedback && this.ctx) {
          this.delayFeedback.gain.setValueAtTime(0.34, this.ctx.currentTime);
        }
      }, 280);
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
    return this.isPlaying;
  }

  private scheduleAhead() {
    if (!this.ctx || !this.isPlaying) return;
    const lookAheadSec = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + lookAheadSec) {
      this.scheduleStep(this.currentStep, this.nextNoteTime);
      const track = this.getTrack();
      const sixteenthSec = 60 / track.bpm / 4;
      this.nextNoteTime += sixteenthSec;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  private scheduleStep(step: number, time: number) {
    if (!this.ctx || !this.musicBus) return;
    const track = this.getTrack();
    const barIndex = Math.floor(step / 16) % track.chords.length;
    const stepInBar = step % 16;
    const chord = track.chords[barIndex];
    const sixteenth = 60 / track.bpm / 4;

    // 1. Lush Detuned Juno Pad at start of each bar
    if (stepInBar === 0) {
      this.triggerPad(chord, time, sixteenth * 16.5, track.padFilterHz);
    }

    // 2. Rolling Analog Synth Bass
    const bassOffset = track.bassPattern[stepInBar];
    if (bassOffset !== null && bassOffset !== undefined) {
      const rootMidi = chord[0] - 12 + bassOffset;
      this.triggerBass(midiToFreq(rootMidi), time, sixteenth * 1.15);
    }

    // 3. Shimmering Synth Lead Melody
    const melMidi = track.melody[step % track.melody.length];
    if (melMidi !== null && melMidi !== undefined) {
      this.triggerLead(midiToFreq(melMidi), time, sixteenth * 2.4, track.leadWave);
    }

    // 4. Retro Synthwave Drum Machine
    // Punchy Kick on beats 1, 2, 3, 4 (or half-time for chill tracks)
    if (
      stepInBar === 0 ||
      stepInBar === 8 ||
      (track.bpm >= 100 && (stepInBar === 4 || stepInBar === 12))
    ) {
      this.triggerKick(time, track.kickGain);
    }
    // Gated Snare on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnare(time, track.snareGain);
    }
    // Crisp 8th-note / offbeat Hi-hat
    if (stepInBar % 2 === 0) {
      const accent = stepInBar % 4 === 2 ? 1 : 0.48;
      this.triggerHat(time, track.hatGain * accent);
    }
  }

  private triggerPad(chordMidi: number[], time: number, duration: number, cutoffHz: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(cutoffHz * 0.55, time);
    filter.frequency.linearRampToValueAtTime(cutoffHz, time + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(cutoffHz * 0.65, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.095 / Math.sqrt(chordMidi.length), time + 0.35);
    env.gain.setValueAtTime(0.085 / Math.sqrt(chordMidi.length), time + duration - 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    filter.connect(env);
    env.connect(this.musicBus);

    for (const midi of chordMidi) {
      const freq = midiToFreq(midi);
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime(detune, time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + duration + 0.05);
      }
    }
  }

  private triggerBass(freq: number, time: number, duration: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(980, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.18, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    osc.start(time);
    sub.start(time);
    osc.stop(time + duration + 0.03);
    sub.stop(time + duration + 0.03);
  }

  private triggerLead(freq: number, time: number, duration: number, wave: OscillatorType) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;

    const oscA = ctx.createOscillator();
    oscA.type = wave;
    oscA.frequency.setValueAtTime(freq, time);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, time);
    oscB.detune.setValueAtTime(9, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.8;
    filter.frequency.setValueAtTime(2600, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.075, time + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + duration + 0.05);
    oscB.stop(time + duration + 0.05);
  }

  private triggerKick(time: number, gainLevel: number) {
    if (!this.ctx || !this.musicBus || gainLevel <= 0) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(138, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    env.gain.setValueAtTime(gainLevel, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

    osc.connect(env);
    env.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerSnare(time: number, gainLevel: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer || gainLevel <= 0) return;
    const ctx = this.ctx;

    // Gated noise burst (signature 80s synthwave snare)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(gainLevel, time);
    env.gain.setValueAtTime(gainLevel * 0.72, time + 0.07);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.21);

    // Body tone
    const body = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.08);
    bodyEnv.gain.setValueAtTime(gainLevel * 0.45, time);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    body.connect(bodyEnv);
    bodyEnv.connect(this.musicBus);
    body.start(time);
    body.stop(time + 0.12);
  }

  private triggerHat(time: number, gainLevel: number) {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer || gainLevel <= 0) return;
    const ctx = this.ctx;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(gainLevel, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    noise.connect(hp);
    hp.connect(env);
    env.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.055);
  }
}

export const synthwavePlayer = new SynthwavePlayerEngine();
