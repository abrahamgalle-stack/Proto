// Diez mundos más, para tener uno por cada imagen de referencia de Abraham (25 en total).
// Cada uno recrea el ambiente de una imagen con geometría y shaders propios; no se usa la imagen.
// Mismo formato que los mundos de stage3d.js: { g, cam, look, smoke, tick(dt, t, velocidad, pulso) }.
import * as THREE from 'three';

const mobile = matchMedia('(pointer: coarse)').matches;
const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}`;
const PLANE_V = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

// plano de fondo con shader propio, lejos de la cámara
function backdrop(S, w, h, z, frag, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: S.U, fog: false, vertexShader: PLANE_V, fragmentShader: frag }));
  m.position.set(0, y, z); return m;
}
// material de edificios con ventanas (para las ciudades)
function buildingMat(S, tint, haze) {
  return new THREE.ShaderMaterial({
    uniforms: S.U, fog: false,
    vertexShader: `attribute vec3 aCol;attribute float aH;varying vec2 v;varying vec3 c;varying float hy,d;
      void main(){v=uv;c=aCol;hy=position.y*aH;vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float t,pulse;varying vec2 v;varying vec3 c;varying float hy,d;
      void main(){vec2 w=vec2(v.x*6.,hy*1.1);float win=step(.6,fract(w.x))*step(.55,fract(w.y))*step(.62,fract(sin(dot(floor(w),vec2(12.9,78.2)))*437.5));
      float top=smoothstep(.985,1.,v.y);vec3 col=vec3(.012,.016,.035)+c*win*(.75+pulse*.35)+c*top*.8;
      gl_FragColor=vec4(mix(col,${tint},(1.-exp(-d*${haze}))*.75),1.);}`,
  });
}
function city(S, N, place) {
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
  const col = new Float32Array(N * 3), hh = new Float32Array(N), T = new THREE.Object3D(), mats = [];
  for (let i = 0; i < N; i++) { const b = place(i); T.position.set(b.x, b.y ?? 0, b.z); T.scale.set(b.w, b.h, b.d ?? b.w); T.updateMatrix(); mats.push(T.matrix.clone()); col.set([b.c.r, b.c.g, b.c.b], i * 3); hh[i] = b.h; }
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aH', new THREE.InstancedBufferAttribute(hh, 1));
  return { geo, mats };
}

export function extraWorlds(S) {
  return [ronroneo(S), felino(S), relieve(S), humo(S), hiperespacio(S), prisma(S), laboratorio(S), abismo(S), mirador(S), ciudadela(S)];
}

// ---------- Ronroneo: nube lila y suave con corazones flotando y unos ojos que parpadean (imagen del gatito) ----------
function ronroneo(S) {
  const g = new THREE.Group();
  g.add(backdrop(S, 150, 90, -40, `uniform float t,pulse;varying vec2 v;${NOISE}
    void main(){vec2 p=v*vec2(3.,2.);float f=fbm(p+vec2(t*.02,t*.01));float f2=fbm(p*1.7-vec2(t*.03,0.)+f);
    vec3 c=mix(vec3(.16,.10,.28),vec3(.55,.42,.75),smoothstep(.3,.9,f2));c=mix(c,vec3(.85,.62,.9),smoothstep(.65,1.,f)*.6);
    float glow=exp(-length((v-vec2(.5,.62))*vec2(1.6,1.))*3.)*.5;c+=vec3(.7,.55,1.)*glow*(1.+pulse*.25);
    gl_FragColor=vec4(c*.26,1.);}`));
  // destellos redondos desenfocados (bokeh)
  const NB = mobile ? 40 : 70, bokeh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ ...ADD, opacity: .08, toneMapped: false, fog: false }), NB), c = new THREE.Color();
  const B = Array.from({ length: NB }, (_, i) => { bokeh.setColorAt(i, c.set(['#ffd6f5', '#c9a8ff', '#ffffff'][i % 3])); return { x: rnd(-40, 40), y: rnd(-22, 26), z: rnd(-35, -15), s: rnd(.4, 2.2), v: rnd(.2, 1), p: rnd(0, 6) }; });
  // corazones que suben
  const hs = new THREE.Shape(); hs.moveTo(0, -.6); hs.bezierCurveTo(-1.1, .1, -.6, .95, 0, .45); hs.bezierCurveTo(.6, .95, 1.1, .1, 0, -.6);
  const NH = mobile ? 26 : 40, hearts = new THREE.InstancedMesh(new THREE.ShapeGeometry(hs, 10), new THREE.MeshBasicMaterial({ ...ADD, opacity: .4, toneMapped: false, side: THREE.DoubleSide, fog: false }), NH);
  const H = Array.from({ length: NH }, (_, i) => { hearts.setColorAt(i, c.set(i % 2 ? '#ff7ad9' : '#b98bff').multiplyScalar(1.3)); return { x: rnd(-22, 22), y: rnd(-20, 20), z: rnd(-26, -8), s: rnd(.5, 1.4), v: rnd(.6, 1.4), p: rnd(0, 6) }; });
  // ojos grandes que parpadean entre la nube
  const eyes = new THREE.Group(), eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9c2ff').multiplyScalar(1.1), toneMapped: false, fog: false });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), eyeMat); e.position.set(sx * 3.2, 0, 0); const pu = new THREE.Mesh(new THREE.CircleGeometry(.75, 24), new THREE.MeshBasicMaterial({ color: 0x120a24, fog: false })); pu.position.set(sx * 3.2 + .15, -.1, .01); eyes.add(e, pu); }
  eyes.position.set(0, 13, -30); eyes.scale.setScalar(1.4); g.add(bokeh, hearts, eyes);
  const T = new THREE.Object3D(); let blink = 0;
  return {
    g, cam: [0, 0, 8], look: [0, 1, -30], smoke: .05,
    tick: (dt, t, sp, P) => {
      B.forEach((b, i) => { T.position.set(b.x + Math.sin(t * .1 + b.p) * 2, b.y + Math.sin(t * .2 + b.p), b.z); T.rotation.set(0, 0, 0); T.scale.setScalar(b.s * (1 + P * .15)); T.updateMatrix(); bokeh.setMatrixAt(i, T.matrix); });
      H.forEach((o, i) => { o.y += dt * .003 * o.v * (.6 + sp * .4); if (o.y > 22) { o.y = -22; o.x = rnd(-22, 22); } T.position.set(o.x + Math.sin(t * .8 + o.p) * .8, o.y, o.z); T.rotation.set(0, Math.sin(t + o.p) * .6, Math.sin(t * .7 + o.p) * .25); T.scale.setScalar(o.s * (1 + P * .3)); T.updateMatrix(); hearts.setMatrixAt(i, T.matrix); });
      bokeh.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
      blink = Math.max(0, blink - dt / 160); if (Math.random() < dt / 3500) blink = 1;
      eyes.scale.set(1.4, 1.4 * Math.max(.06, 1 - Math.sin(blink * Math.PI)), 1); eyes.position.x = Math.sin(t * .15) * 2;
    },
  };
}

// ---------- Felino: rayas de neón que fluyen sobre agua morada, estrellas, luna y ojos verdes (imagen del tigre) ----------
function felino(S) {
  const g = new THREE.Group();
  g.add(backdrop(S, 170, 100, -50, `uniform float t,pulse,energy;varying vec2 v;${NOISE}
    void main(){vec2 p=v*vec2(4.,2.4);float w=fbm(p*.8+vec2(t*.04,0.));
    float stripe=abs(fract((p.x+w*2.2+sin(p.y*2.+t*.3)*.25)*2.2)-.5);float s=smoothstep(.08,.0,stripe-.14);
    vec3 night=mix(vec3(.05,.03,.14),vec3(.22,.08,.32),v.y);
    vec3 neon=mix(vec3(1.,.25,.85),vec3(.2,.85,1.),.5+.5*sin(p.x*1.3+t*.4));
    float mask=smoothstep(.15,.5,v.y)*smoothstep(.95,.6,v.y);
    float star=step(.995,h(floor(v*vec2(380.,220.))))*smoothstep(.45,.9,v.y)*(.6+.4*sin(t*3.+v.x*90.));
    float moon=smoothstep(.055,.05,length((v-vec2(.8,.84))*vec2(1.7,1.)))-smoothstep(.05,.045,length((v-vec2(.815,.85))*vec2(1.7,1.)));
    vec3 c=night+neon*s*mask*(.5+pulse*.4+energy*.2)+vec3(star)+vec3(.9,.85,1.)*max(0.,moon)*.9;
    gl_FragColor=vec4(c*.4,1.);}`, 10));
  // agua con reflejos
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShaderMaterial({
    uniforms: S.U, fog: false,
    vertexShader: 'varying vec3 p;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;vec4 mv=viewMatrix*vec4(p,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float t,pulse;varying vec3 p;varying float d;${NOISE}
      void main(){float r=n(p.xz*.25+vec2(0.,t*.4))*n(p.xz*.6-vec2(t*.3,0.));float l=smoothstep(.25,.6,r);
      vec3 c=mix(vec3(.08,.03,.16),mix(vec3(1.,.3,.9),vec3(.3,.8,1.),.5+.5*sin(p.x*.08+t*.3)),l*.5);
      gl_FragColor=vec4(c*exp(-d*.018)*(.35+pulse*.15),1.);}`,
  }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -6, -60);
  // ojos verdes brillantes
  const eyes = new THREE.Group(), em = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5dff8a').multiplyScalar(2.2), toneMapped: false, fog: false });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.7, 20, 12), em); e.scale.set(1.5, .7, .4); e.position.x = sx * 3; e.rotation.z = sx * .35; eyes.add(e); }
  eyes.position.set(0, 16, -40);
  // destellos de agua que suben
  const NP = mobile ? 200 : 400, pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) pp.set([rnd(-40, 40), rnd(-6, 14), rnd(-50, -10)], i * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const sparks = new THREE.Points(pg, new THREE.PointsMaterial({ color: new THREE.Color('#ffb8f4'), size: .18, ...ADD, opacity: .8, fog: false }));
  g.add(water, eyes, sparks); let blink = 0;
  return {
    g, cam: [0, 0, 10], look: [0, 3, -40], smoke: .06,
    tick: (dt, t, sp, P) => {
      const a = pg.attributes.position.array; for (let i = 1; i < a.length; i += 3) { a[i] += dt * .002 * sp; if (a[i] > 14) a[i] = -6; } pg.attributes.position.needsUpdate = true;
      blink = Math.max(0, blink - dt / 200); if (Math.random() < dt / 4000) blink = 1;
      eyes.scale.set(1 + P * .08, Math.max(.05, 1 - Math.sin(blink * Math.PI)), 1); eyes.position.x = Math.sin(t * .12) * 3;
    },
  };
}

