// Procedural ambience for the walk-in (Web Audio, nothing to download or license).
// It follows the time of day and where you are:
//   day / evening: a soft breeze, bulbul-like chirps and, now and then, a koel's call
//   night: a field of crickets, a gecko's clicks and a distant owl; the birds fall quiet
//   inside: the garden is muffled through the walls (a low-pass filter) and a soft room
//   tone takes over; a single brass bell sounds once when you reach the shrine wall.
// Off by default; the visitor turns it on.
export class Ambience {
  private ctx: AudioContext;
  private master: GainNode;
  private outside: GainNode;
  private inside: GainNode;
  private wall: BiquadFilterNode;
  private dayBus: GainNode;
  private nightBus: GainNode;
  private windGain: GainNode;
  private timers: number[] = [];
  private on = false;
  private night = 0;
  private belled = false;

  constructor() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0;
    // a gentle limiter so overlapping sounds never clip
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.wall = c.createBiquadFilter();
    this.wall.type = "lowpass";
    this.wall.frequency.value = 16000;
    this.wall.connect(this.master);
    this.outside = c.createGain();
    this.outside.gain.value = 0.9;
    this.outside.connect(this.wall);
    this.inside = c.createGain();
    this.inside.gain.value = 0;
    this.inside.connect(this.master);
    this.dayBus = c.createGain();
    this.dayBus.gain.value = 1;
    this.dayBus.connect(this.outside);
    this.nightBus = c.createGain();
    this.nightBus.gain.value = 0;
    this.nightBus.connect(this.outside);

    // breeze: filtered noise that swells slowly (calmer at night)
    const wind = c.createBufferSource();
    wind.buffer = this.noiseBuffer(4, "pink");
    wind.loop = true;
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 420;
    band.Q.value = 0.6;
    this.windGain = c.createGain();
    this.windGain.gain.value = 0.14;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(this.windGain.gain);
    wind.connect(band).connect(this.windGain).connect(this.outside);
    wind.start();
    lfo.start();

