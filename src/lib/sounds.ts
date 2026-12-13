// Synthesized ambient sounds for the Focus tab — pure Web Audio, no files.
// Tuned for comfort: decorrelated stereo, softened highs, seamless 12s loops
// (no loop clicks), gentle fade in/out (no pops) and a limiter (no clipping
// when several sounds are mixed).

export type SoundId = "white" | "brown" | "rain" | "cafe" | "gamma";

export const SOUND_LIST: Array<{
  id: SoundId;
  name: string;
  emoji: string;
  hint: string;
}> = [
  { id: "white", name: "White noise", emoji: "📻", hint: "Soft & airy" },
  { id: "brown", name: "Brown noise", emoji: "🌊", hint: "Deep & warm" },
  { id: "rain", name: "Rainy day", emoji: "🌧️", hint: "Gentle rainfall" },
  { id: "cafe", name: "Study café", emoji: "☕", hint: "Cozy murmur" },
  { id: "gamma", name: "40Hz focus", emoji: "🧠", hint: "Binaural · 🎧 best" },
];

type NoiseKind = "white" | "pink" | "brown";
type Listener = (playing: SoundId[]) => void;

const VOLUME_KEY = "ritual-focus-volume";
const LOOP_SECONDS = 12;
const CROSSFADE_SECONDS = 0.5;
const TARGET_RMS = 0.2;
const FADE_IN = 1.8;
const FADE_OUT = 0.7;

/**
 * Render one channel of coloured noise that loops seamlessly: the tail is
 * equal-power crossfaded into the head, DC is removed and the result is
 * normalised to a fixed RMS so every sound starts at a consistent loudness.
 */
export function renderNoise(kind: NoiseKind, length: number, fadeLength: number): Float32Array {
  const raw = new Float32Array(length + fadeLength);

  if (kind === "white") {
    for (let i = 0; i < raw.length; i += 1) raw[i] = Math.random() * 2 - 1;
  } else if (kind === "pink") {
    // Paul Kellet's refined pinking filter.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
    }
  } else {
    // Leaky integrator: brown above ~150Hz, flat below (no sub-bass boom).
    let last = 0;
    for (let i = 0; i < raw.length; i += 1) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      raw[i] = last;
    }
  }

  let mean = 0;
  for (let i = 0; i < raw.length; i += 1) mean += raw[i];
  mean /= raw.length;

  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) out[i] = raw[i] - mean;
  for (let i = 0; i < fadeLength; i += 1) {
    const t = i / fadeLength;
    out[i] = (raw[i] - mean) * Math.sqrt(t) + (raw[length + i] - mean) * Math.sqrt(1 - t);
  }

  let sum = 0;
  for (let i = 0; i < length; i += 1) sum += out[i] * out[i];
  const rms = Math.sqrt(sum / length) || 1;
  let k = TARGET_RMS / rms;

  // Peak guard: keep 0.9 headroom so rare noise peaks are never clipped.
  let peak = 0;
  for (let i = 0; i < length; i += 1) peak = Math.max(peak, Math.abs(out[i] * k));
  if (peak > 0.9) k *= 0.9 / peak;

  for (let i = 0; i < length; i += 1) out[i] *= k;
  return out;
}

/** One playing sound: its output bus plus everything that must be torn down. */
class Patch {
  sources: AudioScheduledSourceNode[] = [];
  nodes: AudioNode[] = [];
  timers: Array<ReturnType<typeof setInterval>> = [];

  constructor(
    public ctx: AudioContext,
    public out: GainNode,
  ) {}

  node<T extends AudioNode>(n: T): T {
    this.nodes.push(n);
    return n;
  }

  source<T extends AudioScheduledSourceNode>(n: T): T {
    this.sources.push(n);
    return n;
  }

  gain(value: number): GainNode {
    const g = this.node(this.ctx.createGain());
    g.gain.value = value;
    return g;
  }

  filter(type: BiquadFilterType, frequency: number, q = 0.707): BiquadFilterNode {
    const f = this.node(this.ctx.createBiquadFilter());
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    return f;
  }

