// Procedural sound: no audio files to download. Music intensifies as the Dump closes in.
// Must be started from a user gesture (the RUN tap).

type Ctx = AudioContext;

export class Sound {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private bassFilter!: BiquadFilterNode;
  private musicLP!: BiquadFilterNode;
  private ducked = false;
  private noise!: AudioBuffer;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextBeat = 0;
  private beat = 0;
  private bpm = 124;
  intensity = 0; // 0 calm .. 1 the Dump is on you
  signal = 0; // 0..1 drum build before a gate
  muted = false;

  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.55;
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = "lowpass";
    this.musicLP.frequency.value = 18000;
    this.music.connect(this.musicLP).connect(this.master);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);
    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = "lowpass";
    this.bassFilter.frequency.value = 300;
    this.bassFilter.Q.value = 6;
    this.bassFilter.connect(this.music);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextBeat = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close();
    this.ctx = null;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  /** Filter the music down as a gate arrives, like a drop in a track; open it again on the hit. */
  duck(on: boolean) {
    if (!this.ctx || on === this.ducked) return;
    this.ducked = on;
    this.musicLP.frequency.setTargetAtTime(on ? 520 : 18000, this.ctx.currentTime, on ? 0.08 : 0.03);
  }

  pauseMusic(on: boolean) {
    if (this.ctx) this.music.gain.setTargetAtTime(on ? 0 : 0.55, this.ctx.currentTime, 0.2);
  }

  // ---------- music ----------
  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const spb = 60 / (this.bpm + this.intensity * 16) / 4; // sixteenth notes
    while (this.nextBeat < ctx.currentTime + 0.12) {
      this.step(this.beat, this.nextBeat);
      this.nextBeat += spb;
      this.beat = (this.beat + 1) % 64;
    }
    this.bassFilter.frequency.setTargetAtTime(260 + this.intensity * 1600 + this.signal * 600, ctx.currentTime, 0.1);
  }

  private step(b: number, t: number) {
    const s = b % 16;
    if (s % 4 === 0) this.kick(t, 0.9);
    if (this.intensity > 0.35 && s === 14) this.kick(t, 0.5);
    if (s % 2 === 1 || this.intensity > 0.6) this.hat(t, s % 4 === 2 ? 0.16 : 0.07 + this.intensity * 0.05);
    if (s === 4 || s === 12) this.snare(t, 0.35);
    // bass line: minor riff, octave jumps when tense
    const riff = [0, 0, 12, 0, 3, 0, 15, 3, 7, 7, 19, 7, 5, 5, 17, 10];
    const root = [36, 36, 39, 34][Math.floor(b / 16) % 4];
    if (s % 2 === 0 || this.intensity > 0.5) this.bass(t, root + riff[s] - (riff[s] > 11 && this.intensity < 0.3 ? 12 : 0));
    // the Dump's footsteps: a heavy low thud every half bar, louder as it closes in
    if (this.intensity > 0.2 && s % 8 === 0) this.rumble(t, 0.15 + this.intensity * 0.6);
    // drum build before a gate
    if (this.signal > 0.05) {
      const every = this.signal > 0.66 ? 1 : this.signal > 0.33 ? 2 : 4;
      if (s % every === 0) this.tom(t, 0.15 + this.signal * 0.35, 90 + this.signal * 60);
    }
  }

  private env(g: GainNode, t: number, peak: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  }

  private kick(t: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    this.env(g, t, v, 0.32);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.35);
  }

  private hat(t: number, v: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 8000;
    const g = ctx.createGain();
    this.env(g, t, v, 0.05);
    src.connect(f).connect(g).connect(this.music);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);
  }

  private snare(t: number, v: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1800;
    const g = ctx.createGain();
    this.env(g, t, v, 0.16);
    src.connect(f).connect(g).connect(this.music);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.18);
  }

  private tom(t: number, v: number, hz: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(hz * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.1);
    this.env(g, t, v, 0.2);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.22);
  }

  private rumble(t: number, v: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.35);
    this.env(g, t, v, 0.45);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + 0.5);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 160;
    const g2 = ctx.createGain();
    this.env(g2, t, v * 0.5, 0.3);
    src.connect(f).connect(g2).connect(this.music);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.32);
  }

  private bass(t: number, midi: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const g = ctx.createGain();
    this.env(g, t, 0.22, 0.18);
    o.connect(g).connect(this.bassFilter);
    o.start(t);
    o.stop(t + 0.2);
  }

  // ---------- effects ----------
  private tone(type: OscillatorType, hz: number, to: number, dur: number, v: number, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    this.env(g, t, v, dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burst(dur: number, v: number, from: number, to: number, type: BiquadFilterType = "bandpass", delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 3;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  whoosh() {
    this.burst(0.18, 0.25, 900, 2600);
  }
  coin() {
    this.tone("square", 1320, 1320, 0.06, 0.08);
    this.tone("square", 1980, 1980, 0.12, 0.08, 0.06);
  }
  right() {
    [0, 4, 7, 12].forEach((n, i) => this.tone("triangle", 523 * Math.pow(2, n / 12), 523 * Math.pow(2, n / 12), 0.18, 0.22, i * 0.06));
    this.burst(0.5, 0.25, 600, 5000);
  }
  wrong() {
    this.tone("sawtooth", 140, 45, 0.5, 0.45);
    this.burst(0.45, 0.4, 400, 90, "lowpass");
  }
  /** Logo sting on the first tap: a rising power chord with a shimmer. */
  sting() {
    [0, 7, 12, 16].forEach((n, i) => this.tone("sawtooth", 110 * Math.pow(2, n / 12), 110 * Math.pow(2, n / 12) * 1.01, 0.9, 0.12, i * 0.05));
    this.burst(0.9, 0.2, 2000, 8000, "highpass", 0.05);
  }
  thud() {
    this.tone("sine", 120, 50, 0.25, 0.5);
    this.burst(0.2, 0.3, 300, 80, "lowpass");
  }
  roar() {
    this.burst(1.3, 0.55, 520, 70, "bandpass");
    this.tone("sawtooth", 70, 38, 1.2, 0.35);
  }
  hint() {
    this.tone("sine", 660, 990, 0.25, 0.2);
    this.tone("sine", 990, 1320, 0.3, 0.12, 0.08);
  }
  caught() {
    this.tone("sawtooth", 90, 28, 1.6, 0.6);
    this.burst(1.8, 0.7, 2000, 60, "lowpass");
  }
  finish() {
    [0, 4, 7, 11, 14].forEach((n, i) => this.tone("triangle", 392 * Math.pow(2, n / 12), 392 * Math.pow(2, n / 12), 0.5, 0.22, i * 0.09));
  }
}

export const buzz = (pattern: number | number[]) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
};