// ---------- Relieve: paneles grises en diagonal que suben y bajan como un relieve vivo (estructura abstracta gris) ----------
function relieve(S) {
  const g = new THREE.Group(), CX = mobile ? 22 : 30, CY = mobile ? 16 : 20, N = CX * CY;
  const geo = new THREE.BoxGeometry(1.7, .7, .8);
  const mat = new THREE.ShaderMaterial({
    uniforms: S.U, fog: false,
    vertexShader: `varying vec2 v;varying vec3 nn;varying float d;void main(){v=uv;nn=normalize(mat3(modelMatrix*instanceMatrix)*normal);vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float pulse;uniform vec3 ac;varying vec2 v;varying vec3 nn;varying float d;
      void main(){float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y));float edge=smoothstep(.06,0.,e);
      float light=.05+.13*max(0.,dot(nn,normalize(vec3(-.4,.7,.6))));vec3 col=vec3(light)+vec3(.8)*edge*(.22+pulse*.5);
      gl_FragColor=vec4(col*exp(-d*.025),1.);}`,
  });
  const m = new THREE.InstancedMesh(geo, mat, N), T = new THREE.Object3D(), ph = Array.from({ length: N }, () => Math.random());
  g.add(m); g.rotation.set(-.35, 0, Math.PI / 4);
  return {
    g, cam: [0, 0, 9], look: [0, 0, -16], smoke: 0,
    tick: (dt, t, sp, P) => {
      for (let i = 0; i < N; i++) {
        const x = (i % CX - CX / 2) * 1.8, y = (Math.floor(i / CX) - CY / 2) * 1.6 + (i % CX % 2) * .8;
        const w = Math.sin(x * .3 + y * .2 - t * .8 * (.6 + sp * .2)) * .9 + (ph[i] > .9 ? P * 1.2 : 0);
        T.position.set(x, y, -16 + w); T.rotation.set(0, 0, ph[i] > .5 ? 0 : Math.PI / 2); T.scale.set(1, 1, 1 + Math.max(0, w)); T.updateMatrix(); m.setMatrixAt(i, T.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Humo: nube de humo rojo, rosa y azul que se deshace en polvo de colores ----------
function humo(S) {
  const g = new THREE.Group();
  g.add(backdrop(S, 150, 90, -30, `uniform float t,pulse,energy;varying vec2 v;${NOISE}
    void main(){vec2 p=v*vec2(3.2,2.);vec2 q=vec2(fbm(p+vec2(t*.05,0.)),fbm(p+vec2(5.2,1.3)-t*.04));
    vec2 r=vec2(fbm(p+q*2.5+vec2(1.7,9.2)+t*.03),fbm(p+q*2.5+vec2(8.3,2.8)));float f=fbm(p+r*2.);
    float band=smoothstep(.2,.5,v.y)*smoothstep(.85,.5,v.y);
    vec3 c=mix(vec3(.1,.25,1.),vec3(1.,.15,.45),smoothstep(.35,.7,r.x));c=mix(c,vec3(1.,.55,.25),smoothstep(.62,.85,f)*.7);c=mix(c,vec3(.1,.8,.85),smoothstep(.6,.9,q.y)*.5);
    float dens=pow(smoothstep(.35,.95,f),1.6)*band*(1.-smoothstep(.55,.95,v.x)*.6);
    gl_FragColor=vec4(c*dens*(.75+pulse*.25+energy*.15),1.);}`));
  // polvo que se desprende hacia la izquierda
  const NP = mobile ? 500 : 1000, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), c = new THREE.Color(), V = [];
  for (let i = 0; i < NP; i++) { pp.set([rnd(-30, 20), rnd(-8, 8), rnd(-28, -10)], i * 3); c.set(['#ff3d6d', '#3d6bff', '#ff9a3d', '#ff5fd2'][i % 4]); pc.set([c.r, c.g, c.b], i * 3); V.push(rnd(.4, 1.4)); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, vertexColors: true, ...ADD, opacity: .85, fog: false })));
  return {
    g, cam: [0, 0, 8], look: [0, 0, -30], smoke: 0,
    tick: (dt, t, sp, P) => {
      const a = pg.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) { const k = V[i / 3]; a[i] -= dt * .004 * k * sp; a[i + 1] += Math.sin(t + i) * dt * .0006; if (a[i] < -40) { a[i] = rnd(5, 20); a[i + 1] = rnd(-6, 6); } }
      pg.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- Hiperespacio: estelas de neón a toda velocidad alrededor de un cristal rosa ----------
function hiperespacio(S) {
  const g = new THREE.Group(), N = mobile ? 160 : 300;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(.08, .08, 1), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), N), c = new THREE.Color();
  const L = Array.from({ length: N }, (_, i) => { m.setColorAt(i, c.set(['#22e4ff', '#ff3dc8', '#9b4dff', '#ffffff', '#ff5a3d'][i % 5]).multiplyScalar(1.8)); const a = rnd(0, Math.PI * 2), r = rnd(1.6, 16); return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: rnd(-120, 0), len: rnd(1.5, 8), v: rnd(.6, 1.5) }; });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), new THREE.ShaderMaterial({
    uniforms: S.U, fog: false,
    vertexShader: 'varying vec3 nn;void main(){nn=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float pulse;varying vec3 nn;void main(){float f=pow(1.-abs(nn.z),2.);vec3 c=mix(vec3(1.,.2,.75),vec3(1.,.75,.95),f);gl_FragColor=vec4(c*(.6+f*1.4+pulse*.8),1.);}`,
  }));
  crystal.scale.set(.8, 1.6, .8); crystal.position.set(0, 0, -14);
  g.add(m, crystal); const T = new THREE.Object3D();
  return {
    g, cam: [0, 0, 6], look: [0, 0, -30], smoke: .05,
    tick: (dt, t, sp, P) => {
      L.forEach((l, i) => { l.z += l.v * dt * .03 * sp; if (l.z > 8) { l.z = rnd(-130, -100); } T.position.set(l.x, l.y, l.z); T.rotation.set(0, 0, 0); T.scale.set(1, 1, l.len * (1 + (sp - 1) * .3)); T.updateMatrix(); m.setMatrixAt(i, T.matrix); });
      m.instanceMatrix.needsUpdate = true;
      crystal.rotation.y = t * .6; crystal.rotation.z = Math.sin(t * .4) * .3; const s = 1 + P * .12; crystal.scale.set(.8 * s, 1.6 * s, .8 * s);
    },
  };
}

