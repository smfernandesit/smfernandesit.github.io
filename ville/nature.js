// Le relief, la mer, le ciel et la végétation du quartier
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Outils ----------
let seed = 7;
export const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const rr = (a, b) => a + rnd() * (b - a);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;

export const uTime = { value: 0 };
export const uVoir = { value: new THREE.Vector4() }; // voiture à l'écran (x, y, rayon en pixels) et sa distance : le feuillage s'efface devant elle
export const SUN = new THREE.Vector3(-.74, .4, .42).normalize();
export const SIZE = 260; // côté du terrain, en mètres
const SKY = { top: new THREE.Color('#2f78c8'), mid: new THREE.Color('#86c5e8'), low: new THREE.Color('#ffdcae') };
export const FOG = new THREE.Color('#e9d2bd');

// ---------- Relief : une presqu'île, plage au sud, calanques au nord ----------
export const STADE = { x: 0, z: -28, a: 24.5, b: 17.5, A: 36, B: 29 };
export const PHARE = { x: 82, z: 34 };
export function height(x, z) {
  const d = Math.hypot(x, z), ux = x / (d + .01), uz = z / (d + .01);
  const coast = 92 + (fbm(ux * 2.2 + 9, uz * 2.2 + 4) - .5) * 26 - smooth(.3, 1, uz) * 8;
  const beach = mix(9, 24, smooth(.1, .8, uz));
  let h = mix(-7, 2, smooth(coast + 14, coast - beach, d));
  h += (fbm(x * .035, z * .035) - .5) * 1.5 * smooth(coast - 8, coast - 34, d) * smooth(38, 52, Math.hypot(x * .85, z + 28));
  const north = smooth(.12, .6, -uz + Math.abs(ux) * .12) * smooth(60, 80, d) * smooth(coast + 13, coast - 6, d);
  const v = noise(x * .04 + 3, z * .04) * 2 - 1, ridge = 1 - Math.sqrt(v * v + .03);
  h += north * (5 + ridge * ridge * 25 + fbm(x * .11, z * .11) * 10 + noise(x * .3, z * .3) * 1.6);
  h += smooth(13, 5, Math.hypot(x - PHARE.x, z - PHARE.z)) * (5.5 - Math.max(0, h));
  return h;
}
export function normalAt(x, z, e = .6) {
  return new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}

