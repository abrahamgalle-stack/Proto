import { Game, W, H, PIECES, shape, DIFFS } from './game.js';
import { Audio } from './audio.js';
import { Stage, ACTS, hexA } from './stage.js';

const $ = id => document.getElementById(id);
const bc = $('board'), bx = bc.getContext('2d'), nc = $('next'), nx = nc.getContext('2d'), hc = $('hold'), hx = hc.getContext('2d');
const audio = new Audio();
// escenario 3D con WebGL; si el aparato no puede, usamos el escenario 2D
let stage;
try { const { Stage3D } = await import('./stage3d.js'); stage = new Stage3D($('stage')); }
catch (e) { console.warn('Escenario 3D no disponible:', e); const c = document.createElement('canvas'); c.id = 'stage'; $('stage').replaceWith(c); stage = new Stage(c); }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
let cs = 24, dpr = Math.min(2, devicePixelRatio || 1), mini = 14;
// los cubitos cambian de color con la música: en cada compás todos avanzan un color dentro de la paleta de Abraham
// (rojo, cian, púrpura, verde menta, carmesí, azul oscuro, blanco, amarillo suave), y en cada golpe brillan un poco más
const PAL = ['#ff2a3d', '#1ff4ff', '#a24dff', '#5effc4', '#c4103f', '#2f5bff', '#f4f0ff', '#f0d264'];
let palShift = 0, tileKick = 0;
const rc = c => { const i = PAL.indexOf(c); return i < 0 ? c : PAL[(i + palShift) % PAL.length]; };
let rimAng = 0, rimKick = 0, rimT = 0, avgDt = 16, stageDt = 0, frameN = 0; const wrapEl = document.getElementById('wrap');
// los avisos (canción, drop, actos) van dentro del tablero, en su parte de arriba
wrapEl.append(document.getElementById('banner'), document.getElementById('toast'));
let parts = [], pops = [], beams = [], shake = 0, boardPulse = 0, soft = false, rep = {}, last = 0;
let best = 0; try { best = +localStorage.getItem('grieta-best') || 0; } catch (e) {}

const game = new Game(onEvent); game.best = best; game.beatErr = () => audio.beatError();
audio.onDrop = () => game.ecstasy();            // drop de la música sintetizada
audio.onMusicDrop = () => game.ecstasy();       // drop real de la canción
audio.onTrack = m => toast('♪ ' + audio.songName + (m.drops.length ? '' : ' · ritmo en vivo'));
await audio.loadInfo(); await audio.restoreSongs();
function songText() {
  const n = audio.lib.length, k = audio.matched;
  $('song').textContent = n ? `Tus canciones: ${n} en orden aleatorio` + (k ? ` · ${k} con drops sincronizados` : '') : 'Música: pistas originales. Carga tus canciones para jugar con ellas.';
  $('unload').hidden = $('skip').hidden = !n;
}
songText();
// mundos en bucle aleatorio: cada uno sale una vez antes de repetir
let worldBag = [], worldNow = 0;
function nextWorld() {
  if (!worldBag.length) { worldBag = ACTS.map((_, i) => i); for (let i = worldBag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [worldBag[i], worldBag[j]] = [worldBag[j], worldBag[i]]; } if (worldBag[worldBag.length - 1] === worldNow) worldBag.unshift(worldBag.pop()); }
  return worldNow = worldBag.pop();
}
// dificultad recordada
// una sola dificultad: Normal
game.diff = DIFFS.normal;
let toastT;
function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 3500); }
let warned = -1;

