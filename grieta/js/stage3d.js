// Escenario 3D con WebGL (Three.js) y resplandor real (bloom).
// Cinco mundos, uno por acto, inspirados en las referencias de Abraham:
// túnel de triángulos, ciudad neón, cristales holográficos, muro de cubos, galaxia de partículas,
// hexágonos rojos, portal de anillos, ciudad al atardecer y luces simétricas.
// Misma interfaz que Stage (stage.js): setAct, beat, shock, drop, energy, draw.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ACTS } from './stage.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(pointer: coarse)').matches;
const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const VIOLET = new THREE.Color('#9b4dff'), CYAN = new THREE.Color('#22e4ff'), PINK = new THREE.Color('#ff3dc8'), BLUE = new THREE.Color('#3d6bff');
const rnd = (a, b) => a + Math.random() * (b - a);

export class Stage3D {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    r.setClearColor(0x000000); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .85;
    this.act = 0; this.drop = false; this.energy = 0; this.pulse = 0; this.flash = 0; this.warp = 0; this.shake = 0;
    this.ac = new THREE.Color(ACTS[0].ac); this.target = this.ac.clone();
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.FogExp2(0x000000, .03);
    this.cam = new THREE.PerspectiveCamera(60, 1, .1, 400); s.add(this.cam);
    this.U = { t: { value: 0 }, pulse: { value: 0 }, ac: { value: this.ac }, energy: { value: 0 } };
    this.smoke(); this.streaks(); this.shocks = [];
    this.worlds = [this.tunnel(), this.city(), this.crystals(), this.cubes(), this.galaxy(), this.hexes(), this.portal(), this.sunset(), this.symmetry()];
    this.worlds.forEach((w, i) => { w.g.visible = i === 0; s.add(w.g); });
    this.comp = new EffectComposer(r);
    this.comp.addPass(new RenderPass(s, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .45, .22);
    this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    addEventListener('resize', () => this.size()); this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, pr = Math.min(mobile ? 1.25 : 1.75, devicePixelRatio || 1);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
    this.bloom.resolution.set(w * pr / 2, h * pr / 2);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 80 : 60; this.cam.updateProjectionMatrix();
  }

