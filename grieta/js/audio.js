// Música techno melódica original y efectos, todo sintetizado con Web Audio.
// Varias pistas (una por acto), reverb, eco y "bombeo" de pads y bajo con cada bombo.
// Con canciones del jugador, suenan en orden aleatorio; si están en data/tracks.json se usan su ritmo y sus drops,
// y si no, el ritmo se detecta en vivo.

const hz = n => 440 * Math.pow(2, (n - 69) / 12);

// Pistas originales. chords: 4 compases de acordes (MIDI); arp: índices del acorde (3 = raíz +12); lead: notas o 0.
const SONGS = [
  { name: 'Horizonte', bpm: 122, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    arp: [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 3, 2, 1, 0, 2], lead: [76, 0, 74, 72, 0, 72, 69, 0, 72, 0, 74, 0, 76, 79, 0, 0] },
  { name: 'Neón', bpm: 124, chords: [[53, 56, 60], [49, 53, 56], [56, 60, 63], [51, 55, 58]],
    arp: [0, 2, 1, 3, 0, 2, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2], lead: [72, 0, 0, 75, 0, 77, 0, 75, 72, 0, 70, 0, 68, 0, 70, 0] },
  { name: 'Cristal', bpm: 121, chords: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]],
    arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 3, 1, 2, 0, 2], lead: [74, 0, 77, 0, 81, 0, 79, 77, 0, 76, 0, 74, 0, 72, 74, 0] },
  { name: 'Órbita', bpm: 125, chords: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57]],
    arp: [0, 0, 2, 1, 3, 1, 2, 0, 0, 2, 1, 3, 2, 3, 1, 2], lead: [79, 0, 78, 0, 76, 0, 74, 0, 76, 0, 0, 71, 74, 0, 76, 0] },
];

export class Audio {
  constructor() {
    this.ac = null; this.music = true; this.sfx = true;
    this.step = 0; this.nextT = 0; this.timer = null;
    this.intensity = 0; this.mode = 'play'; this.beats = []; this.beatsAll = []; this.beatLen = 0.5;
    this.song = 0; this.nextSong = 0; this.bpmBoost = 0;
    this.track = null; this.lib = []; this.onsets = []; this.lastOn = 0; this.avg = 0;
  }
  get songName() { return this.media ? (this.media.artist ? `${this.media.artist} – ${this.media.title}` : this.media.title) : SONGS[this.nextSong].name; }
  get hasDrops() { return !!(this.media && this.media.drops.length); }