// ---------- Routes : dessinées sur un canvas lu par le terrain ----------
export const ROUTE = [[0, 9], [22, 13], [44, 9], [58, 22], [54, 42], [32, 53], [6, 54], [-22, 53], [-48, 46], [-58, 28], [-46, 11], [-22, 13]];
export const routeCurve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
const MAP = 1024;
const px = v => (v / SIZE + .5) * MAP;
function paint(draw, blur) {
  const c = document.createElement('canvas'); c.width = c.height = MAP;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#fff';
  draw(g);
  const d = g.getImageData(0, 0, MAP, MAP).data, a = new Float32Array(MAP * MAP);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
  // Flou maison (deux passes) : ctx.filter manque sur Safari
  const b = new Float32Array(a.length), r = blur;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < MAP; y++) { let s = 0; for (let x = -r; x < MAP; x++) { if (x + r < MAP) s += a[y * MAP + x + r]; if (x - r - 1 >= 0) s -= a[y * MAP + x - r - 1]; if (x >= 0) b[y * MAP + x] = s / (2 * r + 1); } }
    for (let x = 0; x < MAP; x++) { let s = 0; for (let y = -r; y < MAP; y++) { if (y + r < MAP) s += b[(y + r) * MAP + x]; if (y - r - 1 >= 0) s -= b[(y - r - 1) * MAP + x]; if (y >= 0) a[y * MAP + x] = s / (2 * r + 1); } }
  }
  return a;
}
const M = SIZE / MAP; // mètres par pixel
const trace = (g, pts) => { g.beginPath(); pts.forEach(p => g.lineTo(px(p.x), px(p.z))); };
const loop = routeCurve.getSpacedPoints(400);
const road = paint(g => {
  g.lineWidth = 7 / M; trace(g, loop); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(px(0), px(9)); g.lineTo(px(0), px(-9)); g.stroke();
}, 3);
const sand = paint(g => {
  g.lineWidth = 3.4 / M;
  for (const p of [[[7, 54], [9, 64], [6, 76]], [[-57, 28], [-66, 27], [-70, 24]], [[58, 26], [68, 31], [78, 34]], [[50, 13], [58, 4], [66, -6]], [[-2, 13], [-3, 26], [2, 40], [6, 52]]]) { g.beginPath(); p.forEach(([x, z]) => g.lineTo(px(x), px(z))); g.stroke(); }
  g.beginPath(); g.ellipse(px(-70), px(20), 11 / M, 10 / M, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(px(0), px(-28), 40 / M, 33 / M, 0, 0, 7); g.fill();
}, 5);
const lines = paint(g => { g.lineWidth = .28 / M; g.setLineDash([2 / M, 2.2 / M]); g.lineCap = 'butt'; trace(g, loop); g.stroke(); }, 0);
const at = (a, x, z) => { const i = clamp(Math.round(px(x)), 0, MAP - 1), j = clamp(Math.round(px(z)), 0, MAP - 1); return a[j * MAP + i]; };
export const isRoad = (x, z) => at(road, x, z) > .4;
export const isPath = (x, z) => at(sand, x, z) > .35;

export function makeTerrain(scene, low) {
  const data = new Uint8Array(MAP * MAP * 4);
  for (let i = 0; i < road.length; i++) { data[i * 4] = road[i] * 255; data[i * 4 + 1] = sand[i] * 255; data[i * 4 + 2] = lines[i] * 255; data[i * 4 + 3] = 255; }
  const splat = new THREE.DataTexture(data, MAP, MAP); splat.magFilter = THREE.LinearFilter; splat.minFilter = THREE.LinearMipmapLinearFilter; splat.generateMipmaps = true; splat.anisotropy = 8; splat.needsUpdate = true;

  // Carte de relief partagée par la mer (profondeur) et par l'herbe (hauteur, densité)
  const H = 512, field = new Uint16Array(H * H * 4), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) {
    const x = ((i + .5) / H - .5) * SIZE, z = ((j + .5) / H - .5) * SIZE, h = height(x, z);
    const steep = Math.abs(height(x + 1, z) - h) + Math.abs(height(x, z + 1) - h);
    const grass = smooth(1.35, 1.9, h + (noise(x * .2, z * .2) - .5) * .4) * smooth(.75, .4, steep) * (1 - smooth(.04, .3, at(road, x, z))) * (1 - smooth(.1, .5, at(sand, x, z)));
    const k = (j * H + i) * 4; field[k] = half(h); field[k + 1] = half(grass); field[k + 2] = half(fbm(x * .05 + 20, z * .05)); field[k + 3] = half(1);
  }
  const relief = new THREE.DataTexture(field, H, H, THREE.RGBAFormat, THREE.HalfFloatType); relief.magFilter = relief.minFilter = THREE.LinearFilter; relief.needsUpdate = true;

  const seg = low ? 180 : 260, geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .35 });
  mat.onBeforeCompile = s => {
    s.uniforms.uSplat = { value: splat }; s.uniforms.uRelief = { value: relief }; s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vN; uniform sampler2D uSplat; uniform sampler2D uRelief; uniform float uTime;
      ${GLSL_NOISE}`).replace('#include <color_fragment>', `
      vec2 uv0 = vW.xz / ${SIZE.toFixed(1)} + .5; vec4 sp = texture2D(uSplat, uv0); vec4 rf = texture2D(uRelief, uv0);
      float n1 = fbm(vW.xz * .35), n2 = vnoise(vW.xz * 2.7), n3 = vnoise(vW.xz * 9.);
      vec3 grass = mix(vec3(.17,.26,.045), vec3(.45,.40,.10), smoothstep(.36,.66, rf.b + (n1-.5)*.25)) * (.82 + n2*.3);
      vec3 beach = mix(vec3(.80,.62,.38), vec3(.92,.77,.54), n1) * (.93 + n3*.12);
      beach *= mix(.6, 1., smoothstep(.12, .6, vW.y + n1*.25 + sin(uTime*.7)*.05));
      vec3 dirt = mix(vec3(.60,.41,.23), vec3(.74,.55,.34), n1) * (.88 + n3*.2);
      float strata = sin(vW.y*2.1 + n1*5.) * .5 + .5;
      vec3 rock = mix(vec3(.62,.54,.44), vec3(.93,.87,.77), smoothstep(.1,.8, strata*.16 + fbm(vW.xz*.4+vW.y*.5)*.55 + fbm(vec2(vW.x+vW.z,vW.y*.5)*1.3)*.45));
      rock = mix(rock, vec3(.45,.40,.34), smoothstep(.62,.8, vnoise(vec2(vW.x+vW.z, vW.y*.35)*.9))*.55);
      float steep = 1. - normalize(vN).y;
      vec3 col = mix(beach, dirt, smoothstep(1.2, 1.7, vW.y + (n1-.5)*.6));
      col = mix(col, grass, smoothstep(.15,.65, rf.g + (n2-.5)*.3));
      float bush = smoothstep(.52,.62, fbm(vW.xz*.22+7.)) * smoothstep(.62,.35,steep) * smoothstep(3.,5.,vW.y);
      col = mix(col, rock, smoothstep(.13,.3, steep + (n1-.5)*.12));
      col = mix(col, vec3(.16,.22,.07)*(.7+n2*.6), bush);
      col = mix(col, dirt, smoothstep(.3,.6, sp.g + (n2-.5)*.3) * (1.-smoothstep(.2,.35,steep)));
      float edge = sp.r + (n2-.5)*.1;
      col = mix(col, dirt*.92, smoothstep(.12,.34, edge));
      vec3 tar = vec3(.235,.20,.17) * (.86 + n3*.2 + n1*.16);
      float rd = smoothstep(.42,.5, sp.r + (n3-.5)*.05);
      col = mix(col, tar, rd); col = mix(col, vec3(.95,.86,.70), rd * smoothstep(.35,.6,sp.b) * (.7+n2*.3));
      col = mix(col, vec3(.16,.27,.24), smoothstep(0.,-3.,vW.y)*.6);
      diffuseColor.rgb = col;`);
  };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = m.castShadow = true; scene.add(m);
  return relief;
}

const GLSL_NOISE = `
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return vnoise(p)*.55 + vnoise(p*2.1+3.)*.3 + vnoise(p*4.3+8.)*.15; }`;
const GLSL_SKY = `
  uniform vec3 uTop, uMid, uLow, uSun;
  vec3 sky(vec3 d){ float h = max(d.y, 0.); float s = max(dot(d,uSun),0.);
    vec3 warm = mix(uLow, vec3(1.,.68,.40), pow(max(dot(normalize(d.xz+1e-4), normalize(uSun.xz)),0.),3.)*.75);
    vec3 c = mix(warm, uMid, smoothstep(0.,.22,h)); c = mix(c, uTop, smoothstep(.12,.75,h));
    return c + vec3(1.,.62,.28)*pow(s,14.)*.32 + vec3(1.,.8,.5)*pow(s,160.)*.6; }`;
const skyU = { uTop: { value: SKY.top }, uMid: { value: SKY.mid }, uLow: { value: SKY.low }, uSun: { value: SUN }, uTime };

export function makeSky(scene, renderer) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyU },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix)*position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; ${GLSL_NOISE} ${GLSL_SKY}
      void main(){ vec3 d = normalize(vD); vec3 c = sky(d);
        c += vec3(9.,6.2,3.2) * smoothstep(.99925,.9996,dot(d,uSun));
        if(d.y>.015){ vec2 p = d.xz/(d.y+.16)*1.15 + vec2(uTime*.006,0.); float n = fbm(p*1.3+4.) + (vnoise(p*7.)-.5)*.13;
          float lit = fbm((p + normalize(uSun.xz)*.22)*1.3+4.);
          float a = smoothstep(.53,.72,n) * smoothstep(.015,.16,d.y);
          vec3 cl = mix(vec3(.80,.66,.70), vec3(1.35,1.12,.90), smoothstep(-.05,.16,n-lit+.05)); c = mix(c, cl, a*.88); }
        gl_FragColor = vec4(c,1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), mat); dome.frustumCulled = false; dome.renderOrder = -1;
  const tmp = new THREE.Scene(); tmp.add(dome.clone());
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(tmp, .03).texture; pm.dispose();
  scene.add(dome); scene.fog = new THREE.Fog(FOG, 90, 520);
}

export function makeSea(scene, relief) {
  const geo = new THREE.PlaneGeometry(1400, 1400); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...skyU, uRelief: { value: relief }, uFog: { value: FOG } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform sampler2D uRelief; uniform float uTime; uniform vec3 uFog; ${GLSL_NOISE} ${GLSL_SKY}
      float wave(vec2 p){ return vnoise(p*.32+vec2(uTime*.35,uTime*.2))*.6 + vnoise(p*.85-vec2(uTime*.5,uTime*.32))*.3 + vnoise(p*2.3+vec2(uTime*.7,-uTime*.6))*.13; }
      void main(){
        vec2 uv = vW.xz/${SIZE.toFixed(1)}+.5; float inside = step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float depth = mix(7., -texture2D(uRelief, uv).r, inside);
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        float e = .25 + dist*.004, w0 = wave(vW.xz); float k = 1.5/(1.+dist*.012);
        vec3 N = normalize(vec3((w0-wave(vW.xz+vec2(e,0.)))/e*k*.55, 1., (w0-wave(vW.xz+vec2(0.,e)))/e*k*.55));
        float fr = .03 + .97*pow(1.-max(dot(N,V),0.),5.); vec3 R = reflect(-V,N); R.y = abs(R.y);
        vec3 body = mix(vec3(.16,.62,.56), vec3(.03,.36,.46), smoothstep(.3,3.,depth)); body = mix(body, vec3(.012,.14,.28), smoothstep(2.5,7.,depth));
        body += vec3(.02,.10,.09)*w0;
        vec3 c = mix(body, sky(R)*.92, clamp(fr,0.,.85));
        float sp = pow(max(dot(R,uSun),0.), 240.); c += vec3(1.,.74,.42)*sp*5.;
        float sh = depth + (w0-.5)*.5; float line = sin(sh*5.2 + uTime*1.25);
        float foam = smoothstep(.34,.0,sh) + smoothstep(.72,.97,line)*smoothstep(1.7,.25,sh)*smoothstep(.38,.6,vnoise(vW.xz*1.1+uTime*.12)+.12);
        c = mix(c, vec3(1.,.96,.90), clamp(foam,0.,1.)*.86);
        c = mix(c, uFog, smoothstep(110.,560.,dist));
        gl_FragColor = vec4(c, max(smoothstep(-.05,1.6,depth)*.55+.42, foam)); }` });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; scene.add(m);
  // Les îles du Frioul, au loin
  const rock = new THREE.MeshStandardMaterial({ color: '#e2d3bc', roughness: 1, flatShading: true });
  for (const [x, z, sx, sy, sz] of [[-230, 190, 60, 17, 24], [-150, 285, 42, 11, 18], [90, 310, 75, 20, 26], [260, 160, 50, 24, 30], [200, -200, 80, 46, 50], [-240, -120, 70, 40, 60], [20, -290, 120, 56, 50]]) {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = .7 + noise(p.getX(i) * 2.4 + x, p.getZ(i) * 2.4 + p.getY(i)) * .6; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals(); const o = new THREE.Mesh(g, rock); o.position.set(x, -2, z); o.scale.set(sx, sy, sz); scene.add(o);
  }
}