// ---------- teselas de cristal precalculadas ----------
const tiles = {};
function tile(col, s, ghost) {
  const key = col + s + (ghost ? 'g' : ''); if (tiles[key]) return tiles[key];
  const pad = Math.ceil(s * .4), c = document.createElement('canvas'), S = s + pad * 2;
  c.width = c.height = S * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
  const m = Math.max(1, s * .06), r = Math.max(2, s * .16), X = pad + m, Y = pad + m, Z = s - 2 * m;
  // sombra de caída: 70% más brillante que antes, con relleno suave y halo para que resalte
  if (ghost) { x.shadowColor = col; x.shadowBlur = s * .35; x.fillStyle = hexA(col, .16); x.beginPath(); x.roundRect(X + 2, Y + 2, Z - 4, Z - 4, r); x.fill(); x.strokeStyle = hexA(col, .94); x.lineWidth = 1.6; x.setLineDash([3, 3]); x.stroke(); x.shadowBlur = 0; }
  else {
    // cristal holográfico: degradado suave alrededor del color de la pieza (poco giro de tono, para que cada color se vea fiel)
    x.shadowColor = col; x.shadowBlur = s * .55;
    const g = x.createLinearGradient(X, Y, X + Z, Y + Z); g.addColorStop(0, hexA('#ffffff', .95)); g.addColorStop(.22, hexA(hueShift(col, 12), .9)); g.addColorStop(.55, hexA(col, .85)); g.addColorStop(1, hexA(hueShift(col, -12), .5));
    x.fillStyle = g; x.beginPath(); x.roundRect(X, Y, Z, Z, r); x.fill(); x.shadowBlur = 0;
    x.strokeStyle = hexA('#ffffff', .7); x.lineWidth = 1; x.stroke();
    // faceta interior
    x.fillStyle = hexA('#ffffff', .22); x.beginPath(); x.moveTo(X + Z * .15, Y + Z * .15); x.lineTo(X + Z * .85, Y + Z * .15); x.lineTo(X + Z * .5, Y + Z * .5); x.closePath(); x.fill();
    x.fillStyle = hexA('#000000', .12); x.beginPath(); x.moveTo(X + Z * .15, Y + Z * .85); x.lineTo(X + Z * .85, Y + Z * .85); x.lineTo(X + Z * .5, Y + Z * .5); x.closePath(); x.fill();
  }
  return tiles[key] = { c, pad };
}
function hueShift(hex, deg) {
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return hex;
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, X = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [R, G, B] = h < 60 ? [c, X, 0] : h < 120 ? [X, c, 0] : h < 180 ? [0, c, X] : h < 240 ? [0, X, c] : h < 300 ? [X, 0, c] : [c, 0, X];
  return '#' + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
function drawTile(x, col, px, py, s, alpha = 1, ghost) { const t = tile(col, s, ghost); x.globalAlpha = ghost ? alpha : alpha * .7; x.drawImage(t.c, px - t.pad, py - t.pad, s + t.pad * 2, s + t.pad * 2); x.globalAlpha = 1; }

// ---------- tamaño ----------
function size() {
  const pad = $('pad'), padH = getComputedStyle(pad).display === 'none' ? 0 : pad.offsetHeight + $('kh').offsetHeight;
  const top = document.querySelector('header').offsetHeight + $('hud').offsetHeight;
  const aw = document.querySelector('aside').offsetWidth;
  const availH = innerHeight - top - padH - 26, availW = Math.min(innerWidth, 560) - aw - 24;
  cs = Math.max(12, Math.floor(Math.min(availH / H, availW / W)));
  bc.style.width = cs * W + 'px'; bc.style.height = cs * H + 'px'; bc.width = cs * W * dpr; bc.height = cs * H * dpr; bx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mini = Math.min(16, Math.floor((aw - 10) / 4.4), Math.floor(cs * .7));
  for (const [c, x, h] of [[nc, nx, mini * 3 * 3 + mini * 1.4], [hc, hx, mini * 3]]) { c.style.width = mini * 4.4 + 'px'; c.style.height = h + 'px'; c.width = mini * 4.4 * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
  miniKey = '';
}
addEventListener('resize', size);

// ---------- eventos del juego ----------
function onEvent(e) {
  const L = game.level;
  switch (e.type) {
    case 'clear': {
      audio._combo = e.combo; audio.play('clear', e.n); audio.setEnergy(game.energy);
      for (const y of e.rows) { beams.push({ y, t: 0 }); for (let x = 0; x < W; x++) burst(x, y, e.colors[e.rows.indexOf(y)][x] || '#fff', 7); }
      stage.shock(); shake = e.n * 3; boardPulse = 1; vibe(e.n >= 3 ? [20, 30, 40] : 25);
      const words = ['', 'Fila', 'Doble', 'Triple', 'GRIETA'];
      pop(words[e.n] + (e.combo > 0 ? `  · combo ${e.combo}` : ''), e.rows[0], '+' + e.pts, e.n >= 3);
      if (e.perfect) banner('Pista limpia', '+' + 2000 * L * game.mult);
      break;
    }
    case 'lock': audio.play(e.hard ? 'hard' : 'lock'); if (e.hard) shake = Math.max(shake, 2.5); break;
    case 'level': {
      audio.setLevel(e.level); audio.setSong(e.level - 1); audio.play('level');
      const a = nextWorld(); stage.setAct(a); setAccent(ACTS[a].ac);
      const name = `${ROMAN[(e.level - 1) % ROMAN.length]} · ${ACTS[a].name}`; $('act').textContent = name;
      banner('Acto ' + ROMAN[(e.level - 1) % ROMAN.length], ACTS[a].name + ' · nivel ' + e.level + ' · ♪ ' + audio.songName); break;
    }
    case 'full': if (!audio.media) { if (audio.mode === 'play') { audio.build(); banner('Carga llena', 'Prepárate para el drop…'); } } else game.ecstasy(); break;
    case 'climax':
      stage.drop = true; if (audio.media) audio.mode = 'drop';
      banner('ÉXTASIS', '7 s · caída ×4 · ' + (e.charged ? 'puntos ×3' : 'puntos ×2')); vibe([30, 40, 60]);
      $('energy').classList.add('hot'); break;
    case 'climaxEnd': audio.endDrop(); stage.drop = false; $('energy').classList.remove('hot'); audio.setEnergy(0); break;
    case 'mission': setMission(e.m); break;
    case 'missionProgress': setMission(e.m); break;
    case 'missionDone': audio.play('mission'); $('mission').classList.add('done'); $('mtxt').textContent = `✓ ${e.m.t}  +${e.pts}`; $('mbar').firstElementChild.style.width = '100%'; setTimeout(() => $('mission').classList.remove('done'), 1200); vibe(30); break;
    case 'over': {
      audio.play('over'); audio.endDrop(); stage.drop = false; $('energy').classList.remove('hot');
      if (game.score > best) { best = game.score; try { localStorage.setItem('grieta-best', best); } catch (err) {} }
      show('Fin del set', `Puntos ${game.score} · Filas ${game.lines} · Nivel ${game.level}` + (game.score >= best && game.score > 0 ? ' · ¡Nuevo récord!' : ''), 'Otra vez');
      break;
    }
  }
  if (e.type === 'clear' || e.type === 'lock' || e.type === 'missionDone') ui();
}
// eventos de ritmo emitidos por la lógica
const origEmit = game.emit.bind(game);
game.emit = ev => { if (ev.type === 'beat') { audio.play('beat'); pop(ev.streak > 1 ? `En el ritmo ×${Math.min(5, ev.streak)}` : 'En el ritmo', game.cur.y + 1, '+' + ev.pts, false, true); boardPulse = Math.max(boardPulse, .7); } origEmit(ev); };

function setMission(m) { if (!m) return; const prog = m.n > 1 ? ` ${Math.min(m.p, m.n)}/${m.n}` : ''; $('mtxt').textContent = 'Misión: ' + m.t + prog; }
let acNow = '#7fe7ff';
function setAccent(c) { acNow = c; document.documentElement.style.setProperty('--ac', c); }
function pop(t, row, sub, big, small) { pops.push({ t, sub, y: (row + .5) * cs, life: 1, big, small }); }
function burst(x, y, col, n) { if (reduce) n = 2; for (let i = 0; i < n; i++) parts.push({ x: (x + .5) * cs, y: (y + .5) * cs, vx: (Math.random() - .5) * 7, vy: -Math.random() * 5 - 1, l: 1, c: col, s: 1.5 + Math.random() * 2.5 }); }
function vibe(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
let banT;
function banner(t, s) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.innerHTML = ''; b.append(t); if (s) { const sm = document.createElement('small'); sm.textContent = s; b.append(sm); } b.hidden = false; clearTimeout(banT); banT = setTimeout(() => b.hidden = true, 1900); }
function show(t, p, b) { $('ot').textContent = t; $('op').textContent = p; $('go').textContent = b; $('overlay').hidden = false; }
function ui() {
  $('sc').textContent = game.score; $('lv').textContent = game.level; $('ln').textContent = game.lines;
  $('cb').textContent = Math.max(0, game.combo || 0); $('bt').textContent = game.beats || 0; $('hs').textContent = Math.max(best, game.score || 0);
  $('pz').textContent = game.state === 'pause' ? 'Seguir' : 'Pausa';
}

// ---------- dibujo del tablero ----------
let bgCache = null, miniKey = '';
function boardBg(w, h) {
  if (bgCache && bgCache.w === w && bgCache.h === h && bgCache.d === dpr) return bgCache.c;
  const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#02030a5c'); g.addColorStop(1, '#05040f56'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = hexA('#ffffff', .05); x.lineWidth = 1; x.beginPath();
  for (let i = 1; i < W; i++) { x.moveTo(i * cs + .5, 0); x.lineTo(i * cs + .5, h); }
  for (let j = 1; j < H; j++) { x.moveTo(0, j * cs + .5); x.lineTo(w, j * cs + .5); }
  x.stroke(); bgCache = { c, w, h, d: dpr }; return c;
}
// escribe en la pantalla solo si el texto o el ancho cambió (evita trabajo del navegador en cada cuadro)
const shown = {};
function setText(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
function setWidth(id, v) { v = Math.round(v * 10) / 10; if (shown[id + 'w'] !== v) { shown[id + 'w'] = v; $(id).firstElementChild.style.width = v + '%'; } }
function draw(dt, t) {
  const w = cs * W, h = cs * H;
  bx.save(); bx.clearRect(0, 0, w, h);
  if (shake > 0 && !reduce) bx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  const ac = acNow;
  // cristal del tablero con su cuadrícula: se dibuja una vez por tamaño y se copia en cada cuadro
  bx.drawImage(boardBg(w, h), 0, 0, w, h);
  if (game.grid) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = game.grid[y][x]; if (c) drawTile(bx, rc(c), x * cs, y * cs, cs, 1 + tileKick * .43); }
    if (game.cur && game.state !== 'over') {
      const act = game.active();
      for (const p of act) for (const [a, b] of p.ghost) if (b >= 0) drawTile(bx, rc(PIECES[p.k].c), a * cs, b * cs, cs, 1, true);
      for (const p of act) for (const [a, b] of p.cells) if (b >= 0) drawTile(bx, rc(PIECES[p.k].c), a * cs, b * cs, cs, 1 + tileKick * .43);
    }
  }
  bx.globalCompositeOperation = 'lighter';
  for (const b of beams) { b.t += dt / 380; const a = 1 - b.t, ex = b.t * w * .3; bx.fillStyle = hexA('#ffffff', a * .9); bx.fillRect(-ex, b.y * cs + cs * .2 * b.t, w + ex * 2, cs * (1 - b.t * .4)); bx.fillStyle = hexA(ac, a * .5); bx.fillRect(0, b.y * cs - cs * b.t, w, cs * (1 + b.t * 2)); }
  beams = beams.filter(b => b.t < 1);
  for (const q of parts) { q.x += q.vx * dt / 16; q.y += q.vy * dt / 16; q.vy += .22 * dt / 16; q.l -= dt / 800; bx.globalAlpha = Math.max(0, q.l); bx.fillStyle = q.c; bx.fillRect(q.x, q.y, q.s, q.s); }
  parts = parts.filter(q => q.l > 0); bx.globalAlpha = 1;
  // pulso del borde con el bombo
  if (boardPulse > 0) { bx.strokeStyle = hexA(ac, boardPulse * .8); bx.lineWidth = 3; bx.strokeRect(1.5, 1.5, w - 3, h - 3); }
  bx.globalCompositeOperation = 'source-over';
  // textos flotantes
  bx.textAlign = 'center';
  for (const p of pops) {
    p.life -= dt / 1300; p.y -= dt * .03; const a = Math.min(1, p.life * 2.5);
    bx.globalAlpha = Math.max(0, a); bx.shadowColor = ac; bx.shadowBlur = 12; bx.fillStyle = '#fff';
    bx.font = `400 ${p.small ? Math.max(11, cs * .5) : p.big ? cs * .95 : cs * .7}px Michroma, sans-serif`; bx.fillText(p.t, w / 2, p.y);
    bx.font = `700 ${Math.max(12, cs * .55)}px Inter, sans-serif`; bx.fillStyle = ac; bx.fillText(p.sub, w / 2, p.y + cs * .75);
  }
  bx.shadowBlur = 0; bx.globalAlpha = 1; pops = pops.filter(p => p.life > 0);
  bx.restore();
  // siguientes y guardada
  const mk = (game.queue || []).slice(0, 3).join('') + '|' + game.held + game.canHold + palShift + mini;
  if (mk !== miniKey) {
    miniKey = mk; nx.clearRect(0, 0, nc.width, nc.height); hx.clearRect(0, 0, hc.width, hc.height);
    if (game.queue) game.queue.slice(0, 3).forEach((k, i) => miniDraw(nx, k, i * (mini * 3 + mini * .7), mini));
    if (game.held) miniDraw(hx, game.held, 0, mini, !game.canHold);
  }
}
function miniDraw(x, k, top, s, dim) {
  const m = shape(k, 0), xs = m.map(p => p[0]), ys = m.map(p => p[1]);
  const mnx = Math.min(...xs), mny = Math.min(...ys), mw = Math.max(...xs) - mnx + 1, mh = Math.max(...ys) - mny + 1;
  const ox = (s * 4.4 - mw * s) / 2, oy = top + (s * 3 - mh * s) / 2;
  for (const [a, b] of m) drawTile(x, rc(PIECES[k].c), ox + (a - mnx) * s, oy + (b - mny) * s, s, dim ? .3 : 1);
}

// ---------- bucle ----------
function loop(t) {
  const dt = Math.min(100, t - (last || t)); last = t;
  if (game.state === 'play') {
    game.tick(dt, soft); for (const a in rep) { rep[a].t += dt; while (rep[a] && rep[a].t >= 45) { rep[a].t -= 45; act[a](); } }
    if (soft) ui();
    setWidth('ebar', game.energy);
    setText('mult', '×' + (game.climax > 0 ? game.mult : game.charged ? 3 : 1));
    game.musicDrops = audio.hasDrops;
    const nd = audio.nextDropIn();
    setText('elabel', game.climax > 0 ? 'Éxtasis' : nd != null && nd < 60 ? `Drop ${Math.max(0, Math.ceil(nd))}s` : 'Carga');
    if (nd != null && nd < 4 && nd > 0 && warned !== audio.dropIdx) { warned = audio.dropIdx; toast('Se acerca el drop…'); stage.warp = Math.max(stage.warp || 0, .25); }
    const m = game.mission; if (m) setWidth('mbar', Math.max(0, m.left / (45000 + (m.n > 1 ? 15000 : 0))) * 100);
  }
  for (const b of audio.popBeats()) { stage.beat(b); boardPulse = Math.max(boardPulse, b.soft ? .25 : .45); rimKick = Math.max(rimKick, b.soft ? .5 : 1); if (!b.soft) { tileKick = 1; if (!b.i) palShift = (palShift + 1) % PAL.length; } }
  // borde neón: avanza despacio y da un salto con cada golpe de la música
  rimKick = Math.max(0, rimKick - dt / 260); tileKick = Math.max(0, tileKick - dt / 220); rimAng = (rimAng + dt * (.012 + rimKick * (reduce ? .02 : .2)) * (game.climax > 0 ? 2 : 1)) % 360;
  rimT += dt; if (rimT >= 33) { rimT = 0; wrapEl.style.setProperty('--rim', rimAng.toFixed(0) + 'deg'); wrapEl.style.setProperty('--rp', rimKick.toFixed(2)); }
  stage.energy = game.energy || 0;
  // si el teléfono no llega a ~45 cuadros por segundo, el escenario de fondo se dibuja uno sí y uno no (el tablero siempre)
  avgDt += (dt - avgDt) * .05; stageDt += dt;
  if (!(avgDt > 22 && (frameN++ & 1))) { stage.draw(stageDt, t); stageDt = 0; }
  draw(dt, t);
  shake = Math.max(0, shake - dt / 40); boardPulse = Math.max(0, boardPulse - dt / 300);
  requestAnimationFrame(loop);
}

// ---------- controles ----------
const act = {
  left: () => game.move(-1, 0) && audio.play('move'), right: () => game.move(1, 0) && audio.play('move'),
  rot: () => game.turn(1) && audio.play('rot'), rotl: () => game.turn(-1) && audio.play('rot'),
  drop: () => game.hard(), hold: () => game.hold() && audio.play('hold'),
};
function press(a) { if (game.state !== 'play') return; if (a === 'down') { soft = true; return; } act[a](); if (a === 'left' || a === 'right') rep[a] = { t: -170 }; ui(); }
function release(a) { if (a === 'down') soft = false; delete rep[a]; }
const km = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rot', KeyX: 'rot', KeyZ: 'rotl', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold' };
addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') { pause(); return; }
  if ((e.code === 'Enter' || e.code === 'Space') && game.state !== 'play') { e.preventDefault(); go(); return; }
  const a = km[e.code]; if (!a) return; e.preventDefault(); if (e.repeat) return; press(a);
});
addEventListener('keyup', e => { const a = km[e.code]; if (a) release(a); });
for (const b of document.querySelectorAll('.cb')) {
  const a = b.dataset.a;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); press(a); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { b.classList.remove('on'); release(a); });
}
let tp = null;
bc.addEventListener('pointerdown', e => { tp = { x: e.clientX, y: e.clientY, sy: e.clientY, t: performance.now(), m: false }; });
bc.addEventListener('pointermove', e => {
  if (!tp || game.state !== 'play') return; const dx = e.clientX - tp.x, dy = e.clientY - tp.y;
  if (Math.abs(dx) > cs * .9) { act[dx > 0 ? 'right' : 'left'](); tp.x = e.clientX; tp.m = true; }
  if (dy > cs * .9) { game.move(0, 1); tp.y = e.clientY; tp.m = true; }
});
bc.addEventListener('pointerup', e => {
  if (!tp) return; const dt = performance.now() - tp.t, dy = e.clientY - tp.sy;
  if (game.state === 'play') { if (dy > cs * 3 && dt < 260) act.drop(); else if (!tp.m && dt < 300) act.rot(); }
  tp = null; ui();
});
function go() {
  audio.init();
  if (game.state === 'pause') { pause(); return; }
  game.diff = DIFFS.normal; game.start(); audio.setLevel(1); audio.setSong(0); audio.endDrop(); audio.setEnergy(0); stage.drop = false;
  const a = nextWorld(); stage.setAct(a); setAccent(ACTS[a].ac); $('act').textContent = 'I · ' + ACTS[a].name;
  if (audio.hasSongs) audio.playList();
  $('overlay').hidden = true; ui(); banner('Acto I', ACTS[a].name);
}
function pause() {
  if (game.state === 'play') { game.state = 'pause'; audio.suspend(); show('Pausa', 'La pista te espera.', 'Seguir'); }
  else if (game.state === 'pause') { game.state = 'play'; audio.init(); audio.resume(); $('overlay').hidden = true; last = performance.now(); }
  ui();
}
$('go').addEventListener('click', go);
$('file').addEventListener('change', async e => {
  const files = [...e.target.files]; if (!files.length) return; $('song').textContent = 'Guardando ' + files.length + ' canciones…';
  audio.init(); await audio.addSongs(files); e.target.value = '';
  if (audio.saveFail) toast('No se pudieron guardar en este navegador: tendrás que cargarlas de nuevo la próxima vez');
  songText(); if (game.state === 'play') audio.playList();
});
$('unload').addEventListener('click', async () => { await audio.clearSongs(); songText(); });
$('skip').addEventListener('click', () => { audio.init(); if (!audio.el) audio.playList(); else audio.nextTrack(); if (game.state !== 'play') audio.suspend(); });
$('pz').addEventListener('click', pause);
$('mus').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); audio.setMusic(on); });
$('snd').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); audio.setSfx(on); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play') pause(); });
if (matchMedia('(hover: none)').matches) $('kh').textContent = 'Toca el tablero para girar · desliza para mover · desliza rápido abajo para soltar';

// conservar la partida si la página se actualiza
const hot = window.claude?.hot;
hot?.snapshot?.(() => (game.state === 'play' || game.state === 'pause') ? game.snapshot() : {});
$('loading')?.remove();
function boot(d) {
  if (d && d.grid && game.restore(d) !== false) { show('Pausa', 'La pista te espera.', 'Seguir'); const a = (game.level - 1) % ACTS.length; stage.setAct(a); stage.mix = 1; setAccent(ACTS[a].ac); }
  ui(); size(); requestAnimationFrame(loop);
}
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});

// app instalable: guarda el juego para usarlo sin internet (fuera del visor de Claude)
if ('serviceWorker' in navigator && !hot) navigator.serviceWorker.register('sw.js').catch(() => {});
// mantener la pantalla encendida mientras se juega
let lock = null;
async function keepAwake() { try { if (!lock && navigator.wakeLock && game.state === 'play') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch (e) {} }
setInterval(() => { if (game.state === 'play') keepAwake(); else if (lock) { lock.release().catch(() => {}); lock = null; } }, 2000);
