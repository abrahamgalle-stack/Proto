// Música techno melódica y efectos, todo sintetizado con Web Audio.
// Exporta un reloj de ritmo para que el escenario y el juego se sincronicen.

const hz = n => 440 * Math.pow(2, (n - 69) / 12);
// La menor: Am - F - C - G (acordes en notas MIDI)
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const BASS = [45, 41, 48, 43];
const ARP = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 3, 2, 1, 0, 2]; // índices dentro del acorde (+octava)
const LEAD = [76, 0, 74, 72, 0, 72, 69, 0, 72, 0, 74, 0, 76, 79, 0, 0];

export class Audio {
  constructor() {
    this.ac = null; this.music = true; this.sfx = true;
    this.step = 0; this.nextT = 0; this.timer = null;
    this.intensity = 0;   // 0..3 capas
    this.mode = 'play';   // play | build | drop
    this.beats = [];      // tiempos de golpes de bombo programados
    this.beatLen = 0.5;
    this.bpm = 122;
  }
  init() {
    if (this.ac) { this.ac.resume(); return true; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 4;
      this.out.connect(ac.destination);
      this.mus = ac.createGain(); this.mus.gain.value = this.music ? .9 : 0; this.mus.connect(this.out);
      this.fx = ac.createGain(); this.fx.gain.value = this.sfx ? .8 : 0; this.fx.connect(this.out);
      // filtro general para pads y arpegio: se abre con la energía
      this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 6;
      this.lp.connect(this.mus);
      // eco de corchea con puntillo
      this.dl = ac.createDelay(1); this.fb = ac.createGain(); this.fb.gain.value = .38;
      this.dlo = ac.createGain(); this.dlo.gain.value = .45;
      this.dl.connect(this.fb).connect(this.dl); this.dl.connect(this.dlo).connect(this.lp);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.nextT = ac.currentTime + .08;
      this.timer = setInterval(() => this.sched(), 25);
      return true;
    } catch (e) { return false; }
  }
  now() { return this.ac ? this.ac.currentTime : performance.now() / 1000; }
  setMusic(on) { this.music = on; if (this.mus) this.mus.gain.setTargetAtTime(on ? .9 : 0, this.ac.currentTime, .05); }
  setSfx(on) { this.sfx = on; if (this.fx) this.fx.gain.setTargetAtTime(on ? .8 : 0, this.ac.currentTime, .05); }
  setLevel(level) { this.bpm = Math.min(134, 120 + level * 1.5); this.intensity = Math.min(3, Math.floor((level - 1) / 1.5) + 1); }
  setEnergy(e) { if (this.lp && this.mode !== 'drop') this.lp.frequency.setTargetAtTime(700 + e * 30, this.ac.currentTime, .3); }
  suspend() { this.ac && this.ac.suspend(); }
  resume() { this.ac && this.ac.resume(); }
  // distancia (s) al golpe más cercano, para el bono "en el ritmo"
  beatError() {
    if (!this.ac) return 1;
    const t = this.ac.currentTime + (this.ac.outputLatency || this.ac.baseLatency || 0) * 0;
    let best = 1; for (const b of this.beatsAll || []) best = Math.min(best, Math.abs(b - t));
    return best;
  }
  // golpes que ya sonaron, para pulsos visuales
  popBeats() {
    const out = []; if (!this.ac) return out;
    while (this.beats.length && this.beats[0].t <= this.ac.currentTime) out.push(this.beats.shift());
    return out;
  }
  build() { this.mode = 'build'; this.buildStep = Math.ceil((this.step + 1) / 16) * 16; }
  endDrop() { this.mode = 'play'; }

