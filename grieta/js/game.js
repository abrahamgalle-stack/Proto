// Reglas del juego: tablero, piezas, combos, misiones y medidor de clímax.

export const W = 10, H = 20;
// m: celdas en estado 0; box: tamaño de la caja en la que gira la pieza
export const PIECES = {
  I: { m: [[0, 1], [1, 1], [2, 1], [3, 1]], box: 4, c: '#1ff4ff' },
  O: { m: [[1, 0], [2, 0], [1, 1], [2, 1]], box: 4, c: '#f4f0ff' },
  T: { m: [[1, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#a24dff' },
  S: { m: [[1, 0], [2, 0], [0, 1], [1, 1]], box: 3, c: '#5effc4' },
  Z: { m: [[0, 0], [1, 0], [1, 1], [2, 1]], box: 3, c: '#ff2a3d' },
  J: { m: [[0, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#c4103f' },
  L: { m: [[2, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#2f5bff' },
  D: { m: [[0, 0]], box: 1, c: '#5effc4' },                 // un cuadrito
  B: { m: [[0, 0], [1, 0]], box: 2, c: '#a24dff' },          // dos en línea
  Y: { m: [[0, 0], [1, 1]], box: 2, c: '#f0d264' },          // diagonal \: dos cuadritos unidos por la esquina
};
// colores elegidos por Abraham: rojo, cian, púrpura, carmesí, blanco, verde menta, azul oscuro y amarillo suave (sin rosa)
export const KEYS = Object.keys(PIECES);
export const NAMES = { D: 'punto', B: 'dúo', Y: 'diagonal' };
// dificultad: g multiplica el tiempo de caída, lines = filas por nivel, lock = retraso de bloqueo (ms)
export const DIFFS = {
  facil: { name: 'Fácil', g: 1.35, lines: 12, lock: 650 },
  normal: { name: 'Normal', g: 1, lines: 10, lock: 520 },
  dificil: { name: 'Difícil', g: .72, lines: 8, lock: 420 },
  infierno: { name: 'Infierno', g: .5, lines: 6, lock: 340 },
};
// el éxtasis dura 7 segundos

// Precalcula las 4 orientaciones de cada pieza girando dentro de su caja,
// igual para todas: así las piezas nuevas giran sobre su centro como las demás.
const ROT = {};
for (const k of KEYS) {
  const { m, box } = PIECES[k]; ROT[k] = [m];
  for (let r = 1; r < 4; r++) ROT[k].push(ROT[k][r - 1].map(([x, y]) => [box - 1 - y, x]));
}
export const shape = (k, r) => ROT[k][r & 3];

const MISSIONS = [
  { id: 'l2', t: 'Limpia 2 filas de un golpe', n: 1, ev: (e) => e.type === 'clear' && e.n >= 2 },
  { id: 'l3', t: 'Limpia 3 filas de un golpe', n: 1, ev: (e) => e.type === 'clear' && e.n >= 3, min: 3 },
  { id: 'cb3', t: 'Encadena un combo de 3', n: 1, ev: (e) => e.type === 'clear' && e.combo >= 3, min: 2 },
  { id: 'dot', t: 'Cierra una fila con la pieza punto', n: 1, ev: (e) => e.type === 'clear' && e.k === 'D' },
  { id: 'duo', t: 'Cierra una fila con la pieza dúo', n: 1, ev: (e) => e.type === 'clear' && e.k === 'B' },
  { id: 'vab', t: 'Cierra una fila con la diagonal', n: 1, ev: (e) => e.type === 'clear' && e.k === 'Y' },
  { id: 'beat4', t: 'Suelta 4 piezas en el ritmo', n: 4, ev: (e) => e.type === 'beat' },
  { id: 'lines6', t: 'Limpia 6 filas', n: 6, ev: (e) => e.type === 'clear' ? e.n : 0 },
  { id: 'hold2', t: 'Usa la pieza guardada 2 veces', n: 2, ev: (e) => e.type === 'hold' },
  { id: 'hard8', t: 'Haz 8 caídas rápidas', n: 8, ev: (e) => e.type === 'hard' },
  { id: 'low', t: 'Deja la torre por debajo de la mitad', n: 1, ev: (e) => e.type === 'lock' && e.height <= 8 && e.height > 0, min: 2 },
];

const ECSTASY_MS = 7000;

export class Game {
  constructor(on) { this.on = on || (() => {}); this.best = 0; this.state = 'menu'; this.diff = DIFFS.normal; this.musicDrops = false; }
  start() {
    this.grid = Array.from({ length: H }, () => Array(W).fill(null));
    this.bag = []; this.queue = []; this.held = null; this.canHold = true;
    this.score = 0; this.lines = 0; this.level = 1; this.combo = -1; this.beatStreak = 0; this.beats = 0;
    this.energy = 0; this.dropT = 0; this.lockT = 0; this.lockN = 0; this.climax = 0; this.charged = false; this.lastK = null;
    this.mission = null; this.missionsDone = 0; this.nextMission(0);
    this.spawn(this.take()); this.state = 'play';
  }
  get mult() { return this.climax > 0 ? (this.charged ? 3 : 2) : 1; }
  // bolsa de 10: cada pieza sale exactamente una vez por ronda, y nunca dos iguales seguidas entre rondas
  refill() {
    const b = KEYS.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; }
    const lastQ = this.queue[this.queue.length - 1];
    if (b[b.length - 1] === lastQ) [b[0], b[b.length - 1]] = [b[b.length - 1], b[0]];
    return b;
  }
  take() { while (this.queue.length < 5) { if (!this.bag.length) this.bag = this.refill(); this.queue.push(this.bag.pop()); } return this.queue.shift(); }
  spawn(k) {
    const box = PIECES[k].box;
    this.cur = { k, r: 0, x: Math.floor((W - box) / 2), y: k === 'I' ? -1 : 0 };
    this.lockN = 0; this.lockT = 0;
    if (this.hit(this.cur.x, this.cur.y, 0)) this.over();
  }
  cells(p = this.cur, x = p.x, y = p.y, r = p.r) { return shape(p.k, r).map(([a, b]) => [a + x, b + y]); }
  hit(x, y, r) { return this.cells(this.cur, x, y, r).some(([a, b]) => a < 0 || a >= W || b >= H || (b >= 0 && this.grid[b][a])); }
  onGround() { return this.hit(this.cur.x, this.cur.y + 1, this.cur.r); }
  move(dx, dy) { const c = this.cur; if (this.hit(c.x + dx, c.y + dy, c.r)) return false; c.x += dx; c.y += dy; if (dx) this.resetLock(); return true; }
  resetLock() { if (this.onGround() && this.lockN < 15) { this.lockT = 0; this.lockN++; } }
  turn(d) {
    const c = this.cur; if (PIECES[c.k].box === 1) return true; // el punto no cambia al girar
    const r = (c.r + d + 4) & 3;
    for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1], [0, 1]])
      if (!this.hit(c.x + kx, c.y + ky, r)) { c.x += kx; c.y += ky; c.r = r; this.resetLock(); return true; }
    return false;
  }
  ghostY() { const c = this.cur; let y = c.y; while (!this.hit(c.x, y + 1, c.r)) y++; return y; }
  hard() { const g = this.ghostY(); this.score += (g - this.cur.y) * 2; this.cur.y = g; this.emit({ type: 'hard' }); this.lock(true); }
  hold() {
    if (!this.canHold) return false; const k = this.cur.k;
    this.spawn(this.held || this.take()); this.held = k; this.canHold = false; this.emit({ type: 'hold' }); return true;
  }
  // en el éxtasis las piezas caen 4 veces más rápido
  // hasta las 100 filas (nivel 11) la caída acelera un 9% por nivel; desde ahí, un 14% por nivel como antes
  speed() {
    const L = this.level - 1, soft = Math.min(L, 10), hard = Math.max(0, L - 10);
    return Math.max(45, 850 * Math.pow(.91, soft) * Math.pow(.86, hard) * this.diff.g) / (this.climax > 0 ? 4 : 1);
  }
  tick(dt, soft, beatErr) {
    if (this.state !== 'play') return;
    if (this.climax > 0) {
      this.climax -= dt; this.energy = Math.max(0, this.climax / (ECSTASY_MS / 100));
      if (this.climax <= 0) { this.climax = 0; this.energy = 0; this.charged = false; this.on({ type: 'climaxEnd' }); }
    }
    if (this.mission) { this.mission.left -= dt; if (this.mission.left <= 0) this.nextMission(); }
    this.dropT += dt * (soft ? 14 : 1); this.soft = soft;
    if (this.onGround()) { this.lockT += dt; if (this.lockT > this.diff.lock) this.lock(false, beatErr); }
    while (this.state === 'play' && this.dropT >= this.speed()) { this.dropT -= this.speed(); if (this.move(0, 1)) { if (soft) this.score += 1; } else break; }
  }
  lock(hard, beatErr) {
    const c = this.cur, col = PIECES[c.k].c; let top = false;
    for (const [a, b] of this.cells()) { if (b < 0) top = true; else this.grid[b][a] = col; }
    if (top) { this.over(); return; }
    this.settle(this.cells(), c.k, hard);
    if (this.state !== 'play') return;
    this.canHold = true; this.next();
  }
  // después de colocar celdas: bono de ritmo, filas, puntos, energía y nivel
  settle(cells, k, hard) {
    const L = this.level, c = { k };
    // bono por soltar en el golpe del bombo
    const err = this.beatErr ? this.beatErr() : 1;
    let onBeat = err < 0.11;
    if (onBeat) { this.beatStreak++; this.beats++; const pts = 25 * L * Math.min(5, this.beatStreak) * this.mult; this.score += pts; this.addEnergy(4); this.emit({ type: 'beat', pts, streak: this.beatStreak }); }
    else this.beatStreak = 0;
    const full = []; for (let y = 0; y < H; y++) if (this.grid[y].every(Boolean)) full.push(y);
    if (full.length) {
      this.combo++;
      const rows = full.map(y => this.grid[y].slice());
      for (const y of full) { this.grid.splice(y, 1); this.grid.unshift(Array(W).fill(null)); }
      this.lines += full.length;
      let pts = [0, 100, 300, 500, 800][full.length] * L;
      if (this.combo > 0) pts += 50 * this.combo * L;
      const perfect = this.grid.every(r => r.every(v => !v));
      if (perfect) pts += 2000 * L;
      pts *= this.mult; this.score += pts;
      this.addEnergy([0, 8, 18, 30, 45][full.length] + this.combo * 5);
      this.on({ type: 'clear', n: full.length, rows: full, colors: rows, pts, combo: this.combo, perfect, k: c.k, cells });
      this.emit({ type: 'clear', n: full.length, combo: this.combo, k: c.k });
      const nl = Math.floor(this.lines / this.diff.lines) + 1;
      if (nl > L) { this.level = nl; this.on({ type: 'level', level: nl }); }
    } else { this.combo = -1; this.on({ type: 'lock', hard, cells }); }
    let height = 0; for (let y = 0; y < H; y++) if (this.grid[y].some(Boolean)) { height = H - y; break; }
    this.emit({ type: 'lock', height });
    this.lastK = k;
  }
  next() { this.spawn(this.take()); }
  // piezas activas para dibujar: celdas y su sombra
  active() { return this.cur ? [{ k: this.cur.k, cells: this.cells(), ghost: this.cells(this.cur, this.cur.x, this.ghostY()) }] : []; }

  addEnergy(v) {
    if (this.climax > 0) return;
    this.energy = Math.min(100, this.energy + v);
    if (this.energy >= 100) {
      this.energy = 100;
      // con canciones analizadas, el éxtasis llega con el drop real; la carga llena lo sube a ×3
      if (this.musicDrops) this.charged = true; else this.on({ type: 'full' });
    }
  }
  // el éxtasis dura 7 segundos y las piezas caen 4 veces más rápido
  ecstasy() { if (this.state !== 'play' || this.climax > 0) return; this.climax = ECSTASY_MS; this.on({ type: 'climax', charged: this.charged }); }
  nextMission(delay = 1) {
    const pool = MISSIONS.filter(m => (!m.min || this.level >= m.min) && m.id !== this.mission?.id);
    const m = pool[Math.random() * pool.length | 0];
    this.mission = { ...m, p: 0, left: 45000 + (m.n > 1 ? 15000 : 0) };
    this.on({ type: 'mission', m: this.mission, delay });
  }
  emit(e) {
    const m = this.mission; if (!m || this.state !== 'play') return;
    const v = m.ev(e); if (!v) return;
    m.p += v === true ? 1 : v;
    if (m.p >= m.n) {
      const pts = 300 * this.level * this.mult; this.score += pts; this.missionsDone++;
      this.on({ type: 'missionDone', m, pts }); this.addEnergy(20);
      this.mission = null; setTimeout(() => this.state === 'play' && !this.mission && this.nextMission(), 1200);
    } else this.on({ type: 'missionProgress', m });
  }
  over() { this.state = 'over'; if (this.score > this.best) this.best = this.score; this.on({ type: 'over' }); }
  snapshot() { const { grid, cur, bag, queue, held, canHold, score, lines, level, combo, energy, climax, beats } = this; return { grid, cur, bag, queue, held, canHold, score, lines, level, combo, energy, climax, beats }; }
  // una partida guardada con piezas que ya no existen (como el ángulo) no se puede seguir
  restore(d) { if ([d.cur && d.cur.k, d.held, ...(d.queue || []), ...(d.bag || [])].some(k => k && !PIECES[k])) return false; Object.assign(this, d); this.beatStreak = 0; this.dropT = 0; this.lockT = 0; this.lockN = 0; this.mission = null; this.state = 'pause'; this.nextMission(0); }
}