  // ---------- tus canciones ----------
  // data/tracks.json guarda el ritmo y los drops de las canciones ya analizadas (sin el audio).
  // El audio lo pone el jugador desde su aparato y se guarda en su propio navegador.
  async loadInfo() { try { const r = await fetch('data/tracks.json'); this.info = r.ok ? await r.json() : []; } catch (e) { this.info = []; } }
  norm(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ''); }
  match(name, dur) {
    const k = this.norm(name.replace(/\.[^.]+$/, '').replace(/\s*\(\d+\)$/, ''));
    return (this.info || []).find(t => t.keys.includes(k)) || (dur ? (this.info || []).find(t => Math.abs(t.dur - dur) < 1.2) : null) || null;
  }
  idb(mode, fn) {
    return new Promise((res, rej) => {
      const o = indexedDB.open('grieta', 1);
      o.onupgradeneeded = () => o.result.createObjectStore('songs', { keyPath: 'name' });
      o.onerror = () => rej(o.error);
      o.onsuccess = () => { const tx = o.result.transaction('songs', mode), r = fn(tx.objectStore('songs')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
    });
  }
  async restoreSongs() { try { const all = await this.idb('readonly', s => s.getAll()); this.lib = (all || []).map(x => ({ name: x.name, blob: x.blob })); } catch (e) { this.lib = this.lib || []; } }
  async addSongs(files) {
    this.lib = this.lib || [];
    for (const f of files) {
      if (this.lib.some(x => x.name === f.name)) continue;
      this.lib.push({ name: f.name, blob: f });
      try { await this.idb('readwrite', s => s.put({ name: f.name, blob: f })); } catch (e) { this.saveFail = true; }
    }
    this.bag = [];
  }
  async clearSongs() { if (this.el) this.el.pause(); this.media = null; this.lib = []; this.bag = []; try { await this.idb('readwrite', s => s.clear()); } catch (e) {} if (this.ac) this.mus.gain.setTargetAtTime(this.music ? .9 : 0, this.ac.currentTime, .05); }
  get hasSongs() { return !!(this.lib && this.lib.length); }
  get matched() { return (this.lib || []).filter(x => this.match(x.name)).length; }
  // bolsa aleatoria: todas suenan una vez antes de repetir
  pickSong() {
    if (!this.bag || !this.bag.length) {
      this.bag = this.lib.slice();
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
      if (this.bag.length > 1 && this.bag[this.bag.length - 1].name === this.media?.name) this.bag.unshift(this.bag.pop());
    }
    return this.bag.pop();
  }
  playList() {
    if (!this.hasSongs || !this.ac) return;
    if (!this.el) {
      this.el = new window.Audio(); this.el.preload = 'auto';
      this.el.addEventListener('ended', () => this.nextTrack());
      this.el.addEventListener('error', () => { this.fail = (this.fail || 0) + 1; if (this.fail < 4) this.nextTrack(); });
      this.el.addEventListener('loadedmetadata', () => { const m = this.media; if (m && !m.bpm) { const t = this.match(m.name, this.el.duration); if (t) { Object.assign(m, t); this.onTrack && this.onTrack(m); } } });
      const src = this.ac.createMediaElementSource(this.el); src.connect(this.trackGain); src.connect(this.an);
    }
    this.mus.gain.setTargetAtTime(0, this.ac.currentTime, .05);
    if (!this.media) this.nextTrack(); else this.el.play().catch(() => {});
  }
  nextTrack() {
    if (!this.hasSongs || !this.el) return;
    const s = this.pickSong(), t = this.match(s.name);
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(s.blob);
    this.media = Object.assign({ name: s.name, artist: '', title: s.name.replace(/\.[^.]+$/, ''), bpm: 0, offset: 0, drops: [] }, t || {});
    this.dropIdx = 0; this.lastBeat = -1; this.onsets = []; this.avg = 0;
    this.el.src = this.url; this.el.play().catch(() => {});
    this.onTrack && this.onTrack(this.media);
  }
  // segundos hasta el próximo drop de la canción (o null)
  nextDropIn() { if (!this.hasDrops || !this.el) return null; const d = this.media.drops[this.dropIdx]; return d == null ? null : d - this.el.currentTime; }
  mediaTick() {
    const m = this.media, el = this.el; if (!m || !el || el.paused) return;
    if (!m.bpm) { this.detect(); return; } // canción sin analizar: ritmo en vivo
    const ct = el.currentTime, spb = 60 / m.bpm, k = Math.floor((ct - m.offset) / spb);
    if (k > this.lastBeat && k >= 0) { this.lastBeat = k; this.beats.push({ t: this.ac.currentTime, i: (k % 4) * 4, drop: this.mode === 'drop' }); }
    while (this.dropIdx < m.drops.length && ct > m.drops[this.dropIdx] + 2) this.dropIdx++; // drops ya pasados
    const d = m.drops[this.dropIdx];
    if (d != null && ct >= d - .03) { this.dropIdx++; this.onMusicDrop && this.onMusicDrop(); }
  }


  init() {
    if (this.ac) { this.ac.resume(); return true; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.out = ac.createDynamicsCompressor(); this.out.threshold.value = -12; this.out.ratio.value = 4; this.out.connect(ac.destination);
      this.mus = ac.createGain(); this.mus.gain.value = this.music ? .9 : 0; this.mus.connect(this.out);
      this.fx = ac.createGain(); this.fx.gain.value = this.sfx ? .8 : 0; this.fx.connect(this.out);
      // bus que "bombea" con el bombo (pads, bajo, arpegio)
      this.duck = ac.createGain(); this.duck.connect(this.mus);
      this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 5; this.lp.connect(this.duck);
      // eco de corchea con puntillo
      this.dl = ac.createDelay(1); this.fb = ac.createGain(); this.fb.gain.value = .38; this.dlo = ac.createGain(); this.dlo.gain.value = .4;
      this.dl.connect(this.fb).connect(this.dl); this.dl.connect(this.dlo).connect(this.lp);
      // reverb larga generada
      this.rev = ac.createConvolver(); this.rev.buffer = this.impulse(3.2); this.revOut = ac.createGain(); this.revOut.gain.value = .5;
      this.rev.connect(this.revOut).connect(this.duck);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // canción propia
      this.trackGain = ac.createGain(); this.trackGain.gain.value = this.music ? 1 : 0; this.trackGain.connect(this.out);
      this.an = ac.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = .2; this.bins = new Uint8Array(this.an.frequencyBinCount);
      this.nextT = ac.currentTime + .08;
      this.timer = setInterval(() => this.sched(), 25);
      return true;
    } catch (e) { return false; }
  }
  impulse(sec) {
    const ac = this.ac, n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    return b;
  }
  setMusic(on) {
    this.music = on; if (!this.ac) return;
    this.mus.gain.setTargetAtTime(on && !this.track && !this.media ? .9 : 0, this.ac.currentTime, .05);
    this.trackGain.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, .05);
  }
  setSfx(on) { this.sfx = on; if (this.fx) this.fx.gain.setTargetAtTime(on ? .8 : 0, this.ac.currentTime, .05); }
  setLevel(level) { this.bpmBoost = Math.min(8, level - 1); this.intensity = Math.min(3, Math.floor((level - 1) / 1.5) + 1); }
  setSong(i) { this.nextSong = i % SONGS.length; }
  setEnergy(e) { if (this.lp && this.mode !== 'drop') this.lp.frequency.setTargetAtTime(700 + e * 30, this.ac.currentTime, .3); }
  suspend() { this.ac && this.ac.suspend(); this.el && this.el.pause(); }
  resume() { this.ac && this.ac.resume(); if (this.el && this.media && !this.track) this.el.play().catch(() => {}); }
  beatError() {
    if (this.media && this.media.bpm && this.el) { const spb = 60 / this.media.bpm, ph = ((this.el.currentTime - this.media.offset) % spb + spb) % spb; return Math.min(ph, spb - ph); }
    if (!this.ac) return 1; const t = this.ac.currentTime; let best = 1;
    for (const b of this.beatsAll) best = Math.min(best, Math.abs(b - t));
    return best;
  }
  popBeats() {
    const out = []; if (!this.ac) return out;
    if (this.media) this.mediaTick();
    while (this.beats.length && this.beats[0].t <= this.ac.currentTime) out.push(this.beats.shift());
    return out;
  }
  build() { this.mode = 'build'; this.buildStep = Math.ceil((this.step + 1) / 16) * 16; }
  endDrop() { this.mode = 'play'; }

  // detecta golpes graves (bombo) en la canción y predice los siguientes
  detect() {
    const t = this.ac.currentTime; this.an.getByteFrequencyData(this.bins);
    const hzBin = this.ac.sampleRate / this.an.fftSize; let e = 0, n = 0;
    for (let i = 1; i * hzBin < 150; i++) { e += this.bins[i]; n++; } e /= n;
    this.avg = this.avg * .94 + e * .06;
    if (e > this.avg * 1.25 && e > 90 && t - this.lastOn > .3) {
      this.lastOn = t; this.onsets.push(t); if (this.onsets.length > 9) this.onsets.shift();
      this.beats.push({ t, i: 0, drop: this.mode === 'drop' });
    }
    const iv = this.onsets.slice(1).map((v, k) => v - this.onsets[k]).filter(v => v > .3 && v < 1).sort((a, b) => a - b);
    const per = iv.length >= 3 ? iv[iv.length >> 1] : 0;
    this.beatsAll = this.onsets.slice(-3);
    if (per) { const last = this.onsets[this.onsets.length - 1]; for (let k = 1; k <= 3; k++) this.beatsAll.push(last + per * k); }
  }

  // ---------- secuenciador ----------
  sched() {
    const ac = this.ac; if (ac.state !== 'running') return;
    while (this.nextT < ac.currentTime + .15) {
      const i = this.step % 16, bar = (this.step >> 4) % 4;
      if (i === 0 && bar === 0 && this.nextSong !== this.song) this.song = this.nextSong;
      const S = SONGS[this.song], spb = 60 / (S.bpm + this.bpmBoost) / 4; this.beatLen = spb * 4;
      const t = this.nextT, ch = S.chords[bar], I = this.mode === 'drop' ? 4 : this.intensity;
      if (this.mode === 'build' && this.step - this.buildStep >= 32) { this.mode = 'drop'; this.onDrop && this.onDrop(); }
      const building = this.mode === 'build' && this.step >= this.buildStep;
      if (!this.track && !this.media) {
        if (i % 4 === 0 && !building) { this.kick(t); this.pump(t, spb * 4); this.beats.push({ t, bar, i, drop: this.mode === 'drop' }); }
        if (building && i % 4 === 0) this.beats.push({ t, bar, i, soft: true });
        this.beatsAll = this.beatsAll.filter(b => b > ac.currentTime - 1); if (i % 4 === 0) this.beatsAll.push(t);
        if (i % 4 === 2) this.hat(t, .08);
        if (I >= 2 && i % 2 === 1) this.hat(t, .03);
        if ((i === 4 || i === 12) && I >= 1 && !building) this.clap(t);
        if (I >= 3 && (i === 7 || i === 15)) this.perc(t, hz(ch[2] + 24));
        if (building) { const k = (this.step - this.buildStep) / 32; if (i % (k > .5 ? 1 : 2) === 0) this.snare(t, .05 + k * .12); if (this.step === this.buildStep) this.riser(t, spb * 32); }
        if (I >= 1 && i % 4 !== 0 && !building) this.bass(t, hz(ch[0] - 12 + (i % 4 === 3 ? 12 : 0)), spb * .9);
        if (i === 0) this.pad(t, ch, spb * 16);
        if (I >= 2 || building) { const n = S.arp[i], note = n === 3 ? ch[0] + 12 : ch[n]; this.pluck(t, hz(note + 12), spb * 1.4); }
        if (this.mode === 'drop' && S.lead[i]) this.lead(t, hz(S.lead[i] + (bar === 3 ? -2 : 0)), spb * 1.8);
        if (this.mode === 'drop' && i === 0) this.lp.frequency.setTargetAtTime(5200, t, .2);
      }
      this.nextT += spb; this.step++;
    }
  }
  pump(t, d) { const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(.3, t); g.linearRampToValueAtTime(1, t + d * .55); }
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  osc(type, f, t, d, peak, dest, a = .005) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    this.env(g, t, a, peak, d); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); return { o, g };
  }
  kick(t) { const { o } = this.osc('sine', 160, t, .32, .9, this.mus, .002); o.frequency.exponentialRampToValueAtTime(42, t + .12); }
  noiseHit(t, d, peak, type, f, dest) {
    const n = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    n.buffer = this.noise; fl.type = type; fl.frequency.value = f; this.env(g, t, .002, peak, d);
    n.connect(fl).connect(g).connect(dest); n.start(t, Math.random() * .5); n.stop(t + d + .05); return g;
  }
  hat(t, v) { this.noiseHit(t, .04, v, 'highpass', 8000, this.mus); }
  clap(t) { const g = this.noiseHit(t, .16, .2, 'bandpass', 1500, this.mus); g.connect(this.rev); }
  snare(t, v) { this.noiseHit(t, .08, v, 'bandpass', 2200, this.mus); }
  perc(t, f) { const { g } = this.osc('sine', f, t, .12, .05, this.dl); g.connect(this.rev); }
  riser(t, d) {
    const n = this.ac.createBufferSource(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    n.buffer = this.noise; n.loop = true; fl.type = 'bandpass'; fl.Q.value = 3;
    fl.frequency.setValueAtTime(300, t); fl.frequency.exponentialRampToValueAtTime(9000, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + d); g.gain.setValueAtTime(.0001, t + d + .01);
    n.connect(fl).connect(g).connect(this.mus); g.connect(this.rev); n.start(t); n.stop(t + d + .05);
    this.lp.frequency.setTargetAtTime(400, t, .5);
  }
  bass(t, f, d) {
    const o = this.ac.createOscillator(), fl = this.ac.createBiquadFilter(), g = this.ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(160, t + d);
    this.env(g, t, .004, .22, d); o.connect(fl).connect(g).connect(this.duck); o.start(t); o.stop(t + d + .05);
  }
  pad(t, ch, d) {
    for (const n of ch.concat(ch[0] + 12)) for (const det of [-10, 10]) {
      const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = det;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.028, t + d * .35); g.gain.exponentialRampToValueAtTime(.0001, t + d * 1.05);
      o.connect(g); g.connect(this.lp); g.connect(this.rev); o.start(t); o.stop(t + d * 1.1);
    }
  }
  pluck(t, f, d) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'square'; o.frequency.value = f;
    this.env(g, t, .003, .045, d); o.connect(g); g.connect(this.lp); g.connect(this.dl); g.connect(this.rev); this.dl.delayTime.value = this.beatLen * .75;
    o.start(t); o.stop(t + d + .05);
  }
  lead(t, f, d) {
    for (const det of [-7, 7]) { const { o, g } = this.osc('sawtooth', f, t, d, .045, this.dl, .01); o.detune.value = det; g.connect(this.rev); }
    this.osc('triangle', f, t, d, .07, this.mus, .01);
  }
  // ---------- efectos ----------
  play(name, x = 0) {
    if (!this.ac || !this.sfx) return; const t = this.ac.currentTime + .005, F = this.fx;
    const chord = SONGS[this.song].chords[(this.step >> 4) % 4];
    switch (name) {
      case 'move': this.osc('sine', 900, t, .03, .03, F); break;
      case 'rot': this.osc('triangle', 1250, t, .05, .05, F); break;
      case 'lock': this.osc('sine', 220, t, .1, .12, F); break;
      case 'hard': { const { o } = this.osc('sine', 500, t, .14, .18, F); o.frequency.exponentialRampToValueAtTime(90, t + .12); break; }
      case 'hold': this.osc('triangle', 660, t, .08, .06, F); this.osc('triangle', 990, t + .05, .08, .05, F); break;
      case 'beat': this.osc('sine', hz(chord[2] + 24), t, .25, .09, F); this.osc('sine', hz(chord[0] + 36), t + .04, .3, .05, F); break;
      case 'clear': chord.concat(chord[0] + 12).slice(0, x + 1).forEach((n, k) => this.osc('triangle', hz(n + 12 + Math.min(12, (this._combo || 0) * 2)), t + k * .05, .5, .09, this.dl)); break;
      case 'mission': [0, 4, 7, 12].forEach((s, k) => this.osc('sine', hz(69 + s), t + k * .07, .4, .1, F)); break;
      case 'level': this.riser(t, .9); break;
      case 'over': { const { o } = this.osc('sawtooth', 220, t, 1.2, .12, F, .01); o.frequency.exponentialRampToValueAtTime(40, t + 1.1); break; }
    }
  }
}