// ---------- Herbe : un tapis de brins qui suit la voiture ----------
export function makeGrass(scene, relief, count) {
  const R = 62, geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.72, .5, 0, .72, .5, 0, 0, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = new Float32Array(count * 4); for (let i = 0; i < count; i++) a.set([Math.random() * R, Math.random() * R, Math.random() * 6.283, Math.random()], i * 4);
  geo.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); geo.instanceCount = count;
  const uCar = { value: new THREE.Vector3() }, uC = { value: new THREE.Vector2() };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, envMapIntensity: .3 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRelief: { value: relief }, uCar, uC, uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aI; uniform sampler2D uRelief; uniform vec3 uCar; uniform vec2 uC; uniform float uTime; varying vec3 vCol; ${GLSL_NOISE}
      vec3 gPos; vec3 gNor;
      void blade(){ vec2 b = mod(aI.xy - uC, ${R}.) + uC - ${R / 2}.; vec4 r = texture2D(uRelief, b/${SIZE.toFixed(1)}+.5);
        float far = 1. - smoothstep(${R * .36}, ${R * .49}, length(b-uC));
        float clump = vnoise(b*.55); float H = (.26 + aI.w*.34 + clump*.34) * smoothstep(.25,.8,r.g) * far;
        float t = position.y; vec2 dir = vec2(cos(aI.z), sin(aI.z));
        float gust = vnoise(b*.07 + vec2(uTime*.55, uTime*.2)); vec2 bend = vec2(.8,.35)*(gust*.75-.12) + dir*(.12+aI.w*.2) + .05*sin(uTime*3.+aI.z*4.);
        vec2 away = b - uCar.xz; float press = smoothstep(2.3,.7,length(away)); bend += normalize(away+1e-3)*press*1.6; H *= 1.-press*.55;
        gPos = vec3(b.x, r.r-.04, b.y) + vec3(dir.x,0.,dir.y)*position.x*.055*step(.02,H) + vec3(bend.x*t*t*H, t*H, bend.y*t*t*H);
        gNor = normalize(vec3(bend.x*.35, 1., bend.y*.35));
        vec3 tip = mix(vec3(.50,.60,.12), vec3(.88,.72,.24), smoothstep(.36,.66,r.b + (clump-.5)*.25)); vec3 root = mix(vec3(.10,.17,.03), vec3(.30,.27,.07), smoothstep(.36,.66,r.b));
        vCol = mix(root, tip, t*t*.85+.08) * (.82 + aI.w*.3) + vec3(.09,.08,.02)*gust*t; }`)
      .replace('#include <beginnormal_vertex>', 'blade(); vec3 objectNormal = gNor;').replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;').replace('#include <normal_fragment_begin>', FLAT_N);
  };
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  return (car, cam) => { uCar.value.copy(car); uC.value.set(car.x + cam.x * R * .24, car.z + cam.z * R * .24); };
}
const FLAT_N = 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

// ---------- Arbres : des bouquets de feuilles éclairés comme des volumes ----------
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 44, l = mix(205, 255, rnd());
    g.save(); g.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.rotate(a + rr(-.9, .9)); g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const leafMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .9, alphaTest: .42, envMapIntensity: .45, shadowSide: THREE.DoubleSide });
leafMat.onBeforeCompile = s => {
  s.uniforms.uTime = uTime; s.uniforms.uVoir = uVoir;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; float sw = position.y*.012;
      transformed += vec3(sin(uTime*1.3+ip.x)*sw + sin(uTime*4.+position.x*3.+position.z*2.)*.03, sin(uTime*3.3+position.z*4.)*.02, cos(uTime*1.1+ip.z)*sw);
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uVoir;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
    { float d = length(vViewPosition), hide = smoothstep(4.5, 2., d);
      if(d < uVoir.w - 1.2) hide = max(hide, 1. - smoothstep(uVoir.z*.55, uVoir.z, length(gl_FragCoord.xy - uVoir.xy)));
      if(hide*.92 > fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))) discard; }`).replace('#include <normal_fragment_begin>', FLAT_N);
};
const barkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });

function leaves(blobs, size, dark, light) {
  const P = [], N = [], U = [], C = [], I = [], d = new THREE.Color(dark), l = new THREE.Color(light), c = new THREE.Color();
  let lo = 1e9, hi = -1e9; blobs.forEach(b => { lo = Math.min(lo, b[1] - b[4]); hi = Math.max(hi, b[1] + b[4]); });
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (const [x, y, z, rx, ry, rz, count] of blobs) for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), k = mix(.72, 1, Math.sqrt(rnd()));
    n.set(s * Math.cos(a), u, s * Math.sin(a)); const cx = x + n.x * rx * k, cy = y + n.y * ry * k, cz = z + n.z * rz * k;
    const face = n.clone().add(v.set(rr(-.7, .7), rr(-.5, .7), rr(-.7, .7))).normalize(); q.setFromUnitVectors(up, face);
    const nn = new THREE.Vector3(n.x / rx, n.y / ry + .12 / ry, n.z / rz).normalize(), sz = size * rr(.75, 1.25), rot = rnd() * 6.28, b = P.length / 3;
    c.lerpColors(d, l, clamp((nn.y * .5 + .5) * .6 + (cy - lo) / (hi - lo) * .45 + rr(-.14, .14)) * mix(.55, 1, (k - .72) / .28));
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(e * Math.cos(rot) - f * Math.sin(rot), e * Math.sin(rot) + f * Math.cos(rot), 0).multiplyScalar(sz).applyQuaternion(q);
      P.push(cx + v.x, cy + v.y, cz + v.z); N.push(nn.x, nn.y, nn.z); U.push(e * .5 + .5, f * .5 + .5); C.push(c.r, c.g, c.b);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export function tint(g, col, col2) {
  const c = new THREE.Color(col), e = new THREE.Color(col2 || col), n = g.attributes.position.count, a = new Float32Array(n * 3); g.computeBoundingBox(); const { min, max } = g.boundingBox, t = new THREE.Color();
  for (let i = 0; i < n; i++) { t.lerpColors(c, e, (g.attributes.position.getY(i) - min.y) / (max.y - min.y || 1)); a.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const branch = (pts, r0, r1, col, col2) => {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, 10, 1, 8), p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= 10; i++) { curve.getPointAt(i / 10, c); const r = mix(r0, r1, i / 10); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); } }
  return tint(g, col, col2);
};