  // ---------- secuenciador ----------
  sched() {
    const ac = this.ac; if (ac.state !== 'running') return;
    const spb = 60 / this.bpm / 4; this.beatLen = spb * 4;
    while (this.nextT < ac.currentTime + .15) {
      const t = this.nextT, i = this.step % 16, bar = (this.step >> 4) % 4;
      const ch = CHORDS[bar], mode = this.mode, I = mode === 'drop' ? 4 : this.intensity;
      if (mode === 'build' && this.step - this.buildStep >= 32) { this.mode = 'drop'; this.onDrop && this.onDrop(); }
      const building = this.mode === 'build' && this.step >= this.buildStep;
      const kickOn = i % 4 === 0 && !building;
      if (kickOn) { this.kick(t); this.beats.push({ t, bar, i, drop: this.mode === 'drop' }); }
      if (building && i % 4 === 0) this.beats.push({ t, bar, i, soft: true });
      // ventana de golpes para el bono
      this.beatsAll = (this.beatsAll || []).filter(b => b > ac.currentTime - 1); if (i % 4 === 0) this.beatsAll.push(t);
      if (i % 4 === 2) this.hat(t, .09);
      if (I >= 2 && i % 2 === 1) this.hat(t, .035);
      if ((i === 4 || i === 12) && I >= 1 && !building) this.clap(t);
      if (building) { const k = (this.step - this.buildStep) / 32; if (i % (k > .5 ? 1 : 2) === 0) this.snare(t, .05 + k * .12); if (this.step === this.buildStep) this.riser(t, spb * 32); }
      // bajo rodante (no cae sobre el bombo)
      if (I >= 1 && i % 4 !== 0 && !building) this.bass(t, hz(BASS[bar] + (i % 4 === 3 ? 12 : 0)), spb * .9);
      // pad: un acorde por compás
      if (i === 0) this.pad(t, ch, spb * 16);
      // arpegio con eco
      if (I >= 2 || building) { const n = ARP[i], note = n === 3 ? ch[0] + 12 : ch[n]; this.pluck(t, hz(note + 12), spb * 1.4); }
      // melodía en el drop
      if (this.mode === 'drop' && LEAD[i]) this.lead(t, hz(LEAD[i] + (bar === 3 ? -2 : 0)), spb * 1.8);
      if (this.mode === 'drop' && i === 0) this.lp.frequency.setTargetAtTime(5200, t, .2);
      this.nextT += spb; this.step++;
    }
  }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  osc(type, f, t, d, peak, dest, a = .005) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    this.env(g, t, a, peak, d); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); return o;
  }
  kick(t) { const o = this.osc('sine', 160, t, .32, .9, this.mus, .002); o.frequency.exponentialRampToValueAtTime(42, t + .12); }
  noiseHit(t, d, peak, type, f, dest) {
    const n = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    n.buffer = this.noise; fl.type = type; fl.frequency.value = f; this.env(g, t, .002, peak, d);
    n.connect(fl).connect(g).connect(dest); n.start(t, Math.random() * .5); n.stop(t + d + .05);
  }
  hat(t, v) { this.noiseHit(t, .04, v, 'highpass', 8000, this.mus); }
  clap(t) { this.noiseHit(t, .14, .22, 'bandpass', 1500, this.mus); }
  snare(t, v) { this.noiseHit(t, .08, v, 'bandpass', 2200, this.mus); }
  riser(t, d) {
    const n = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    n.buffer = this.noise; n.loop = true; fl.type = 'bandpass'; fl.Q.value = 3;
    fl.frequency.setValueAtTime(300, t); fl.frequency.exponentialRampToValueAtTime(9000, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + d); g.gain.setValueAtTime(.0001, t + d + .01);
    n.connect(fl).connect(g).connect(this.mus); n.start(t); n.stop(t + d + .05);
    this.lp.frequency.setTargetAtTime(400, t, .5);
  }
  bass(t, f, d) {
    const o = this.ac.createOscillator(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(160, t + d);
    this.env(g, t, .004, .22, d); o.connect(fl).connect(g).connect(this.mus); o.start(t); o.stop(t + d + .05);
  }
  pad(t, ch, d) {
    for (const n of ch) for (const det of [-9, 9]) {
      const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035, t + d * .35); g.gain.exponentialRampToValueAtTime(.0001, t + d * 1.05);
      o.connect(g).connect(this.lp); o.start(t); o.stop(t + d * 1.1);
    }
  }
  pluck(t, f, d) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'square'; o.frequency.value = f;
    this.env(g, t, .003, .05, d); o.connect(g); g.connect(this.lp); g.connect(this.dl); this.dl.delayTime.value = this.beatLen * .75;
    o.start(t); o.stop(t + d + .05);
  }
  lead(t, f, d) {
    for (const det of [-6, 6]) { const o = this.osc('sawtooth', f, t, d, .05, this.dl, .01); o.detune.value = det; }
    this.osc('triangle', f, t, d, .08, this.mus, .01);
  }
  // ---------- efectos ----------
  sfxT() { return this.ac ? this.ac.currentTime + .005 : 0; }
  play(name, x = 0) {
    if (!this.ac || !this.sfx) return; const t = this.sfxT(), F = this.fx;
    const chord = CHORDS[(this.step >> 4) % 4];
    switch (name) {
      case 'move': this.osc('sine', 900, t, .03, .03, F); break;
      case 'rot': this.osc('triangle', 1250, t, .05, .05, F); break;
      case 'lock': this.osc('sine', 220, t, .1, .12, F); break;
      case 'hard': { const o = this.osc('sine', 500, t, .14, .18, F); o.frequency.exponentialRampToValueAtTime(90, t + .12); break; }
      case 'hold': this.osc('triangle', 660, t, .08, .06, F); this.osc('triangle', 990, t + .05, .08, .05, F); break;
      case 'beat': this.osc('sine', hz(chord[2] + 24), t, .25, .09, F); this.osc('sine', hz(chord[0] + 36), t + .04, .3, .05, F); break;
      case 'clear': chord.concat(chord[0] + 12).slice(0, x + 1).forEach((n, k) => this.osc('triangle', hz(n + 12 + Math.min(12, (this._combo || 0) * 2)), t + k * .05, .5, .09, this.dl)); break;
      case 'mission': [0, 4, 7, 12].forEach((s, k) => this.osc('sine', hz(69 + s), t + k * .07, .4, .1, F)); break;
      case 'level': this.riser(t, .9); break;
      case 'over': { const o = this.osc('sawtooth', 220, t, 1.2, .12, F, .01); o.frequency.exponentialRampToValueAtTime(40, t + 1.1); break; }
    }
  }
}