    // crickets: three insects, each a high tone gated into pulses and chirp groups
    const gate = (hz: number, duty: number) => {
      // a square wave shaped into a 0/1 gate
      const o = c.createOscillator();
      o.type = "square";
      o.frequency.value = hz;
      const sh = c.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) curve[i] = i / 255 > 1 - duty ? 1 : 0;
      sh.curve = curve;
      o.connect(sh);
      o.start();
      return sh;
    };
    [
      [4650, 31, 1.9, -0.6, 0.012],
      [4980, 27, 2.6, 0.5, 0.009],
      [4300, 35, 1.4, 0.1, 0.007],
    ].forEach(([f, pulse, group, pan, vol]) => {
      const tone = c.createOscillator();
      tone.frequency.value = f;
      const g1 = c.createGain();
      g1.gain.value = 0;
      gate(pulse, 0.5).connect(g1.gain);
      const g2 = c.createGain();
      g2.gain.value = 0;
      gate(group, 0.45).connect(g2.gain);
      const out = c.createGain();
      out.gain.value = vol;
      const p = c.createStereoPanner();
      p.pan.value = pan;
      tone.connect(g1).connect(g2).connect(out).connect(p).connect(this.nightBus);
      tone.start();
    });

    // room tone: deep, quiet brown noise
    const room = c.createBufferSource();
    room.buffer = this.noiseBuffer(4, "brown");
    room.loop = true;
    const roomLp = c.createBiquadFilter();
    roomLp.type = "lowpass";
    roomLp.frequency.value = 220;
    const roomGain = c.createGain();
    roomGain.gain.value = 0.22;
    room.connect(roomLp).connect(roomGain).connect(this.inside);
    room.start();
  }

  private noiseBuffer(seconds: number, kind: "pink" | "brown") {
    const c = this.ctx;
    const len = seconds * c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "pink") {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    return buf;
  }

  private panned(bus: AudioNode, spread = 1.6) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.random() * spread - spread / 2;
    p.connect(bus);
    return p;
  }

  private tone(dest: AudioNode, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = "sine") {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // a short phrase of chirps, like a bulbul or a sunbird
  private chirp() {
    const t0 = this.ctx.currentTime + 0.05;
    const base = 2400 + Math.random() * 1600;
    const notes = 2 + Math.floor(Math.random() * 4);
    const out = this.panned(this.dayBus);
    for (let i = 0; i < notes; i++) {
      const t = t0 + i * (0.09 + Math.random() * 0.06);
      this.tone(out, t, base * (0.9 + Math.random() * 0.2), base * (1.25 + Math.random() * 0.35), 0.08, 0.045);
    }
  }

  // the koel: a rising two-note "ku-oo", repeated a little higher each time, from far off
  private koel() {
    const t0 = this.ctx.currentTime + 0.05;
    const out = this.panned(this.dayBus, 1.2);
    const reps = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < reps; i++) {
      const t = t0 + i * 0.75;
      const lift = 1 + i * 0.06;
      this.tone(out, t, 620 * lift, 640 * lift, 0.16, 0.035);
      this.tone(out, t + 0.2, 760 * lift, 900 * lift, 0.32, 0.04);
    }
  }

  // a house gecko: a quick run of dry clicks
  private gecko() {
    const c = this.ctx;
    const out = this.panned(this.nightBus, 1.2);
    const n = 4 + Math.floor(Math.random() * 4);
    const buf = this.noiseBuffer(1, "pink");
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + 0.05 + i * 0.13;
      const src = c.createBufferSource();
      src.buffer = buf;
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2600;
      bp.Q.value = 3;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      src.connect(bp).connect(g).connect(out);
      src.start(t, Math.random() * 0.5, 0.05);
    }
  }

  // a distant owl: two soft, low hoots
  private owl() {
    const t0 = this.ctx.currentTime + 0.05;
    const out = this.panned(this.nightBus, 1.4);
    this.tone(out, t0, 410, 380, 0.42, 0.05);
    this.tone(out, t0 + 0.62, 400, 360, 0.6, 0.05);
  }

  // a small brass bell: inharmonic partials with a long, slow decay
  private bell() {
    const c = this.ctx;
    const t = c.currentTime + 0.05;
    const f = 1180;
    [
      [1, 0.05, 3.2],
      [2.76, 0.022, 2.2],
      [5.4, 0.012, 1.4],
      [8.93, 0.006, 0.9],
    ].forEach(([m, v, d]) => this.tone(this.inside, t, f * m, f * m * 0.998, d, v));
  }

  private every(fn: () => void, minMs: number, maxMs: number, when: () => boolean) {
    const tick = () => {
      if (!this.on) return;
      if (when()) fn();
      this.timers.push(window.setTimeout(tick, minMs + Math.random() * (maxMs - minMs)));
    };
    this.timers.push(window.setTimeout(tick, minMs * 0.5 + Math.random() * minMs));
  }

  async enable() {
    await this.ctx.resume();
    this.on = true;
    this.master.gain.setTargetAtTime(0.6, this.ctx.currentTime, 0.6);
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers = [];
    this.every(() => this.chirp(), 1400, 5200, () => Math.random() > this.night);
    this.every(() => this.koel(), 14000, 30000, () => this.night < 0.3);
    this.every(() => this.gecko(), 9000, 22000, () => this.night > 0.6);
    this.every(() => this.owl(), 20000, 45000, () => this.night > 0.8);
  }

  disable() {
    this.on = false;
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers = [];
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }

  /** 0 = day or evening, 1 = full night: birds give way to crickets, the breeze settles */
  setNight(k: number) {
    this.night = k;
    const t = this.ctx.currentTime;
    this.dayBus.gain.setTargetAtTime(1 - k, t, 0.8);
    this.nightBus.gain.setTargetAtTime(k, t, 0.8);
    this.windGain.gain.setTargetAtTime(0.14 - k * 0.07, t, 0.8);
  }

  /** 0 = in the garden, 1 = inside the hall; `present` = 0 once you scroll past the walk-in */
  setPlace(inside: number, present = 1) {
    const t = this.ctx.currentTime;
    this.wall.frequency.setTargetAtTime(16000 * Math.pow(900 / 16000, inside), t, 0.25);
    this.outside.gain.setTargetAtTime((0.9 - inside * 0.55) * present, t, 0.25);
    this.inside.gain.setTargetAtTime(inside * 0.7 * present, t, 0.25);
    // the bell rings once as you arrive at the shrine wall, and again only after leaving
    if (this.on && inside > 0.6 && !this.belled) {
      this.belled = true;
      this.bell();
    } else if (inside < 0.15) this.belled = false;
  }

  close() {
    this.disable();
    window.setTimeout(() => this.ctx.close(), 800);
  }
}
