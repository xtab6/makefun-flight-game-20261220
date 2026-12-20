// Tiny WebAudio sound kit: engine hum that follows throttle, ring chime,
// near-miss whoosh, storm rumble and end-of-sortie stings. No audio files.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.engineGain = null;
    this.muted = false;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 72;
    const sub = this.ctx.createOscillator();
    sub.type = "triangle";
    sub.frequency.value = 36;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    osc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
    osc.start(); sub.start();
    this.engine = { osc, sub, filter };
  }

  setEngine(throttle, speed, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !flying ? 0 : 0.028 + throttle * 0.05;
    this.engineGain.gain.setTargetAtTime(target, t, 0.12);
    this.engine.osc.frequency.setTargetAtTime(58 + throttle * 86 + speed * 0.22, t, 0.1);
    this.engine.sub.frequency.setTargetAtTime(29 + throttle * 43, t, 0.1);
    this.engine.filter.frequency.setTargetAtTime(320 + throttle * 720, t, 0.1);
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  ring() {
    this.tone(880, 0.34, "sine", 0.16);
    setTimeout(() => this.tone(1318, 0.42, "sine", 0.14), 90);
    setTimeout(() => this.tone(1760, 0.5, "triangle", 0.1), 190);
  }

  near() { this.tone(240, 0.4, "sine", 0.12, 720); }
  victory() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.55, "triangle", 0.15), i * 140));
  }
  crash() {
    this.tone(140, 0.8, "sawtooth", 0.18, 38);
    this.tone(70, 1.0, "triangle", 0.2, 30);
  }
  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