  // ---------- fondo de humo de colores (común a todos los mundos) ----------
  smoke() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { ...this.U, amt: { value: .35 } }, depthTest: false, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}',
      fragmentShader: `uniform float t,pulse,energy,amt;uniform vec3 ac;varying vec2 v;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
        void main(){vec2 p=v*vec2(3.,2.);float q=fbm(p+vec2(t*.03,-t*.02));float r=fbm(p*1.4+q*2.2+vec2(-t*.04,t*.05));
        vec3 c=mix(vec3(.61,.30,1.),vec3(.13,.89,1.),smoothstep(.3,.8,r));c=mix(c,vec3(1.,.24,.78),smoothstep(.55,.9,q));c=mix(c,ac,.35);
        float k=pow(smoothstep(.45,1.,r),2.5)*(amt+energy*.12+pulse*.04);
        gl_FragColor=vec4(c*k,1.);}`,
    }));
    m.frustumCulled = false; m.renderOrder = -10; this.smokeM = m; this.scene.add(m);
  }

  // ---------- rayos de luz que pasan volando (luces neón) ----------
  streaks() {
    const N = mobile ? 70 : 140, g = new THREE.BoxGeometry(.03, .03, 1);
    const m = this.streak = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ ...ADD, toneMapped: false, fog: false }), N);
    this.sd = Array.from({ length: N }, () => this.newStreak({}, true));
    const c = new THREE.Color(); this.sd.forEach((d, i) => m.setColorAt(i, c.copy([VIOLET, CYAN, PINK, BLUE][i % 4]).multiplyScalar(1.6)));
    m.frustumCulled = false; this.cam.add(m);
  }
  newStreak(d, init) {
    const a = Math.random() * Math.PI * 2, r = rnd(2.5, 9);
    return Object.assign(d, { x: Math.cos(a) * r, y: Math.sin(a) * r, z: init ? rnd(-120, -2) : rnd(-140, -100), len: rnd(2, 9), v: rnd(.6, 1.4) });
  }

  // ---------- mundo 1: túnel de triángulos ----------
  tunnel() {
    const g = new THREE.Group(), N = 46, bar = new THREE.BoxGeometry(1, .12, .12);
    const m = new THREE.InstancedMesh(bar, new THREE.MeshBasicMaterial({ toneMapped: false }), N * 6);
    const items = []; const c = new THREE.Color();
    for (let i = 0; i < N; i++) items.push({ z: -i * 3.2, rot: i * .07, inner: i % 3 === 0 });
    let k = 0; for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) m.setColorAt(k++, c.copy(j < 3 ? (i % 2 ? VIOLET : CYAN) : PINK).multiplyScalar(j < 3 ? 1.1 : .7));
    g.add(m); const T = new THREE.Object3D();
    return {
      g, cam: [0, 0, 6], look: [0, 0, -30],
      tick: (dt, t, sp, P) => {
        let k = 0;
        for (const it of items) {
          it.z += sp * dt * .012; if (it.z > 8) it.z -= N * 3.2;
          for (let j = 0; j < 6; j++) {
            const outer = j < 3, R = outer ? 6 : 3.4, a = it.rot + t * .08 + (j % 3) / 3 * Math.PI * 2 + (outer ? 0 : Math.PI / 3);
            const side = R * Math.sqrt(3), cx = Math.cos(a + Math.PI / 3) * R * .5, cy = Math.sin(a + Math.PI / 3) * R * .5;
            T.position.set(cx, cy, it.z); T.rotation.set(0, 0, a + Math.PI / 3 + Math.PI / 2);
            const show = outer || it.inner; T.scale.set(show ? side : 0.0001, 1 + P * .6, 1); T.updateMatrix(); m.setMatrixAt(k++, T.matrix);
          }
        }
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ---------- mundo 2: ciudad neón vista desde arriba ----------
  city() {
    const g = new THREE.Group(), S = mobile ? 14 : 18, N = S * S, sp = 3.2;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
    const col = new Float32Array(N * 3), hh = new Float32Array(N);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: `attribute vec3 aCol;attribute float aH;varying vec2 v;varying vec3 c;varying float d,hy;varying vec3 nn;
        void main(){v=uv;c=aCol;nn=normal;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);hy=position.y*aH;vec4 mv=viewMatrix*w;d=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float t,pulse;varying vec2 v;varying vec3 c;varying float d,hy;varying vec3 nn;
        void main(){float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y));float edge=smoothstep(.06,.0,e);
        vec2 wv=vec2(v.x*4.,hy*1.6);float win=step(.55,fract(wv.x))*step(.5,fract(wv.y))*step(.62,fract(sin(dot(floor(wv),vec2(12.9,78.2)))*437.5+t*.05));
        float side=1.-abs(nn.y);vec3 col=c*(edge*(1.3+pulse*.8))+c*win*side*.45;
        gl_FragColor=vec4(col*exp(-d*.022),1.);}`,
    });
    const m = new THREE.InstancedMesh(geo, mat, N), T = new THREE.Object3D(), pal = [CYAN, PINK, VIOLET, BLUE, new THREE.Color('#ffd23d')];
    const cells = [];
    for (let i = 0; i < N; i++) {
      const x = (i % S - S / 2 + .5) * sp, z = -Math.floor(i / S) * sp, h = Math.pow(Math.random(), 2) * 14 + 1.5, road = Math.abs(x) < 2;
      cells.push({ x, z, h: road ? .01 : h, w: rnd(1.6, 2.6) });
      const cc = pal[Math.random() * pal.length | 0]; col.set([cc.r, cc.g, cc.b], i * 3); hh[i] = road ? .01 : h;
    }
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aH', new THREE.InstancedBufferAttribute(hh, 1));
    // lluvia
    const RN = mobile ? 600 : 1200, rp = new Float32Array(RN * 6);
    for (let i = 0; i < RN; i++) { const x = rnd(-30, 30), y = rnd(0, 30), z = rnd(-60, 10); rp.set([x, y, z, x, y - .6, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x6fd8ff, ...ADD, opacity: .35 }));
    g.add(m, rain);
    return {
      g, cam: [0, 13, 10], look: [0, 2, -30],
      tick: (dt, t, spd, P) => {
        cells.forEach((c, i) => { c.z += spd * dt * .006; if (c.z > 12) c.z -= S * sp; T.position.set(c.x, 0, c.z); T.scale.set(c.w, c.h * (1 + P * .04), c.w); T.updateMatrix(); m.setMatrixAt(i, T.matrix); });
        m.instanceMatrix.needsUpdate = true;
        const a = rg.attributes.position.array; for (let i = 1; i < a.length; i += 6) { a[i] -= dt * .03; a[i + 3] -= dt * .03; if (a[i] < 0) { a[i] += 30; a[i + 3] += 30; } }
        rg.attributes.position.needsUpdate = true;
      },
    };
  }

  // ---------- mundo 3: cristales holográficos ----------
  crystals() {
    const g = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, ...ADD, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 n,vv;void main(){n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vv=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader: `uniform float t,pulse;varying vec3 n,vv;
        vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.333,.667))*6.-3.)-1.,0.,1.);}
        void main(){float f=pow(1.-abs(dot(n,vv)),2.);vec3 c=hue(dot(n,vec3(.6,.3,.8))*1.3+t*.05+f);
        gl_FragColor=vec4(c*(.14+f*1.7+pulse*.3),1.);}`,
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, ...ADD, opacity: .55 });
    const items = [];
    const big = new THREE.OctahedronGeometry(1, 0); big.scale(.55, 1.6, .55);
    const shard = new THREE.TetrahedronGeometry(1, 0);
    for (let i = 0; i < (mobile ? 26 : 40); i++) {
      const geo = i < 8 ? big : shard, mesh = new THREE.Mesh(geo, mat);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
      const s = i < 8 ? rnd(1.6, 3) : rnd(.25, .8); mesh.scale.setScalar(s);
      const it = { mesh, x: rnd(-14, 14), y: rnd(-7, 9), z: rnd(-50, -6), rx: rnd(-.6, .6), ry: rnd(-.8, .8), ph: rnd(0, 6) };
      if (i < 8) { const a = i / 8 * Math.PI * 2; it.x = Math.cos(a) * 11; it.y = Math.sin(a) * 6 + 1; it.z = -20; }
      items.push(it); g.add(mesh);
    }
    return {
      g, cam: [0, 1, 8], look: [0, 1, -20],
      tick: (dt, t, sp, P) => {
        g.rotation.z = Math.sin(t * .05) * .3;
        for (const it of items) {
          it.mesh.rotation.x += it.rx * dt / 1000; it.mesh.rotation.y += it.ry * dt / 1000 * (1 + P);
          it.z += sp * dt * .002; if (it.z > 6) it.z = -55;
          it.mesh.position.set(it.x, it.y + Math.sin(t * .6 + it.ph) * .5, it.z);
        }
      },
    };
  }

  // ---------- mundo 4: galaxia espiral de partículas ----------
  galaxy() {
    const g = new THREE.Group(), N = mobile ? 4000 : 9000, p = new Float32Array(N * 3), c = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const arm = i % 3, r = Math.pow(Math.random(), .7) * 16 + .3, a = arm / 3 * Math.PI * 2 + r * .45 + rnd(-.3, .3) / (r * .15 + .4);
      p.set([Math.cos(a) * r, rnd(-.4, .4) * (1.2 - r / 18), Math.sin(a) * r], i * 3);
      const col = new THREE.Color().lerpColors(CYAN, PINK, Math.min(1, r / 12 + rnd(-.15, .15))); if (r < 1.6) col.lerp(new THREE.Color(1, 1, 1), .7);
      c.set([col.r, col.g, col.b], i * 3);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: mobile ? .12 : .09, vertexColors: true, ...ADD, fog: false, toneMapped: false, opacity: .8 }));
    const core = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false }));
    const disc = new THREE.Group(); disc.add(pts, core); disc.position.set(0, 0, -16); disc.rotation.x = 1.05; g.add(disc);
    return {
      g, cam: [0, 2, 8], look: [0, -1, -16],
      tick: (dt, t, sp, P) => { pts.rotation.y -= dt * .00012 * (1 + sp * .4); core.scale.setScalar(1 + P * .4); },
    };
  }

  // ---------- mundo 5: portal de anillos ----------
  portal() {
    const g = new THREE.Group(), N = 40;
    const arc = new THREE.TorusGeometry(5, .06, 6, 90, Math.PI * 1.6);
    const m = new THREE.InstancedMesh(arc, new THREE.MeshBasicMaterial({ toneMapped: false }), N * 2);
    const c = new THREE.Color(), items = [];
    for (let i = 0; i < N; i++) items.push({ z: -i * 2.4, a: rnd(0, 6), sp: rnd(-.6, .6) });
    for (let i = 0; i < N * 2; i++) m.setColorAt(i, c.copy(i % 2 ? PINK : CYAN).lerp(VIOLET, (i % 5) / 6).multiplyScalar(1.0));
    // pasillo con marcos (túnel de laboratorio)
    const frame = new THREE.InstancedMesh(new THREE.TorusGeometry(7.2, .12, 4, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), 14);
    for (let i = 0; i < 14; i++) frame.setColorAt(i, c.copy(i % 2 ? CYAN : PINK).multiplyScalar(1.1));
    const fz = Array.from({ length: 14 }, (_, i) => -i * 7);
    g.add(m, frame); const T = new THREE.Object3D();
    return {
      g, cam: [0, 0, 6], look: [0, 0, -30],
      tick: (dt, t, spd, P) => {
        items.forEach((it, i) => {
          it.z += spd * dt * .01; if (it.z > 8) it.z -= N * 2.4;
          for (let j = 0; j < 2; j++) { T.position.set(0, 0, it.z); T.rotation.set(0, 0, it.a + t * it.sp + j * Math.PI); const s = j ? .62 : 1; T.scale.set(s * (1 + P * .05), s * (1 + P * .05), 1); T.updateMatrix(); m.setMatrixAt(i * 2 + j, T.matrix); }
        });
        fz.forEach((z, i) => { fz[i] = z + spd * dt * .01; if (fz[i] > 8) fz[i] -= 14 * 7; T.position.set(0, 0, fz[i]); T.rotation.set(0, 0, Math.PI / 6); T.scale.set(1, 1, 1); T.updateMatrix(); frame.setMatrixAt(i, T.matrix); });
        m.instanceMatrix.needsUpdate = frame.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ---------- mundo: muro de cubos neón ----------
  cubes() {
    const g = new THREE.Group(), CX = mobile ? 14 : 20, CY = mobile ? 12 : 12, N = CX * CY, sz = 2;
    const geo = new THREE.BoxGeometry(sz * .94, sz * .94, sz * .94), col = new Float32Array(N * 3), hh = new Float32Array(N).fill(1);
    const pal = [PINK, CYAN, VIOLET, new THREE.Color('#5a2dff')];
    for (let i = 0; i < N; i++) { const c = pal[Math.random() * pal.length | 0]; col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aH', new THREE.InstancedBufferAttribute(hh, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: `attribute vec3 aCol;varying vec2 v;varying vec3 c,nn;varying float d;
        void main(){v=uv;c=aCol;nn=normalize(mat3(instanceMatrix)*normal);vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float pulse;varying vec2 v;varying vec3 c,nn;varying float d;
        void main(){float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y));float edge=smoothstep(.07,0.,e);
        float face=.12+.25*max(0.,nn.z)+.2*max(0.,nn.y);vec3 col=c*(face+edge*(1.1+pulse*.7));
        gl_FragColor=vec4(col*exp(-d*.02),1.);}`,
    });
    const m = new THREE.InstancedMesh(geo, mat, N), T = new THREE.Object3D(), ph = Array.from({ length: N }, () => Math.random() * 6);
    g.add(m); g.rotation.set(-.2, .18, .08);
    return {
      g, cam: [0, 0, 10], look: [0, 0, -18], smoke: .12,
      tick: (dt, t, sp, P) => {
        for (let i = 0; i < N; i++) {
          const x = (i % CX - CX / 2 + .5) * sz, y = (Math.floor(i / CX) - CY / 2 + .5) * sz;
          const wave = Math.sin(x * .25 + t * .9 * sp * .5) * Math.cos(y * .3 - t * .7) * 1.6 + Math.sin(ph[i] + t * 1.5) * .3 + P * (ph[i] > 4.5 ? 1.5 : 0);
          T.position.set(x, y, -18 + wave); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1 + Math.max(0, wave) * .4); T.updateMatrix(); m.setMatrixAt(i, T.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ---------- mundo: hexágonos rojos con humo ----------
  hexes() {
    const g = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(140, 90), new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float t,pulse,energy;varying vec2 v;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.1+3.1;a*=.5;}return s;}
        float hexd(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.732))),p.x);}
        void main(){vec2 p=v*.12;vec2 r=vec2(1.,1.732),hr=r*.5;vec2 a=mod(p,r)-hr,b=mod(p-hr,r)-hr;vec2 gv=dot(a,a)<dot(b,b)?a:b;
        vec2 id=p-gv;float edge=smoothstep(.05,.0,abs(hexd(gv)-.5));
        float lit=step(.72,h(id+floor(t*.5)));
        float sm=fbm(v*.05+vec2(t*.05,-t*.03));sm=pow(sm,2.2)*2.;
        vec3 red=vec3(1.,.08,.12);
        vec3 col=red*(edge*(.18+lit*.9+pulse*.4)+sm*(.22+energy*.2));
        gl_FragColor=vec4(col,1.);}`,
    }));
    plane.position.z = -30; g.add(plane);
    // brasas
    const N = mobile ? 300 : 600, p = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) p.set([rnd(-30, 30), rnd(-15, 15), rnd(-28, 0)], i * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, .2, .2), size: .12, ...ADD, toneMapped: false }));
    g.add(pts);
    return {
      g, cam: [0, 0, 8], look: [0, 0, -30], smoke: 0,
      tick: (dt, t, sp, P) => {
        plane.rotation.z = Math.sin(t * .05) * .1; plane.scale.setScalar(1 + P * .01);
        const a = pg.attributes.position.array; for (let i = 1; i < a.length; i += 3) { a[i] += dt * .002 * sp; if (a[i] > 15) a[i] = -15; } pg.attributes.position.needsUpdate = true;
      },
    };
  }

  // ---------- mundo: ciudad futurista al atardecer ----------
  sunset() {
    const g = new THREE.Group();
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float t,pulse;varying vec2 v;
        void main(){float y=v.y;vec3 c=mix(vec3(1.,.42,.36),vec3(.55,.16,.42),smoothstep(.42,.62,y));c=mix(c,vec3(.08,.06,.2),smoothstep(.6,.95,y));
        float sun=exp(-length((v-vec2(.62,.47))*vec2(2.,1.))*18.)*(1.2+pulse*.3);c+=vec3(1.,.8,.6)*sun;
        float bands=step(.5,fract(y*60.))*smoothstep(.5,.4,y)*.08;c-=bands;
        gl_FragColor=vec4(c*.42,1.);}`,
    }));
    sky.position.set(0, 30, -120); g.add(sky);
    // planeta con anillo
    const planet = new THREE.Group(); planet.position.set(-40, 48, -110);
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(16, 48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#3a1a4a'), fog: false })));
    const ring = new THREE.Mesh(new THREE.RingGeometry(20, 27, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb08a'), ...ADD, opacity: .22, side: THREE.DoubleSide, fog: false }));
    ring.rotation.x = 1.25; planet.add(ring); g.add(planet);
    // edificios en siluetas con ventanas cian y rosa
    const N = mobile ? 160 : 260, geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
    const col = new Float32Array(N * 3), hh = new Float32Array(N), T = new THREE.Object3D(), mats = [];
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: `attribute vec3 aCol;attribute float aH;varying vec2 v;varying vec3 c;varying float hy,d;
        void main(){v=uv;c=aCol;hy=position.y*aH;vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float t,pulse;varying vec2 v;varying vec3 c;varying float hy,d;
        void main(){vec2 w=vec2(v.x*5.,hy*1.2);float win=step(.6,fract(w.x))*step(.55,fract(w.y))*step(.7,fract(sin(dot(floor(w),vec2(12.9,78.2)))*437.5));
        float top=smoothstep(.97,1.,v.y);vec3 base=vec3(.03,.02,.07);
        vec3 col=base+c*win*(.9+pulse*.4)+c*top*.6;float haze=1.-exp(-d*.012);
        gl_FragColor=vec4(mix(col,vec3(.22,.08,.18),haze*.7),1.);}`,
    });
    for (let i = 0; i < N; i++) {
      const row = i % 4, x = rnd(-90, 90), z = -20 - row * 22 - rnd(0, 12), h = rnd(4, 18) + (Math.abs(x) < 25 ? rnd(0, 26) : 0) * (row ? 1 : .3), w = rnd(3, 7);
      T.position.set(x, -6, z); T.scale.set(w, h, w); T.updateMatrix();
      const c = Math.random() < .5 ? CYAN : PINK; col.set([c.r, c.g, c.b], i * 3); hh[i] = h;
      mats.push(T.matrix.clone());
    }
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aH', new THREE.InstancedBufferAttribute(hh, 1));
    const m = new THREE.InstancedMesh(geo, mat, N); mats.forEach((mx, i) => m.setMatrixAt(i, mx));
    // torre aguja central
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 70, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#1a0e2a'), fog: false }));
    spire.position.set(18, 28, -90); g.add(m, spire);
    // naves que cruzan el cielo
    const ships = Array.from({ length: 10 }, () => ({ x: rnd(-80, 80), y: rnd(4, 22), z: rnd(-70, -30), v: rnd(.01, .03) * (Math.random() < .5 ? -1 : 1) }));
    const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(3, .08, .08), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.4, 1.6), toneMapped: false, fog: false }), ships.length);
    g.add(sm);
    return {
      g, cam: [0, 2, 12], look: [0, 8, -60], smoke: 0,
      tick: (dt, t, sp, P) => {
        planet.rotation.y += dt * .00005;
        ships.forEach((s, i) => { s.x += s.v * dt * sp; if (s.x > 90) s.x = -90; if (s.x < -90) s.x = 90; T.position.set(s.x, s.y, s.z); T.scale.set(1, 1, 1); T.rotation.set(0, 0, 0); T.updateMatrix(); sm.setMatrixAt(i, T.matrix); });
        sm.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ---------- mundo: luces simétricas (caleidoscopio) ----------
  symmetry() {
    const g = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.ShaderMaterial({
      uniforms: this.U, fog: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float t,pulse,energy;uniform vec3 ac;varying vec2 v;
        void main(){vec2 p=abs(v*.06);float k=p.x+p.y;float x=fract(k*1.2-t*.35);
        float chev=smoothstep(.06,0.,abs(x-.5))*.9;float fine=smoothstep(.02,0.,abs(fract(k*6.-t*1.4)-.5))*.25;
        float diag=smoothstep(.015,0.,abs(p.x-p.y))*.6;
        float shade=exp(-k*.35)*.55;
        vec3 c=mix(vec3(.85,.88,1.),ac,.35)*(chev+fine+diag)*(.25+shade*.6+pulse*.35);
        gl_FragColor=vec4(c,1.);}`,
    }));
    plane.position.z = -25; g.add(plane);
    return { g, cam: [0, 0, 8], look: [0, 0, -25], smoke: 0, tick: (dt, t, sp, P) => { plane.rotation.z += dt * .00003 * sp; } };
  }

  // ---------- interfaz ----------
  setAct(i) {
    const n = i % this.worlds.length; if (n === this.act) return;
    this.act = n; this.target = new THREE.Color(ACTS[n % ACTS.length].ac);
    this.warp = 1; if (!reduce) this.flash = .6;
    clearTimeout(this.swapT); this.swapT = setTimeout(() => this.worlds.forEach((w, k) => w.g.visible = k === n), 350);
  }
  beat(b) { this.pulse = 1; if (b.drop && !reduce) { this.flash = Math.max(this.flash, .35); this.shake = .08; } }
  shock() {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, .03, 6, 96), new THREE.MeshBasicMaterial({ color: this.ac.clone().multiplyScalar(3), ...ADD, fog: false, toneMapped: false }));
    m.position.set(0, 0, -6); this.cam.add(m); this.shocks.push({ m, t: 0 }); this.warp = Math.max(this.warp, .35);
  }
  draw(dt, tms) {
    const t = tms / 1000, P = this.pulse, E = this.energy / 100, D = this.drop, U = this.U;
    this.ac.lerp(this.target, Math.min(1, dt / 900));
    U.t.value = t; U.pulse.value = P; U.energy.value = E;
    const speed = (1 + E * 1.2 + (D ? 2.2 : 0) + this.warp * 8) * (reduce ? .4 : 1);
    const w = this.worlds.find(w => w.g.visible) || this.worlds[0];
    w.tick(dt, t, speed, P);
    // cámara hacia la posición del mundo, con balanceo suave
    const c = this.cam, [cx, cy, cz] = w.cam, [lx, ly, lz] = w.look, k = Math.min(1, dt / 600);
    c.position.x += (cx + Math.sin(t * .17) * .8 - c.position.x) * k + (Math.random() - .5) * this.shake;
    c.position.y += (cy + Math.sin(t * .23) * .4 - c.position.y) * k + (Math.random() - .5) * this.shake;
    c.position.z += (cz - c.position.z) * k;
    this._look = this._look || new THREE.Vector3(lx, ly, lz); this._look.lerp(new THREE.Vector3(lx, ly, lz), k); c.lookAt(this._look);
    c.rotation.z += Math.sin(t * .11) * .04;
    // rayos de luz
    const T = this.tmp || (this.tmp = new THREE.Object3D()), nOn = Math.round(this.sd.length * (.25 + E * .5 + (D ? .25 : 0) + this.warp * .5));
    this.sd.forEach((d, i) => {
      d.z += d.v * speed * dt * .03; if (d.z > 2) this.newStreak(d);
      const on = i < nOn; T.position.set(d.x, d.y, d.z); T.rotation.set(0, 0, 0); T.scale.set(1, 1, on ? d.len * (1 + this.warp * 3) : .0001); T.updateMatrix(); this.streak.setMatrixAt(i, T.matrix);
    });
    this.streak.instanceMatrix.needsUpdate = true;
    // ondas
    for (const s of this.shocks) { s.t += dt / 900; s.m.scale.setScalar(1 + s.t * 9); s.m.material.opacity = 1 - s.t; }
    this.shocks = this.shocks.filter(s => { if (s.t >= 1) { this.cam.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); return false; } return true; });
    // resplandor
    this.bloom.strength = .7 + E * .3 + P * .25 + this.flash * 1.2;
    this.smokeM.material.uniforms.amt.value = w.smoke ?? (this.act === 2 || this.act === 4 ? .22 : .1);
    this.flash = Math.max(0, this.flash - dt / 450); this.warp = Math.max(0, this.warp - dt / 900);
    this.shake = Math.max(0, this.shake - dt / 3000); this.pulse = Math.max(0, P - dt / 260);
    this.comp.render();
  }
}
