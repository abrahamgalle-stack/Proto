// Escenario de fondo: espacio, eclipse con corona, geometría sagrada,
// láseres, niebla y público que baila con cada golpe del bombo.

export const ACTS = [
  { name: 'Túnel', ac: '#b06bff', sky: ['#020008', '#12062a', '#2a0b52'] },
  { name: 'Metrópolis', ac: '#22e4ff', sky: ['#01040a', '#061a2e', '#0b2f4a'] },
  { name: 'Cristal', ac: '#ff5ad1', sky: ['#05010a', '#1c0626', '#3a0a40'] },
  { name: 'Cubos', ac: '#ff3dc8', sky: ['#05010a', '#1e0530', '#3a0a50'] },
  { name: 'Galaxia', ac: '#4da3ff', sky: ['#01020a', '#081236', '#151e5e'] },
  { name: 'Hexágonos', ac: '#ff2a3d', sky: ['#060000', '#220205', '#40060c'] },
  { name: 'Portal', ac: '#ff3df0', sky: ['#04010a', '#1a0630', '#330a4e'] },
  { name: 'Atardecer', ac: '#ff8a5c', sky: ['#1a0a24', '#6a2048', '#ff7a5c'] },
  { name: 'Simetría', ac: '#e8ecff', sky: ['#000000', '#0a0a10', '#1a1a24'] },
  { name: 'Circuito', ac: '#ffffff', sky: ['#000000', '#0c0c0c', '#1c1c1c'] },
  { name: 'Fuego', ac: '#ff9a3d', sky: ['#05010a', '#1a0a14', '#3a1a10'] },
  { name: 'Matriz', ac: '#cfd6e6', sky: ['#000000', '#08080c', '#14141c'] },
  { name: 'Infinito', ac: '#22e4ff', sky: ['#04020c', '#120a26', '#1e0c3a'] },
  { name: 'Túnel verde', ac: '#2dffb0', sky: ['#00050a', '#021a1c', '#043a34'] },
  { name: 'Avenida', ac: '#ff3d9a', sky: ['#01030a', '#0a0a26', '#1a0a3a'] },
  { name: 'Ronroneo', ac: '#c9a0ff', sky: ['#0c0814', '#2a1a40', '#5a4278'] },
  { name: 'Felino', ac: '#ff4df0', sky: ['#05020e', '#1a0a30', '#3a1452'] },
  { name: 'Relieve', ac: '#c8ccd6', sky: ['#050505', '#141416', '#26262a'] },
  { name: 'Humo', ac: '#ff4d6d', sky: ['#02020a', '#140616', '#2a0a1e'] },
  { name: 'Hiperespacio', ac: '#ff3df0', sky: ['#000004', '#0a0418', '#1a0830'] },
  { name: 'Prisma', ac: '#22e4ff', sky: ['#02000a', '#0c0626', '#1a0a44'] },
  { name: 'Laboratorio', ac: '#3dd8ff', sky: ['#01040a', '#0a1426', '#1a1040'] },
  { name: 'Abismo', ac: '#1fffc0', sky: ['#000604', '#021612', '#06302a'] },
  { name: 'Mirador', ac: '#3d8bff', sky: ['#01030a', '#06122a', '#10224a'] },
  { name: 'Ciudadela', ac: '#a98bff', sky: ['#0a0814', '#241a40', '#5a4a80'] },
];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Stage {
  constructor(cv) {
    this.cv = cv; this.x = cv.getContext('2d');
    this.act = 0; this.mix = 1; this.prev = 0;
    this.pulse = 0; this.flash = 0; this.drop = false; this.energy = 0; this.shocks = [];
    this.stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random() * .8, z: Math.random(), p: Math.random() * 6 }));
    this.dust = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: .2 + Math.random() * .6 }));
    this.crowd = Array.from({ length: 46 }, (_, i) => ({ x: (i + Math.random() * .6) / 46, h: .8 + Math.random() * .4, arm: Math.random(), ph: Math.random() * 6, up: Math.random() < .5 }));
    addEventListener('resize', () => this.size()); this.size();
  }
  size() {
    const d = Math.min(1.5, devicePixelRatio || 1); this.d = d;
    this.w = innerWidth; this.h = innerHeight; this.cv.width = this.w * d; this.cv.height = this.h * d;
  }
  setAct(i) { if (i === this.act) return; this.prev = this.act; this.act = i; this.mix = 0; }
  beat(b) { this.pulse = 1; if (b.drop && !reduce) this.flash = .35; this.crowd.forEach(c => { if (Math.random() < .3) c.up = !c.up; }); }
  shock(y) { this.shocks.push({ y, t: 0 }); }
  color(i) { return ACTS[i % ACTS.length]; }
  draw(dt, t) {
    const x = this.x, w = this.w, h = this.h, d = this.d;
    this.mix = Math.min(1, this.mix + dt / 2500);
    const A = this.color(this.act), B = this.color(this.prev), ac = A.ac;
    x.setTransform(d, 0, 0, d, 0, 0);
    // cielo
    const g = x.createLinearGradient(0, 0, 0, h);
    A.sky.forEach((c, k) => g.addColorStop(k / 2, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (this.mix < 1) { x.globalAlpha = 1 - this.mix; const g2 = x.createLinearGradient(0, 0, 0, h); B.sky.forEach((c, k) => g2.addColorStop(k / 2, c)); x.fillStyle = g2; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
    const P = this.pulse, E = this.energy / 100;
    // estrellas
    for (const s of this.stars) {
      const tw = .4 + .6 * Math.abs(Math.sin(t / 900 + s.p));
      x.fillStyle = `rgba(255,255,255,${(.15 + s.z * .6) * tw})`;
      const sx = ((s.x + t * .000004 * (1 + s.z)) % 1) * w; x.fillRect(sx, s.y * h, 1 + s.z, 1 + s.z);
    }
    // eclipse
    const cx = w / 2, cy = h * .33, R = Math.min(w, h) * (.17 + P * .006 + (this.drop ? .02 : 0));
    x.globalCompositeOperation = 'lighter';
    const cor = x.createRadialGradient(cx, cy, R * .9, cx, cy, R * (2.6 + E * .8 + P * .3));
    cor.addColorStop(0, hexA(ac, .75)); cor.addColorStop(.2, hexA(ac, .25)); cor.addColorStop(1, hexA(ac, 0));
    x.fillStyle = cor; x.beginPath(); x.arc(cx, cy, R * 3.6, 0, 7); x.fill();
    // rayos de luz desde el eclipse
    const nr = 14; x.save(); x.translate(cx, cy); x.rotate(t / 26000);
    for (let k = 0; k < nr; k++) {
      const a = k / nr * Math.PI * 2, len = R * (3 + Math.sin(t / 1300 + k) * .8 + E);
      x.fillStyle = hexA(ac, .05 + P * .04); x.beginPath(); x.moveTo(0, 0);
      x.lineTo(Math.cos(a - .04) * len, Math.sin(a - .04) * len); x.lineTo(Math.cos(a + .04) * len, Math.sin(a + .04) * len); x.fill();
    }
    x.restore();
    // geometría sagrada girando
    x.strokeStyle = hexA('#ffffff', .12 + P * .12); x.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const rr = R * (1.45 + k * .42), rot = t / (9000 + k * 4000) * (k % 2 ? -1 : 1), n = [3, 6, 4][k];
      x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke();
      x.beginPath(); for (let j = 0; j <= n; j++) { const a = rot + j / n * Math.PI * 2; j ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
    // disco negro con borde brillante
    x.fillStyle = '#000'; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    x.strokeStyle = hexA('#ffffff', .85); x.lineWidth = 1.5 + P * 1.5; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
    // ondas expansivas al limpiar filas
    for (const s of this.shocks) { s.t += dt / 1100; x.strokeStyle = hexA(ac, .5 * (1 - s.t)); x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R * (1 + s.t * 5), 0, 7); x.stroke(); }
    this.shocks = this.shocks.filter(s => s.t < 1);
    // láseres desde el escenario
    x.globalCompositeOperation = 'lighter';
    const nb = this.drop ? 12 : 4 + Math.round(E * 6), base = h * .9;
    for (let k = 0; k < nb; k++) {
      const src = (k % 3 + .5) / 3 * w, sw = Math.sin(t / (1600 + k * 130) + k * 1.7) * .9;
      const a = -Math.PI / 2 + sw, len = h * 1.3;
      const lg = x.createLinearGradient(src, base, src + Math.cos(a) * len, base + Math.sin(a) * len);
      lg.addColorStop(0, hexA(k % 2 ? '#ffffff' : ac, .5 + P * .3)); lg.addColorStop(1, hexA(ac, 0));
      x.strokeStyle = lg; x.lineWidth = 1.5 + (this.drop ? 1 : 0); x.beginPath(); x.moveTo(src, base); x.lineTo(src + Math.cos(a) * len, base + Math.sin(a) * len); x.stroke();
    }
    // polvo flotando en la luz
    for (const p of this.dust) { p.y -= p.v * dt / 30000; if (p.y < 0) p.y = 1; x.fillStyle = hexA(ac, .25); x.fillRect(p.x * w + Math.sin(t / 2000 + p.v * 9) * 12, p.y * h, 2, 2); }
    x.globalCompositeOperation = 'source-over';
    // niebla
    const fg = x.createLinearGradient(0, h * .6, 0, h);
    fg.addColorStop(0, hexA(ac, 0)); fg.addColorStop(.6, hexA(ac, .12 + P * .05)); fg.addColorStop(1, hexA('#000000', .6));
    x.fillStyle = fg; x.fillRect(0, h * .6, w, h * .4);
    // público
    const by = h + 4, s = Math.max(16, Math.min(34, w / 30));
    x.fillStyle = '#010205';
    for (const c of this.crowd) {
      const bob = Math.sin(t / 240 + c.ph) * 2 + P * 4 * (c.up ? 1 : .4), px = c.x * w, hh = s * c.h, top = by - hh * 1.9 - bob;
      x.beginPath(); x.arc(px, top, hh * .32, 0, 7); x.fill();
      x.beginPath(); x.moveTo(px - hh * .55, by); x.quadraticCurveTo(px - hh * .5, top + hh * .4, px, top + hh * .35); x.quadraticCurveTo(px + hh * .5, top + hh * .4, px + hh * .55, by); x.fill();
      if (c.up || this.drop) { x.strokeStyle = '#010205'; x.lineWidth = hh * .16; x.lineCap = 'round'; x.beginPath(); const sway = Math.sin(t / 300 + c.ph) * hh * .2; x.moveTo(px + hh * .3, top + hh * .5); x.lineTo(px + hh * .45 + sway, top - hh * .7); x.stroke(); if (this.drop) { x.beginPath(); x.moveTo(px - hh * .3, top + hh * .5); x.lineTo(px - hh * .45 - sway, top - hh * .7); x.stroke(); } }
    }
    // destello del drop
    if (this.flash > 0) { x.fillStyle = `rgba(255,255,255,${this.flash})`; x.fillRect(0, 0, w, h); this.flash = Math.max(0, this.flash - dt / 300); }
    this.pulse = Math.max(0, this.pulse - dt / 260);
  }
}
export function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
