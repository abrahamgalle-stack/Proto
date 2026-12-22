// Reglas del juego: tablero, piezas, combos, misiones y medidor de clímax.

export const W = 10, H = 20;
// m: celdas en estado 0; box: tamaño de la caja en la que gira la pieza
export const PIECES = {
  I: { m: [[0, 1], [1, 1], [2, 1], [3, 1]], box: 4, c: '#1ff4ff' },
  O: { m: [[1, 0], [2, 0], [1, 1], [2, 1]], box: 4, c: '#f4f0ff' },
  T: { m: [[1, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#a24dff' },
  S: { m: [[1, 0], [2, 0], [0, 1], [1, 1]], box: 3, c: '#ff5fd2' },
  Z: { m: [[0, 0], [1, 0], [1, 1], [2, 1]], box: 3, c: '#ff2a3d' },
  J: { m: [[0, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#c4103f' },
  L: { m: [[2, 0], [0, 1], [1, 1], [2, 1]], box: 3, c: '#1ff4ff' },
  D: { m: [[0, 0]], box: 1, c: '#f4f0ff' },                 // un cuadrito
  V: { m: [[0, 0], [0, 1], [1, 1]], box: 2, c: '#ff5fd2' },  // tres en ángulo de 90°
};
// colores elegidos por Abraham: rojo, cian, púrpura, rosa, carmesí y blanco
export const KEYS = Object.keys(PIECES);
export const NAMES = { D: 'punto', V: 'ángulo' };
// dificultad: g multiplica el tiempo de caída, lines = filas por nivel, lock = retraso de bloqueo (ms)
export const DIFFS = {
  facil: { name: 'Fácil', g: 1.35, lines: 12, lock: 650 },
  normal: { name: 'Normal', g: 1, lines: 10, lock: 520 },
  dificil: { name: 'Difícil', g: .72, lines: 8, lock: 420 },
  infierno: { name: 'Infierno', g: .5, lines: 6, lock: 340 },
};
// el éxtasis dura lo que tardan en caer sus 3 piezas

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
  { id: 'ang', t: 'Cierra una fila con la pieza ángulo', n: 1, ev: (e) => e.type === 'clear' && e.k === 'V' },
  { id: 'beat4', t: 'Suelta 4 piezas en el ritmo', n: 4, ev: (e) => e.type === 'beat' },
  { id: 'lines6', t: 'Limpia 6 filas', n: 6, ev: (e) => e.type === 'clear' ? e.n : 0 },
  { id: 'hold2', t: 'Usa la pieza guardada 2 veces', n: 2, ev: (e) => e.type === 'hold' },
  { id: 'hard8', t: 'Haz 8 caídas rápidas', n: 8, ev: (e) => e.type === 'hard' },
  { id: 'low', t: 'Deja la torre por debajo de la mitad', n: 1, ev: (e) => e.type === 'lock' && e.height <= 8 && e.height > 0, min: 2 },
];

export class Game {
  constructor(on) { this.on = on || (() => {}); this.best = 0; this.state = 'menu'; this.diff = DIFFS.normal; this.musicDrops = false; }
  start() {
    this.grid = Array.from({ length: H }, () => Array(W).fill(null));
    this.bag = []; this.queue = []; this.held = null; this.canHold = true;
    this.score = 0; this.lines = 0; this.level = 1; this.combo = -1; this.beatStreak = 0; this.beats = 0;
    this.group = null; this.energy = 0; this.dropT = 0; this.lockT = 0; this.lockN = 0; this.climax = 0; this.charged = false; this.lastK = null;
    this.mission = null; this.missionsDone = 0; this.nextMission(0);
    this.spawn(this.take()); this.state = 'play';
  }
  get mult() { return this.climax > 0 ? (this.charged ? 3 : 2) : 1; }
  // bolsa de 9: cada pieza sale exactamente una vez por ronda, y nunca dos iguales seguidas entre rondas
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
  move(dx, dy) { if (this.group) return this.gMove(dx, dy); const c = this.cur; if (this.hit(c.x + dx, c.y + dy, c.r)) return false; c.x += dx; c.y += dy; if (dx) this.resetLock(); return true; }
  resetLock() { if (this.onGround() && this.lockN < 15) { this.lockT = 0; this.lockN++; } }
  turn(d) {
    if (this.group) return false; // en el éxtasis no se gira
    const c = this.cur; if (PIECES[c.k].box === 1) return true; // el punto no cambia al girar
    const r = (c.r + d + 4) & 3;
    for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1], [0, 1]])
      if (!this.hit(c.x + kx, c.y + ky, r)) { c.x += kx; c.y += ky; c.r = r; this.resetLock(); return true; }
    return false;
  }
  ghostY() { const c = this.cur; let y = c.y; while (!this.hit(c.x, y + 1, c.r)) y++; return y; }
  hard() { if (this.group) { this.gHard(); return; } const g = this.ghostY(); this.score += (g - this.cur.y) * 2; this.cur.y = g; this.emit({ type: 'hard' }); this.lock(true); }
  hold() {
    if (this.group || !this.canHold) return false; const k = this.cur.k;
    this.spawn(this.held || this.take()); this.held = k; this.canHold = false; this.emit({ type: 'hold' }); return true;
  }
  // en el éxtasis las piezas caen un 20% más rápido
  speed() { return Math.max(45, 850 * Math.pow(.86, this.level - 1) * this.diff.g) / (this.climax > 0 ? 1.2 : 1); }
  tick(dt, soft, beatErr) {
    if (this.state !== 'play') return;
    if (this.climax > 0) this.energy = this.group ? this.group.parts.length / 3 * 100 : 100;
    if (this.mission) { this.mission.left -= dt; if (this.mission.left <= 0) this.nextMission(); }
    this.dropT += dt * (soft ? 14 : 1); this.soft = soft;
    if (this.group) { this.gTick(dt); return; }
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
  // ---------- éxtasis: tres piezas a la vez, sin girar, juntas o separadas al azar ----------
  bb(p) { const c = shape(p.k, p.r), xs = c.map(q => q[0]), ys = c.map(q => q[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }
  spawnGroup() {
    const parts = [0, 1, 2].map(() => { const k = this.take(); return { k, r: PIECES[k].box > 1 ? Math.random() * 4 | 0 : 0, x: 0, y: 0, lockT: 0 }; });
    const join = Math.random() < .5;
    if (join) {
      // una al lado de otra, tocándose y apoyadas en la misma base; si no caben, la tercera va encima
      const b = parts.map(p => this.bb(p)), w = b.map(q => q.x1 - q.x0 + 1);
      const row = w[0] + w[1] + w[2] <= W ? [0, 1, 2] : [0, 1], top = row.length === 2 ? [2] : [];
      const base = 3, tot = row.reduce((s, i) => s + w[i], 0); let x = Math.floor((W - tot) / 2);
      for (const i of row) { parts[i].x = x - b[i].x0; parts[i].y = base - b[i].y1; x += w[i]; }
      for (const i of top) { const r0 = Math.min(...row.map(j => parts[j].y + b[j].y0)); parts[i].x = Math.floor((W - w[i]) / 2) - b[i].x0; parts[i].y = r0 - 1 - b[i].y1; }
    } else {
      // separadas: cada una en su tercio del tablero y a distinta altura
      parts.forEach((p, i) => {
        const b = this.bb(p), w = b.x1 - b.x0 + 1, cx = Math.round((i + .5) * W / 3 - w / 2);
        p.x = Math.max(0, Math.min(W - w, cx)) - b.x0; p.y = 1 - b.y1 - (Math.random() * 4 | 0);
      });
      // si dos se pisan, sube la que choca
      for (let i = 1; i < 3; i++) while (this.overlap(parts[i], parts.slice(0, i))) parts[i].y -= 1;
    }
    this.group = { join, parts }; this.cur = parts[0]; this.lockN = 0; this.lockT = 0;
    this.on({ type: 'group', join });
    if (parts.some(p => this.cellsOf(p).some(([a, b]) => b >= 0 && this.grid[b][a]))) this.over();
  }
  cellsOf(p, x = p.x, y = p.y) { return shape(p.k, p.r).map(([a, b]) => [a + x, b + y]); }
  overlap(p, others) { const s = new Set(others.flatMap(o => this.cellsOf(o).map(c => c + ''))); return this.cellsOf(p).some(c => s.has(c + '')); }
  pHit(p, x, y) { return this.cellsOf(p, x, y).some(([a, b]) => a < 0 || a >= W || b >= H || (b >= 0 && this.grid[b][a])); }
  pGhost(p) { let y = p.y; while (!this.pHit(p, p.x, y + 1)) y++; return y; }
  gMove(dx, dy) {
    const ps = this.group.parts; if (ps.some(p => this.pHit(p, p.x + dx, p.y + dy))) return false;
    for (const p of ps) { p.x += dx; p.y += dy; if (dx && this.pHit(p, p.x, p.y + 1) && this.lockN < 15) { p.lockT = 0; } }
    if (dx && this.lockN < 15) { this.lockT = 0; this.lockN++; }
    return true;
  }
  gTick(dt) {
    const G = this.group;
    if (G.join) {
      if (G.parts.some(p => this.pHit(p, p.x, p.y + 1))) { this.lockT += dt; if (this.lockT > this.diff.lock) { this.gLock(G.parts.slice()); return; } }
      while (this.group === G && this.dropT >= this.speed()) { this.dropT -= this.speed(); if (!this.gMove(0, 1)) break; if (this.soft) this.score += 1; }
    } else {
      while (this.group === G && this.dropT >= this.speed()) { this.dropT -= this.speed(); for (const p of G.parts) if (!this.pHit(p, p.x, p.y + 1)) { p.y++; if (this.soft) this.score += 1; } }
      for (const p of G.parts.slice()) if (this.group === G && this.pHit(p, p.x, p.y + 1)) { p.lockT += dt; if (p.lockT > this.diff.lock) this.gLock([p]); }
    }
  }
  gHard() {
    const G = this.group; let d = 0;
    if (G.join) { const dist = Math.min(...G.parts.map(p => this.pGhost(p) - p.y)); for (const p of G.parts) p.y += dist; d = dist; this.emit({ type: 'hard' }); this.gLock(G.parts.slice(), true); }
    else { const order = G.parts.slice().sort((a, b) => b.y - a.y); for (const p of order) { if (this.group !== G || this.state !== 'play') break; const g = this.pGhost(p); d += g - p.y; p.y = g; this.gLock([p], true); } this.emit({ type: 'hard' }); }
    this.score += d * 2;
  }
  gLock(ps, hard) {
    const G = this.group; let top = false, cells = [];
    for (const p of ps) { const col = PIECES[p.k].c; for (const [a, b] of this.cellsOf(p)) { if (b < 0) top = true; else { this.grid[b][a] = col; cells.push([a, b]); } } }
    if (top) { this.over(); return; }
    G.parts = G.parts.filter(p => !ps.includes(p));
    this.settle(cells, ps[ps.length - 1].k, hard);
    if (this.state !== 'play') return;
    // las que siguen cayendo no pueden quedar dentro de bloques que bajaron al limpiar filas
    for (const p of G.parts) while (this.pHit(p, p.x, p.y) && p.y > -6) p.y--;
    if (G.parts.length) { this.cur = G.parts[0]; return; }
    this.group = null; this.canHold = true; this.endEcstasy(); this.next();
  }
  next() { this.spawn(this.take()); }
  endEcstasy() { if (this.climax <= 0) return; this.climax = 0; this.energy = 0; this.charged = false; this.on({ type: 'climaxEnd' }); }
  // piezas activas para dibujar: celdas y su sombra
  active() {
    if (this.group) return this.group.parts.map(p => ({ k: p.k, cells: this.cellsOf(p), ghost: this.cellsOf(p, p.x, this.group.join ? p.y + Math.min(...this.group.parts.map(q => this.pGhost(q) - q.y)) : this.pGhost(p)) }));
    return this.cur ? [{ k: this.cur.k, cells: this.cells(), ghost: this.cells(this.cur, this.cur.x, this.ghostY()) }] : [];
  }

  addEnergy(v) {
    if (this.climax > 0) return;
    this.energy = Math.min(100, this.energy + v);
    if (this.energy >= 100) {
      this.energy = 100;
      // con canciones analizadas, el éxtasis llega con el drop real; la carga llena lo sube a ×3
      if (this.musicDrops) this.charged = true; else this.on({ type: 'full' });
    }
  }
  // el éxtasis cambia la pieza actual por un grupo de 3 piezas; termina cuando las 3 se fijan
  ecstasy() {
    if (this.state !== 'play' || this.climax > 0 || this.group) return;
    this.climax = 1; this.on({ type: 'climax', charged: this.charged });
    if (this.cur) this.queue.unshift(this.cur.k);
    this.spawnGroup();
  }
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
  snapshot() { const { grid, cur, group, bag, queue, held, canHold, score, lines, level, combo, energy, climax, beats } = this; return { grid, cur, group, bag, queue, held, canHold, score, lines, level, combo, energy, climax, beats }; }
  restore(d) { Object.assign(this, d); if (this.group) this.cur = this.group.parts[0]; this.beatStreak = 0; this.dropT = 0; this.lockT = 0; this.lockN = 0; this.mission = null; this.state = 'pause'; this.nextMission(0); }
}