// ---------- Prisma: triángulos de líneas cian, morado y rosa, uno dentro de otro, acercándose ----------
function prisma(S) {
  const g = new THREE.Group(), N = 34, tri = [];
  for (let k = 0; k <= 3; k++) { const a = Math.PI / 2 + k * Math.PI * 2 / 3; tri.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(tri), items = [];
  const cols = ['#22e4ff', '#9b4dff', '#ff3dc8', '#4d6bff'];
  for (let i = 0; i < N; i++) {
    const grp = new THREE.Group();
    for (let j = 0; j < 3; j++) { const l = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(cols[(i + j) % 4]).multiplyScalar(.9), toneMapped: false })); l.scale.setScalar(7 - j * 1.4); grp.add(l); }
    // barras gruesas del marco exterior
    const bar = new THREE.Mesh(new THREE.TorusGeometry(8, .12, 3, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i % 4]).multiplyScalar(.55), toneMapped: false }));
    bar.rotation.z = Math.PI / 2; if (i % 2 === 0) grp.add(bar);
    grp.position.z = -i * 3; g.add(grp); items.push(grp);
  }
  return {
    g, cam: [0, -1, 6], look: [0, 0, -30], smoke: .08,
    tick: (dt, t, sp, P) => {
      items.forEach((it, i) => { it.position.z += sp * dt * .011; if (it.position.z > 8) it.position.z -= N * 3; it.rotation.z = Math.sin(t * .2 + it.position.z * .02) * .15; it.scale.setScalar(1 + P * .04); });
    },
  };
}