const KINDS = {
  pin: () => ({ leaf: leaves([[0, 8.6, 0, 3.6, 1.15, 3.3, 170], [2.3, 7.9, .9, 2.1, .8, 1.9, 75], [-2.3, 8, -.7, 2.2, .85, 2, 80], [.4, 9.3, -.6, 2.2, .8, 2.1, 70], [-.6, 7.9, 2.3, 1.7, .7, 1.7, 55]], .62, '#123a1c', '#7fb03c'),
    wood: mergeGeometries([branch([[0, -.5, 0], [.35, 2.5, .1], [.1, 5, 0], [.2, 7.9, 0]], .42, .2, '#6b4028', '#a5653a'), branch([[.12, 5, 0], [1, 6.4, .4], [2.2, 7.6, .8]], .2, .1, '#a5653a'), branch([[.1, 5.4, 0], [-.9, 6.8, -.3], [-2.2, 7.8, -.7]], .2, .1, '#a5653a'), branch([[.1, 5.8, 0], [-.2, 7, 1], [-.5, 7.6, 2]], .16, .08, '#a5653a')]) }),
  cypres: () => ({ leaf: leaves([[0, 1.9, 0, .95, 1.8, .95, 100], [0, 4.2, 0, .85, 2.2, .85, 110], [0, 6.6, 0, .5, 1.8, .5, 60]], .42, '#0f3220', '#4f8a3c'), wood: branch([[0, -.4, 0], [0, .5, 0], [0, 1.2, 0]], .2, .14, '#5b3a26') }),
  olivier: () => ({ leaf: leaves([[0, 3.5, 0, 1.7, 1.2, 1.7, 95], [1.3, 3, .5, 1.1, .85, 1.1, 50], [-1.2, 3.1, -.4, 1.2, .9, 1.1, 50]], .5, '#38523a', '#aec490'), wood: mergeGeometries([branch([[0, -.4, 0], [.25, 1, .1], [0, 2.6, 0]], .34, .16, '#77604c', '#9a8266'), branch([[.2, 1.1, 0], [.8, 2, .3], [1.3, 2.7, .5]], .16, .08, '#9a8266'), branch([[.2, 1.2, 0], [-.6, 2.1, -.2], [-1.1, 2.8, -.4]], .16, .08, '#9a8266')]) }),
  cerisier: () => ({ leaf: leaves([[0, 4.3, 0, 2.2, 1.3, 2.2, 120], [1.9, 3.6, .7, 1.4, .95, 1.4, 65], [-1.8, 3.8, -.6, 1.5, 1, 1.4, 65], [.2, 3.6, 1.8, 1.2, .8, 1.2, 45]], .55, '#b04a74', '#ffc9d9'), wood: mergeGeometries([branch([[0, -.4, 0], [-.3, 1.2, .1], [.1, 3.3, 0]], .3, .14, '#3f2a2a', '#5c3d3a'), branch([[-.2, 1.5, 0], [.8, 2.6, .3], [1.8, 3.4, .7]], .16, .08, '#5c3d3a'), branch([[-.2, 1.7, 0], [-1, 2.8, -.3], [-1.7, 3.5, -.6]], .16, .08, '#5c3d3a')]) }),
  buisson: () => ({ leaf: leaves([[0, .45, 0, .85, .6, .8, 48], [.6, .3, .3, .5, .42, .5, 20]], .34, '#1b4420', '#86ad45') }),
  lavande: () => ({ leaf: leaves([[0, .38, 0, .62, .42, .62, 42]], .26, '#4b4a72', '#b59af0') }),
  laurier: () => ({ leaf: leaves([[0, .8, 0, .95, .85, .9, 46], [0, 1.05, 0, .98, .75, .95, 34]], .34, '#2c5a2a', '#ff7fa8') })
};
export function plant(scene, kind, spots, collide) {
  if (!leafMat.map) leafMat.map = leafTexture();
  const { leaf, wood } = KINDS[kind](), o = new THREE.Object3D(), c = new THREE.Color();
  for (const [geo, mat] of [[leaf, leafMat], [wood, barkMat]]) {
    if (!geo) continue;
    const m = new THREE.InstancedMesh(geo, mat, spots.length); m.castShadow = m.receiveShadow = true;
    spots.forEach(([x, z, s = 1, r = 0], i) => { o.position.set(x, height(x, z) - .05, z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(.13, .12, .56 + ((i * 37) % 10) / 45).multiplyScalar(1.5)); });
    m.computeBoundingSphere(); scene.add(m);
  }
  if (collide) spots.forEach(([x, z, s = 1]) => collide(x, z, .5 * s));
}

export function makeRocks(scene, spots, collide) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, vertexColors: true });
  for (let v = 0; v < 3; v++) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = .72 + noise(p.getX(i) * 1.7 + v * 9, p.getZ(i) * 1.7 + p.getY(i) * 1.3) * .6; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8, p.getZ(i) * k); }
    g.computeVertexNormals(); tint(g, '#a8987f', '#f3e8d6');
    const list = spots.filter((_, i) => i % 3 === v), m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D();
    list.forEach(([x, z, s], i) => { o.position.set(x, height(x, z) + s * .15, z); o.rotation.set(rr(-.2, .2), rnd() * 6, rr(-.2, .2)); o.scale.set(s * rr(.85, 1.3), s * rr(.8, 1.2), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
  spots.forEach(([x, z, s]) => s > .6 && collide(x, z, s * .95));
}