  lfo(frequency: number, depth: number, target: AudioParam) {
    const osc = this.source(this.ctx.createOscillator());
    osc.type = "sine";
    osc.frequency.value = frequency;
    const amount = this.gain(depth);
    osc.connect(amount);
    amount.connect(target);
    osc.start();
  }

  teardown() {
    this.timers.forEach((t) => clearInterval(t));
    this.sources.forEach((s) => {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
      try {
        s.disconnect();
      } catch {
        /* ignore */
      }
    });
    this.nodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    });
    try {
      this.out.disconnect();
    } catch {
      /* ignore */
    }
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers: Partial<Record<NoiseKind, AudioBuffer>> = {};
  private active = new Map<SoundId, Patch>();
  private listeners = new Set<Listener>();
  private volume = 0.6;

  constructor() {
    if (typeof window !== "undefined") {
      const saved = Number(window.localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(saved) && saved > 0 && saved <= 1) this.volume = saved;
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getPlaying(): SoundId[] {
    return [...this.active.keys()];
  }

  isPlaying(id: SoundId): boolean {
    return this.active.has(id);
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(value: number) {
    this.volume = Math.min(1, Math.max(0, value));
    if (typeof window !== "undefined") {
      window.localStorage.setItem(VOLUME_KEY, String(this.volume));
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume ** 1.4, this.ctx.currentTime, 0.08);
    }
  }

  private emit() {
    const playing = this.getPlaying();
    this.listeners.forEach((fn) => fn(playing));
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx || !this.master) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.volume ** 1.4;
      // Gentle limiter so stacked sounds never clip or distort.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.knee.value = 12;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.005;
      limiter.release.value = 0.3;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private buffer(kind: NoiseKind): AudioBuffer {
    const ctx = this.ensureCtx();
    const cached = this.buffers[kind];
    if (cached) return cached;
    const length = Math.floor(ctx.sampleRate * LOOP_SECONDS);
    const fade = Math.floor(ctx.sampleRate * CROSSFADE_SECONDS);
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    // Independent noise per ear = wide, natural, non-fatiguing stereo.
    buf.copyToChannel(renderNoise(kind, length, fade) as Float32Array<ArrayBuffer>, 0);
    buf.copyToChannel(renderNoise(kind, length, fade) as Float32Array<ArrayBuffer>, 1);
    this.buffers[kind] = buf;
    return buf;
  }

  private loop(p: Patch, kind: NoiseKind): AudioBufferSourceNode {
    const src = p.source(p.ctx.createBufferSource());
    src.buffer = this.buffer(kind);
    src.loop = true;
    return src;
  }

  private startLoop(src: AudioBufferSourceNode) {
    src.start(0, Math.random() * LOOP_SECONDS);
  }

  async toggle(id: SoundId): Promise<boolean> {
    if (this.active.has(id)) {
      this.stop(id);
      return false;
    }
    try {
      const ctx = this.ensureCtx();
      const out = ctx.createGain();
      out.gain.value = 0;
      out.connect(this.master as GainNode);
      const patch = new Patch(ctx, out);
      const level = this.build(id, patch);
      const now = ctx.currentTime;
      out.gain.setValueAtTime(0, now);
      out.gain.linearRampToValueAtTime(level, now + (id === "gamma" ? 3 : FADE_IN));
      this.active.set(id, patch);
    } catch {
      return false;
    }
    this.emit();
    return true;
  }

  stop(id: SoundId) {
    const patch = this.active.get(id);
    if (!patch) return;
    this.active.delete(id);
    const { ctx, out } = patch;
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(0, now + FADE_OUT);
    patch.timers.forEach((t) => clearInterval(t));
    patch.timers = [];
    setTimeout(() => patch.teardown(), (FADE_OUT + 0.1) * 1000);
    this.emit();
  }

  stopAll() {
    [...this.active.keys()].forEach((id) => this.stop(id));
  }

  /** Soft two-note bell (perfect fifth) when a phase finishes. */
  chime(kind: "focus" | "break") {
    try {
      const ctx = this.ensureCtx();
      const master = this.master;
      if (!master) return;
      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 3200;
      tone.connect(master);
      const notes = kind === "focus" ? [659.25, 987.77] : [523.25, 783.99];
      notes.forEach((freq, index) => {
        const t = ctx.currentTime + 0.05 + index * 0.22;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(0.16, t + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        env.connect(tone);
        [1, 2, 3].forEach((partial) => {
          const osc = ctx.createOscillator();
          const pg = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq * partial;
          pg.gain.value = partial === 1 ? 1 : partial === 2 ? 0.22 : 0.06;
          osc.connect(pg);
          pg.connect(env);
          osc.start(t);
          osc.stop(t + 1.9);
          osc.onended = () => {
            osc.disconnect();
            pg.disconnect();
          };
        });
        setTimeout(() => env.disconnect(), (t - ctx.currentTime + 2) * 1000);
      });
      setTimeout(() => tone.disconnect(), 3000);
    } catch {
      /* audio unavailable — vibration + toast still fire */
    }
  }

  /** Wire up a sound into `p.out` and return its target output level. */
  private build(id: SoundId, p: Patch): number {
    switch (id) {
      case "white":
        return this.buildWhite(p);
      case "brown":
        return this.buildBrown(p);
      case "rain":
        return this.buildRain(p);
      case "cafe":
        return this.buildCafe(p);
      default:
        return this.buildGamma(p);
    }
  }

  // Airy, non-harsh "white": mostly pink with a little white, highs rolled off.
  private buildWhite(p: Patch): number {
    const pink = this.loop(p, "pink");
    const white = this.loop(p, "white");
    const gPink = p.gain(0.6);
    const gWhite = p.gain(0.2);
    const hp = p.filter("highpass", 80, 0.5);
    const lp = p.filter("lowpass", 6500, 0.5);
    pink.connect(gPink);
    white.connect(gWhite);
    gPink.connect(hp);
    gWhite.connect(hp);
    hp.connect(lp);
    lp.connect(p.out);
    this.startLoop(pink);
    this.startLoop(white);
    return 0.8;
  }

  // Warm, deep waterfall-like noise without rumble or boom.
  private buildBrown(p: Patch): number {
    const src = this.loop(p, "brown");
    const hp = p.filter("highpass", 32, 0.5);
    const lp = p.filter("lowpass", 1100, 0.4);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(p.out);
    this.startLoop(src);
    return 0.75;
  }

  // Soft steady rainfall + distant body + random gentle droplets.
  private buildRain(p: Patch): number {
    const { ctx } = p;

    const bed = this.loop(p, "pink");
    const bedHp = p.filter("highpass", 420, 0.5);
    const bedLp = p.filter("lowpass", 5200, 0.5);
    const bedGain = p.gain(0.5);
    bed.connect(bedHp);
    bedHp.connect(bedLp);
    bedLp.connect(bedGain);
    bedGain.connect(p.out);
    p.lfo(0.05, 0.07, bedGain.gain); // slow swells in intensity

    const body = this.loop(p, "brown");
    const bodyLp = p.filter("lowpass", 520, 0.5);
    const bodyGain = p.gain(0.2);
    body.connect(bodyLp);
    bodyLp.connect(bodyGain);
    bodyGain.connect(p.out);

    const drops = p.gain(1);
    drops.connect(p.out);
    const white = this.buffer("white");
    let next = ctx.currentTime + 0.3;
    const schedule = () => {
      const horizon = ctx.currentTime + 1.2;
      while (next < horizon) {
        const t = next;
        const src = ctx.createBufferSource();
        src.buffer = white;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1300 + Math.random() * 3000;
        bp.Q.value = 1.1 + Math.random() * 1.2;
        const env = ctx.createGain();
        const peak = 0.025 + Math.random() * 0.06;
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(peak, t + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.02 + Math.random() * 0.035);
        const pan = ctx.createStereoPanner();
        pan.pan.value = Math.random() * 1.6 - 0.8;
        src.connect(bp);
        bp.connect(env);
        env.connect(pan);
        pan.connect(drops);
        src.start(t, Math.random() * (LOOP_SECONDS - 1), 0.08);
        src.onended = () => {
          src.disconnect();
          bp.disconnect();
          env.disconnect();
          pan.disconnect();
        };
        next += 0.03 + Math.random() * 0.1;
      }
    };
    schedule();
    p.timers.push(setInterval(schedule, 250));

    this.startLoop(bed);
    this.startLoop(body);
    return 1;
  }

  // Distant café: warm room tone + murmuring voices + rare soft cup clinks.
  private buildCafe(p: Patch): number {
    const { ctx } = p;

    const room = this.loop(p, "brown");
    const roomLp = p.filter("lowpass", 450, 0.5);
    const roomGain = p.gain(0.15);
    room.connect(roomLp);
    roomLp.connect(roomGain);
    roomGain.connect(p.out);

    const murmur = this.loop(p, "pink");
    const murmurBp = p.filter("bandpass", 560, 0.7);
    const murmurGain = p.gain(0.5);
    murmur.connect(murmurBp);
    murmurBp.connect(murmurGain);
    murmurGain.connect(p.out);
    p.lfo(0.09, 0.12, murmurGain.gain);

    // Four "voices" spread across the room, each rising and falling.
    [
      { f: 520, pan: -0.65 },
      { f: 680, pan: -0.15 },
      { f: 610, pan: 0.35 },
      { f: 760, pan: 0.7 },
    ].forEach((voice) => {
      const src = this.loop(p, "pink");
      const bp = p.filter("bandpass", voice.f, 1.8);
      const vg = p.gain(0.5);
      const pan = p.node(ctx.createStereoPanner());
      pan.pan.value = voice.pan;
      src.connect(bp);
      bp.connect(vg);
      vg.connect(pan);
      pan.connect(p.out);
      p.lfo(3 + Math.random() * 2.5, 0.16, vg.gain); // syllables
      p.lfo(0.07 + Math.random() * 0.12, 0.28, vg.gain); // phrases
      this.startLoop(src);
    });

    let nextClink = ctx.currentTime + 6 + Math.random() * 8;
    const clinks = () => {
      if (ctx.currentTime < nextClink) return;
      const t = ctx.currentTime + 0.05;
      const f0 = 2300 + Math.random() * 1000;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.03, t + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.4 - 0.7;
      env.connect(pan);
      pan.connect(p.out);
      [1, 2.76].forEach((ratio, i) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = f0 * ratio;
        pg.gain.value = i === 0 ? 1 : 0.35;
        osc.connect(pg);
        pg.connect(env);
        osc.start(t);
        osc.stop(t + 0.5);
        osc.onended = () => {
          osc.disconnect();
          pg.disconnect();
        };
      });
      setTimeout(() => {
        env.disconnect();
        pan.disconnect();
      }, 900);
      nextClink = ctx.currentTime + 8 + Math.random() * 14;
    };
    p.timers.push(setInterval(clinks, 1000));

    this.startLoop(room);
    this.startLoop(murmur);
    return 1;
  }

  // 40Hz: smooth binaural pair (220Hz left / 260Hz right — a soft minor
  // third) over a warm noise bed with only a gentle 40Hz pulse.
  private buildGamma(p: Patch): number {
    const { ctx } = p;

    const merger = p.node(ctx.createChannelMerger(2));
    const left = p.source(ctx.createOscillator());
    const right = p.source(ctx.createOscillator());
    left.type = "sine";
    right.type = "sine";
    left.frequency.value = 220;
    right.frequency.value = 260;
    const gl = p.gain(0.07);
    const gr = p.gain(0.07);
    left.connect(gl);
    right.connect(gr);
    gl.connect(merger, 0, 0);
    gr.connect(merger, 0, 1);
    merger.connect(p.out);

    const bed = this.loop(p, "pink");
    const bedLp = p.filter("lowpass", 1200, 0.5);
    const pulse = p.gain(0.8);
    const bedGain = p.gain(0.42);
    bed.connect(bedLp);
    bedLp.connect(pulse);
    pulse.connect(bedGain);
    bedGain.connect(p.out);
    p.lfo(40, 0.14, pulse.gain);

    left.start();
    right.start();
    this.startLoop(bed);
    return 1;
  }
}

export const soundEngine = new SoundEngine();