// ---------- Laboratorio: pasillo con marcos de neón cian a un lado y rosa al otro, suelo brillante y aro al fondo ----------
function laboratorio(S) {
  const g = new THREE.Group(), N = 16, step = 6, frames = [];
  const pts = [[-5, -3.2], [-6, -2.2], [-6, 2.2], [-5, 3.2], [5, 3.2], [6, 2.2], [6, -2.2], [5, -3.2]];
  const left = new THREE.LineBasicMaterial({ color: new THREE.Color('#22e4ff').multiplyScalar(2), toneMapped: false }), right = new THREE.LineBasicMaterial({ color: new THREE.Color('#ff3dc8').multiplyScalar(2), toneMapped: false });
  const lg = new THREE.BufferGeometry().setFromPoints(pts.slice(0, 4).map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const rg = new THREE.BufferGeometry().setFromPoints(pts.slice(4).map(([x, y]) => new THREE.Vector3(x, y, 0)));
  for (let i = 0; i < N; i++) { const f = new THREE.Group(); f.add(new THREE.Line(lg, left), new THREE.Line(rg, right)); f.position.z = -i * step; g.add(f); frames.push(f); }
  // paredes y suelo con paneles
  const wallMat = new THREE.ShaderMaterial({
    uniforms: S.U, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p;varying float d;void main(){p=(modelMatrix*vec4(position,1.)).xyz;vec4 mv=viewMatrix*vec4(p,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float t,pulse;varying vec3 p;varying float d;void main(){float seam=step(.97,fract(p.z*.25+t*.6))+step(.97,fract(p.y*.5+.5))*.5;
      vec3 side=mix(vec3(1.,.24,.78),vec3(.13,.9,1.),step(p.x,0.));float refl=p.y<-3.? pow(.5+.5*sin(p.x*1.6),6.)*.4:0.;
      vec3 c=vec3(.03,.04,.07)+side*(seam*.12+refl+.03)*(1.+pulse*.5);gl_FragColor=vec4(c*exp(-d*.02),1.);}`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 120), wallMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -3.2, -55);
  const roof = floor.clone(); roof.position.y = 3.2;
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(120, 4.4), wallMat); wl.rotation.y = Math.PI / 2; wl.position.set(-6, 0, -55);
  const wr = wl.clone(); wr.position.x = 6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, .08, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fdcff').multiplyScalar(2.4), toneMapped: false }));
  ring.position.set(0, 0, -70); g.add(floor, roof, wl, wr, ring);
  return {
    g, cam: [0, 0, 4], look: [0, 0, -40], smoke: .04,
    tick: (dt, t, sp, P) => {
      frames.forEach(f => { f.position.z += sp * dt * .009; if (f.position.z > 6) f.position.z -= N * step; });
      ring.scale.setScalar(1 + P * .25); ring.rotation.z = t * .3;
    },
  };
}

// ---------- Abismo: cubos verdes y turquesa que pasan volando en diagonal, algunos encendidos ----------
function abismo(S) {
  const g = new THREE.Group(), N = mobile ? 260 : 420;
  const geo = new THREE.BoxGeometry(1, 1, 1), col = new Float32Array(N * 3), B = [];
  for (let i = 0; i < N; i++) { const lit = Math.random() < .1, c = new THREE.Color(lit ? '#3dfff0' : Math.random() < .5 ? '#0d4a3a' : '#0a3346'); col.set([c.r, c.g, c.b], i * 3); B.push({ x: rnd(-30, 30), y: rnd(-20, 20), z: rnd(-90, 5), s: rnd(.5, 3.2), r: new THREE.Euler(rnd(0, 3), rnd(0, 3), 0), lit }); }
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: S.U, fog: false,
    vertexShader: `attribute vec3 aCol;varying vec2 v;varying vec3 c,nn;varying float d;void main(){v=uv;c=aCol;nn=normalize(mat3(instanceMatrix)*normal);vec4 mv=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float pulse;varying vec2 v;varying vec3 c,nn;varying float d;void main(){float e=min(min(v.x,1.-v.x),min(v.y,1.-v.y));float edge=smoothstep(.08,0.,e);
      float bright=step(.9,c.g);vec3 col=c*(.35+.4*abs(nn.y)+edge*1.2)+c*bright*(.9+pulse*1.2);gl_FragColor=vec4(col*exp(-d*.022),1.);}`,
  });
  const m = new THREE.InstancedMesh(geo, mat, N), T = new THREE.Object3D(); g.add(m);
  return {
    g, cam: [0, 0, 8], look: [0, -2, -30], smoke: .06,
    tick: (dt, t, sp, P) => {
      B.forEach((b, i) => { b.z += sp * dt * .01; b.x += sp * dt * .003; if (b.z > 10 || b.x > 32) { b.z = rnd(-95, -70); b.x = rnd(-40, 20); } T.position.set(b.x, b.y, b.z); T.rotation.set(b.r.x + t * .05, b.r.y + t * .04, 0); T.scale.setScalar(b.s * (b.lit ? 1 + P * .2 : 1)); T.updateMatrix(); m.setMatrixAt(i, T.matrix); });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Mirador: ciudad de noche vista desde un balcón, con un haz de luz que sube al cielo ----------
function mirador(S) {
  const g = new THREE.Group();
  g.add(backdrop(S, 320, 170, -150, `uniform float t,pulse;varying vec2 v;void main(){vec3 c=mix(vec3(.08,.14,.28),vec3(.01,.02,.06),smoothstep(.2,.9,v.y));
    float beam=exp(-abs(v.x-.5)*60.)*smoothstep(.1,.9,v.y)*(1.+pulse*.5);c+=vec3(.35,.6,1.)*beam*.5;gl_FragColor=vec4(c*.4,1.);}`, 40));
  const pal = [new THREE.Color('#3d8bff'), new THREE.Color('#22e4ff'), new THREE.Color('#ff3d5a')], N = mobile ? 220 : 340;
  const { geo, mats } = city(S, N, i => { const row = i % 5, x = rnd(-110, 110), center = Math.abs(x) < 30; return { x, z: -30 - row * 24 - rnd(0, 14), w: rnd(3, 8), h: rnd(6, 26) + (center ? rnd(10, 45) : 0), c: pal[Math.random() < .2 ? 2 : Math.random() * 2 | 0] }; });
  const m = new THREE.InstancedMesh(geo, buildingMat(S, 'vec3(.06,.12,.24)', '.01'), N); mats.forEach((x, i) => m.setMatrixAt(i, x));
  // haz central y torre
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.6, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6fb0ff'), ...ADD, opacity: .12, toneMapped: false, fog: false }));
  beam.position.set(0, 70, -110);
  // luces rojas de aviso en los techos
  const NR = 26, reds = new THREE.InstancedMesh(new THREE.SphereGeometry(.4, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .3, .4), toneMapped: false, fog: false }), NR), T = new THREE.Object3D();
  for (let i = 0; i < NR; i++) { T.position.set(rnd(-90, 90), rnd(20, 60), rnd(-120, -40)); T.updateMatrix(); reds.setMatrixAt(i, T.matrix); }
  // baranda del balcón en primer plano
  const rail = new THREE.Mesh(new THREE.BoxGeometry(40, .25, .25), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fd0ff').multiplyScalar(.3), toneMapped: false }));
  rail.position.set(0, -2.6, -4);
  g.add(m, beam, reds, rail);
  return {
    g, cam: [0, 1, 6], look: [0, 10, -80], smoke: 0,
    tick: (dt, t, sp, P) => { beam.material.opacity = .1 + P * .15 + Math.sin(t * 2) * .03; reds.material.color.setRGB(3 * (.4 + .6 * (Math.sin(t * 2.4) > 0)), .3, .4); g.position.x = Math.sin(t * .05 * sp) * 3; },
  };
}

// ---------- Ciudadela: torres gigantes oscuras entre bruma violeta y columnas de luz ----------
function ciudadela(S) {
  const g = new THREE.Group();
  g.add(backdrop(S, 300, 180, -140, `uniform float t,pulse;varying vec2 v;${NOISE}void main(){vec3 c=mix(vec3(.75,.7,.95),vec3(.18,.12,.36),smoothstep(.15,.85,v.y));
    float f=fbm(v*vec2(4.,2.)+vec2(t*.02,0.));c=mix(c,vec3(.95,.9,1.),f*.25*(1.-v.y));float shafts=pow(.5+.5*sin(v.x*40.+sin(v.x*7.)*3.),12.)*smoothstep(.1,.8,v.y)*.25;
    c+=vec3(.9,.85,1.)*shafts*(1.+pulse*.4);gl_FragColor=vec4(c*.2,1.);}`, 50));
  // torres con forma de aguja y contrafuertes
  const pal = [new THREE.Color('#b98bff'), new THREE.Color('#7fd8ff')], N = mobile ? 70 : 110;
  const { geo, mats } = city(S, N, i => { const x = rnd(-80, 80), z = rnd(-120, -40), tall = Math.abs(x) < 25 && Math.random() < .5; return { x, z, w: rnd(3, 9), d: rnd(3, 9), h: tall ? rnd(60, 110) : rnd(15, 50), y: -10, c: pal[i % 2] }; });
  const m = new THREE.InstancedMesh(geo, buildingMat(S, 'vec3(.2,.16,.32)', '.008'), N); mats.forEach((x, i) => m.setMatrixAt(i, x));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(7, 150, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#140c24') }));
  spire.position.set(-6, 60, -100);
  // columnas de luz verticales
  const NL = 7, light = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 200), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e6dcff'), ...ADD, opacity: .12, toneMapped: false, fog: false, side: THREE.DoubleSide }), NL), T = new THREE.Object3D();
  const Ls = Array.from({ length: NL }, () => ({ x: rnd(-50, 50), z: rnd(-120, -70) }));
  // motas que flotan
  const NP = mobile ? 300 : 600, pp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) pp.set([rnd(-40, 40), rnd(-8, 30), rnd(-60, -5)], i * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  g.add(m, spire, light, new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd8ccff, size: .12, ...ADD, opacity: .6, fog: false })));
  return {
    g, cam: [0, -2, 10], look: [0, 22, -80], smoke: 0,
    tick: (dt, t, sp, P) => {
      Ls.forEach((l, i) => { T.position.set(l.x, 60, l.z); T.rotation.set(0, 0, 0); T.scale.set(1 + P * .6, 1, 1); T.updateMatrix(); light.setMatrixAt(i, T.matrix); }); light.instanceMatrix.needsUpdate = true;
      const a = pg.attributes.position.array; for (let i = 1; i < a.length; i += 3) { a[i] += dt * .0012 * sp; if (a[i] > 30) a[i] = -8; } pg.attributes.position.needsUpdate = true;
      g.rotation.y = Math.sin(t * .03) * .08;
    },
  };
}
