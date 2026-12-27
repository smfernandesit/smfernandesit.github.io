// Le quartier Sport : on assemble le décor, on conduit, on joue
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { rnd, rr, clamp, mix, smooth, height, normalAt, isRoad, isPath, makeTerrain, makeSky, makeSea, makeGrass, makeRocks, plant, uTime, uVoir, SUN, STADE } from './nature.js';
import { stade, dojo, rugby, phare, cabanon, plage, rampe, lampadaires, mouettes, inStand, inPitch, mesh, std, box, canvasTex, PORTE } from './lieux.js';
import { makeCar, Conduite } from './voiture.js';

const $ = id => document.getElementById(id);
const coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, low = coarse;
const nextFrame = () => new Promise(r => setTimeout(r, 0));

// ---------- Les étapes du CV ----------
const STOPS = [
  { x: 0, z: -28, r: 11, icon: '⚽', title: 'Supporter de l’OM', text: 'À jamais les premiers. Même quand ça fait mal. Pousse le ballon dans un but, le public n’attend que ça.' },
  { x: -57, z: 19, r: 8, icon: '🥋', title: 'Jiu-jitsu brésilien', text: 'Ma discipline du moment : ceinture bleue. Avant ça, six ans de judo, ma première école du combat, et un an de boxe anglaise.' },
  { x: 0, z: 33, r: 7.5, icon: '🏉', title: 'Rugby, dix ans', text: 'Le sport collectif qui m’a construit. Un projet, c’est d’abord un collectif. Les quilles, tu peux les renverser.' },
  { x: 9, z: 66, r: 7, icon: '🏊', title: 'Triathlon, quatre ans', text: 'Natation, vélo, course : l’école de l’endurance. La voiture, elle, ne sait pas nager.' }
];

(async () => {
  const bar = $('bar'), step = async (p) => { bar.style.width = p + '%'; await nextFrame(); };
  await step(8);
  const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: false, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75); renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .3, 1500);
  const sun = new THREE.DirectionalLight('#ffc987', 4.6); sun.castShadow = true; const S = low ? 48 : 62; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 260 }); sun.shadow.mapSize.setScalar(low ? 1536 : 3072); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#a9cbf5', '#b58a58', 1.15));

  // ---------- Décor ----------
  const circles = [], boxes = [], anims = []; const collide = (x, z, r) => circles.push([x, z, r]); const ctx = { collide, boxes, anims };
  makeSky(scene, renderer); await step(18);
  const relief = makeTerrain(scene, low); await step(42);
  makeSea(scene, relief); const moveGrass = makeGrass(scene, relief, low ? 26000 : 78000); await step(50);
  const { cheer, score } = stade(scene, ctx); await step(68);
  dojo(scene, ctx); rugby(scene, ctx, 0, 39); phare(scene, ctx); plage(scene, ctx); lampadaires(scene, ctx); mouettes(scene, ctx); await step(76);
  for (const c of [[71, 12, -1.9, '#f0b48a', '#2f7f8c'], [73, 1, -1.6, '#f6dfa8', '#3c6fb0'], [70, -10, -1.3, '#e8948a', '#fff3df', 6.2], [64, 50, -2.3, '#cfe0d8', '#c8553a']]) cabanon(scene, ctx, ...c);
  const ramps = [rampe(scene, 24, 30, -.5), rampe(scene, -30, 32, 2.6)];
  // Couloirs dégagés : l'entrée du stade, la piste de quilles, l'élan et la réception des tremplins
  const lanes = [[0, 24, 0, 4, 7], [-9, 47, -9, 14, 4], [31, 17, 14, 48, 4], [-37, 45, -22, 18, 4]].map(([a, b, c, d, w]) => [a, b, c - a, d - b, w]);
  const clear = (x, z) => lanes.every(([a, b, u, v, w]) => { const k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); return Math.hypot(x - a - u * k, z - b - v * k) > w; });
  const free = (x, z, r) => clear(x, z) && !isRoad(x, z) && !isPath(x, z) && circles.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r) && ramps.every(q => Math.hypot(q.x - x, q.z - z) > 9 + r) && STOPS.every(q => Math.hypot(q.x - x, q.z - z) > q.r * .8 + r);
  const scatter = (n, r, ok, s0, s1) => { const out = []; for (let k = 0; k < n * 60 && out.length < n; k++) { const x = rr(-95, 95), z = rr(-95, 90), h = height(x, z); if (!ok(x, z, h) || !free(x, z, r) || out.some(p => Math.hypot(p[0] - x, p[1] - z) < r * 1.7)) continue; out.push([x, z, rr(s0, s1), rnd() * 6.28]); } return out; };
  const flat = (x, z) => normalAt(x, z, 1.5).y; const land = (x, z, h) => h > 1.7 && h < 14 && flat(x, z) > .84, infield = (x, z) => Math.hypot(x / 40, (z - 31) / 15) < 1;
  const pins = [[-14, 21, 1.05, 1], [16, 21, .95, 2], [-34, 24, 1.1, 3], [40, 25, 1.05, 4], [-19, 44, .95, 5], [21, 44, 1.1, 1.5], [-44, -2, 1.2, 0], [44, -6, 1.1, 2.2], [49, -18, 1.25, 4.4], [-47, -20, 1.15, 3.1], [-52, 3, .95, .4]];
  plant(scene, 'pin', [...pins, ...scatter(low ? 26 : 44, 3.4, (x, z, h) => land(x, z, h) && !infield(x, z), .8, 1.3)], collide);
  plant(scene, 'cypres', [[-9.5, 6.5, 1.1], [9.5, 6.5, 1.1], [-14, 7.4, .95], [14, 7.4, .95], [66, 5, 1], [68, 18.5, .9], [-62, 9, 1.1], [-61, 32, 1], ...scatter(16, 2, (x, z, h) => land(x, z, h) && !infield(x, z), .8, 1.15)], collide);
  plant(scene, 'cerisier', [[-67, 6, 1.05], [-63, 29.5, 1.1, 2], [-78, 31, 1, 1], [-80, 8, .95, 3]], collide);
  plant(scene, 'olivier', scatter(18, 3, land, .8, 1.15), collide); await step(86);
  const bas = (x, z, h) => h > 1.5 && h < 20 && flat(x, z) > .75;
  plant(scene, 'buisson', scatter(low ? 90 : 190, 1, bas, .6, 1.4)); plant(scene, 'lavande', scatter(low ? 70 : 150, .7, (x, z, h) => bas(x, z, h) && Math.sin(x * .16) + Math.cos(z * .19) > .5, .7, 1.2));
  plant(scene, 'laurier', [[66, 14.5, 1.2], [69, 6, 1.2], [68.5, -4, 1.3], [66, -14, 1.2], [60, 46, 1.2], [-6.5, 7.5, 1], [6.5, 7.5, 1], ...scatter(26, 1.2, land, .8, 1.3)], (x, z) => collide(x, z, .3));
  makeRocks(scene, [...scatter(40, 1.8, (x, z, h) => h > 1.2 && h < 16, .5, 1.7), ...Array.from({ length: 46 }, () => { const a = rnd() * 6.28, r = rr(88, 104); return [Math.cos(a) * r, Math.sin(a) * r, rr(.8, 3.2)]; }).filter(([x, z]) => height(x, z) < .8 && !(z > 55 && Math.abs(x) < 45)), ...Array.from({ length: 9 }, (_, i) => [82 + Math.cos(i * .7) * 9, 34 + Math.sin(i * .7) * 9, rr(1.4, 2.6)])], collide);
  await step(92);

  // ---------- Règles du monde ----------
  const onRamp = (x, z) => { for (const r of ramps) { const dx = x - r.x, dz = z - r.z, s = Math.sin(r.ry), c = Math.cos(r.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < 2.2 && lz > -3.5 && lz < 3.5) { const t = 4 - Math.sqrt(16 - (lz + 3.5)); return r.y + .02 * (1 - t) ** 2 + .5 * t * (1 - t) + 2.1 * t * t; } } return -99; };
  const ground = (x, z) => Math.max(height(x, z), onRamp(x, z));
  function push(p, v, R) { // repousse un disque hors des obstacles, renvoie la force du choc
    let hit = 0; const out = (nx, nz, d) => { p.x += nx * d; p.z += nz * d; const k = v.x * nx + v.z * nz; if (k < 0) { hit = Math.max(hit, -k); v.x -= nx * k * 1.35; v.z -= nz * k * 1.35; } };
    for (const [x, z, r] of circles) { const dx = p.x - x, dz = p.z - z, m = r + R; if (dx * dx + dz * dz < m * m) { const d = Math.hypot(dx, dz) || .01; out(dx / d, dz / d, m - d); } }
    for (const [x, z, a, w, d] of boxes) { const s = Math.sin(a), c = Math.cos(a), dx = p.x - x, dz = p.z - z, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = lx - clamp(lx, -w, w), qz = lz - clamp(lz, -d, d), e = Math.hypot(qx, qz); if (e < R && e > 0) { const nx = qx / e, nz = qz / e; out(nx * c + nz * s, -nx * s + nz * c, R - e); } }
    return hit;
  }
  const world = { ground, push, normal: (x, z) => normalAt(x, z, .8), offroad: (x, z) => !isRoad(x, z) && !isPath(x, z) && !inPitch(x, z) };
  const model = makeCar(scene), v = new Conduite(model, world); v.place(0, 21, Math.PI);

  // ---------- Ballons, quilles, boules de cristal ----------
  const cuir = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#fdfaf3'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) / 2) * w / 6, y = (j + .5) * h / 4; c.fillStyle = j % 3 ? '#1b2a4a' : '#2ba6e0'; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(x + Math.cos(k * 1.257 + j) * 20, y + Math.sin(k * 1.257 + j) * 19); c.fill(); } });
  const mkBall = (x, z, r, mat, sy = 1) => { const m = mesh(new THREE.SphereGeometry(r, 32, 20), mat, 0, 0, 0, scene); m.scale.set(1, 1, sy); return { m, r, p: new THREE.Vector3(x, height(x, z) + r, z), v: new THREE.Vector3(), home: [x, z] }; };
  const foot = mkBall(6, -28, .95, std({ map: cuir, roughness: .4 })), ovale = mkBall(4, 28, .62, std({ color: '#b0562c', roughness: .6 }), 1.5), balls = [foot, ovale];
  let goals = 0, goalLock = 0;
  const pinG = new THREE.LatheGeometry([[.001, 0], [.2, .02], [.3, .45], [.24, .85], [.12, 1.15], [.13, 1.3], [.18, 1.45], [.14, 1.62], [.001, 1.68]].map(p => new THREE.Vector2(...p)), 18), pinT = canvasTex(8, 128, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8402c'; c.fillRect(0, 34, w, 9); c.fillRect(0, 50, w, 9); }), pinM = std({ map: pinT, roughness: .3 });
  const quilles = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const x = (i - r / 2) * 1.05, z = 31 - r * .95 - 5, m = mesh(pinG, pinM, 0, 0, 0, scene); quilles.push({ m, home: [x - 9, z + 4], p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), down: false }); }
  const setPins = () => quilles.forEach(q => { q.p.set(q.home[0], height(...q.home), q.home[1]); q.v.set(0, 0, 0); q.w.set(0, 0, 0); q.m.quaternion.identity(); q.m.position.copy(q.p); q.down = false; }); setPins();
  const stars = [[-3, -60.5, 2], [20.2, 37, 4]].map(([x, z, n]) => { const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ff9d1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c81e14'; for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const X = 64 + s * 128 + (i % 2) * 24 - 12, Y = 64 + Math.floor(i / 2) * 24 - (n > 2 ? 12 : 0); c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = k * .628 - 1.57; c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } c.fill(); } }); const m = mesh(new THREE.SphereGeometry(.62, 32, 20), new THREE.MeshPhysicalMaterial({ map: t, roughness: .08, clearcoat: 1, emissive: '#ff8a10', emissiveIntensity: .45 }), x, 0, z, scene); const y = n === 4 ? 3.7 : 1.1; anims.push(q => { m.position.y = ground(x, z) * (n === 4 ? 0 : 1) + (n === 4 ? height(x, z) : 0) + y + Math.sin(q * 2) * .14; m.rotation.y = q * 1.2; }); return { m, got: false }; });

  // Anneaux au sol devant chaque étape
  const ringM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float a=pow(1.-vU.y,2.2)*(.55+.2*sin(uTime*2.)); gl_FragColor=vec4(vec3(1.6,1.15,.55),a*.75); }' });
  for (const s of STOPS) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.3, 48, 1, true), ringM); m.position.set(s.x, height(s.x, s.z) + .6, s.z); m.renderOrder = 3; if (s.icon !== '⚽') scene.add(m); }

  // ---------- Particules : poussière, éclaboussures, confettis ----------
  const PN = 420, pg = new THREE.BufferGeometry(), pP = new Float32Array(PN * 3), pC = new Float32Array(PN * 4), pS = new Float32Array(PN), parts = Array.from({ length: PN }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pg.setAttribute('aC', new THREE.BufferAttribute(pC, 4)); pg.setAttribute('aS', new THREE.BufferAttribute(pS, 1));
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aS*uH/-p.z; if(aC.a>1.) gl_PointSize=min(gl_PointSize,uH*.022); }', fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=vC.a>1.?step(d,.4):smoothstep(.5,.08,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a); }' })); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
  const emit = (x, y, z, vx, vy, vz, col, size, life, solid) => { const q = parts[pi = (pi + 1) % PN]; q.p.set(x, y, z); q.v.set(vx, vy, vz); q.c = col; q.s = size; q.l = q.L = life; q.solid = solid; };
  const DUST = new THREE.Color('#d8b184'), SPRAY = new THREE.Color('#e8fbff'), SMOKE = new THREE.Color('#d9d3cc'), CONF = ['#2ba6e0', '#ffffff', '#ffd37a', '#ff6a3d'].map(c => new THREE.Color(c));
  const confetti = (x, y, z) => { if (calm) return; for (let i = 0; i < 160; i++) emit(x + rr(-3, 3), y, z + rr(-3, 3), rr(-7, 7), rr(6, 17), rr(-7, 7), CONF[i % 4], .26, rr(2, 3.6), true); };

  // ---------- Son : moteur, chocs, foule (rien à télécharger) ----------
  let audio = null, muted = false;
  function startAudio() {
    try {
      const c = new (window.AudioContext || window.webkitAudioContext)(), out = c.createGain(); out.gain.value = .5; out.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, fr, g) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = n; s.loop = true; f.type = type; f.frequency.value = fr; a.gain.value = g; s.connect(f).connect(a).connect(out); s.start(); return a; };
      const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), eg = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 300; eg.gain.value = 0; o.connect(lp); o2.connect(lp); lp.connect(eg).connect(out); o.start(); o2.start();
      loop('lowpass', 420, .035); audio = { c, out, o, o2, lp, eg, crowd: loop('bandpass', 900, 0), skid: loop('bandpass', 2300, 0) };
    } catch (e) { audio = null; }
  }
  const thud = (f, g) => { if (!audio) return; const { c, out } = audio, o = c.createOscillator(), a = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .35, t + .16); a.gain.setValueAtTime(clamp(g, 0, .7), t); a.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(a).connect(out); o.start(); o.stop(t + .25); };
  const chime = () => [660, 880, 1320].forEach((f, i) => setTimeout(() => thud(f * 1.4, .16), i * 90));

  // ---------- Commandes ----------
  const keys = new Set(), touch = { x: 0, y: 0, boost: false, brake: false }; let playing = false, orbit = 0, tilt = 0, orbitT = 0;
  const GAME = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'];
  addEventListener('keydown', e => { if (!playing) return; if (GAME.includes(e.code)) { keys.add(e.code); e.preventDefault(); $('help').classList.add('gone'); } if (e.code === 'KeyR') respawn(); if (e.key.toLowerCase() === 'm') $('mute').click(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const read = () => { const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; return { gas: clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - touch.y, -1, 1), turn: clamp(k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight') - touch.x, -1, 1), boost: !!k('ShiftLeft', 'ShiftRight') || touch.boost, brake: !!k('Space') || touch.brake }; };
  let drag = null; const cv = $('scene');
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, e.pointerId]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag || drag[2] !== e.pointerId) return; orbit -= (e.clientX - drag[0]) * .006; tilt = clamp(tilt + (e.clientY - drag[1]) * .004, -.25, .8); drag = [e.clientX, e.clientY, e.pointerId]; orbitT = 1.6; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
  const stick = $('stick'), knob = $('knob'); let sid = null;
  const moveStick = e => { const r = stick.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2), m = Math.max(1, Math.hypot(dx, dy)); touch.x = Math.abs(dx / m) < .12 ? 0 : dx / m; touch.y = Math.abs(dy / m) < .15 ? 0 : clamp(dy / m * 1.35, -1, 1); knob.style.transform = `translate(${dx / m * 38}px,${dy / m * 38}px)`; };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); moveStick(e); $('help').classList.add('gone'); }); stick.addEventListener('pointermove', e => e.pointerId === sid && moveStick(e));
  for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, () => { sid = null; touch.x = touch.y = 0; knob.style.transform = ''; });
  for (const [id, k] of [['boost', 'boost'], ['brake', 'brake']]) { $(id).addEventListener('pointerdown', e => { touch[k] = true; $(id).setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) $(id).addEventListener(n, () => { touch[k] = false; }); }
  addEventListener('contextmenu', e => { if (coarse) e.preventDefault(); });

  // ---------- Interface ----------
  let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2800); };
  let stop = null; const seen = new Set();
  const showStop = s => { if (s === stop) return; stop = s; $('card').classList.toggle('on', !!s); if (s) { $('card-icon').textContent = s.icon; $('card-title').textContent = s.title; $('card-text').textContent = s.text; if (!seen.has(s)) { seen.add(s); $('count').textContent = `${seen.size}/${STOPS.length}`; chime(); } } };
  $('count').textContent = `0/${STOPS.length}`;
  function respawn() { const inside = inPitch(v.pos.x, v.pos.z); inside ? v.place(0, -20, Math.PI) : v.place(0, 21, Math.PI); balls.forEach(b => { b.p.set(b.home[0], height(...b.home) + b.r, b.home[1]); b.v.set(0, 0, 0); }); setPins(); orbit = tilt = 0; }
  $('reset').addEventListener('click', respawn);
  $('mute').addEventListener('click', () => { muted = !muted; if (audio) audio.out.gain.value = muted ? 0 : .5; $('mute').setAttribute('aria-pressed', muted); $('mute').textContent = muted ? 'Son coupé' : 'Son'; });

  // ---------- Physique des objets ----------
  const q = new THREE.Quaternion(), ax = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const carHit = (p, r) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = p.x - v.pos.x, dz = p.z - v.pos.z, lz = clamp(dx * s + dz * c, -1.25, 1.25), nx = dx - s * lz, nz = dz - c * lz, d = Math.hypot(nx, nz), m = .95 + r; return d < m && p.y - r < v.pos.y + 1.7 && p.y + r > v.pos.y ? [nx / (d || 1), nz / (d || 1), m - d] : null; };
  function objects(dt) {
    for (const b of balls) {
      const c = carHit(b.p, b.r); if (c) { b.p.x += c[0] * c[2]; b.p.z += c[1] * c[2]; const k = (v.vel.x - b.v.x) * c[0] + (v.vel.z - b.v.z) * c[1]; if (k > 0) { b.v.x += c[0] * k * 1.45; b.v.z += c[1] * k * 1.45; b.v.y += k * .24; thud(150, k * .04); } }
      b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); const h = push(b.p, b.v, b.r); if (h > 2) thud(120, h * .03);
      const g = ground(b.p.x, b.p.z) + b.r; if (b.p.y < g) { b.p.y = g; if (b.v.y < -2) thud(110, -b.v.y * .025); b.v.y = b.v.y < -1.5 ? -b.v.y * .55 : 0; const f = Math.exp(-.55 * dt); b.v.x *= f; b.v.z *= f; const n = normalAt(b.p.x, b.p.z); b.v.x += n.x * 8 * dt; b.v.z += n.z * 8 * dt; }
      const sp = Math.hypot(b.v.x, b.v.z); if (sp > .02) b.m.quaternion.premultiply(q.setFromAxisAngle(ax.set(b.v.z / sp, 0, -b.v.x / sp), sp * dt / b.r)); b.m.position.copy(b.p);
      if (b.p.y < -1.2 && !b.back) { b.back = setTimeout(() => { b.back = 0; b.p.set(b.home[0], height(...b.home) + b.r + 6, b.home[1]); b.v.set(0, 0, 0); }, 1500); }
    }
    const lx = foot.p.x - STADE.x, lz = foot.p.z - STADE.z;
    if (Math.abs(lx) > 19.3 && Math.abs(lx) < 22.5 && Math.abs(lz) < 4 && foot.p.y < 5.4) { foot.v.x *= .86; foot.v.z *= .86; if (!goalLock) { goals++; goalLock = 3.6; score(goals, 'BUUUT !'); toast(goals === 1 ? 'BUUUT ! Le Vélodrome explose. 💙🤍' : `${goals} – 0 pour l’OM. On y croit. 💙🤍`); $('goals').textContent = goals; confetti(foot.p.x, 4, foot.p.z); confetti(STADE.x, 8, STADE.z); chime(); } }
    if (goalLock) { goalLock = Math.max(0, goalLock - dt); if (!goalLock) { foot.p.set(STADE.x, 9, STADE.z); foot.v.set(0, 0, 0); score(goals); } }
    cheer.value = mix(cheer.value, goalLock ? 1 : inPitch(v.pos.x, v.pos.z) ? .22 : .05, Math.min(1, dt * 4));
    for (const p of quilles) {
      const c = carHit(p.p, .3) || balls.map(b => { const dx = p.p.x - b.p.x, dz = p.p.z - b.p.z, d = Math.hypot(dx, dz); return d < b.r + .28 && b.p.y < p.p.y + 2 ? [dx / d, dz / d, b.r + .28 - d, b] : null; }).find(Boolean);
      if (c) { const u = c[3] ? c[3].v : v.vel, k = Math.max(0, u.x * c[0] + u.z * c[1]) + .4; p.p.x += c[0] * c[2]; p.p.z += c[1] * c[2]; if (!p.down || k > 3) { p.v.set(c[0] * k * 1.1 + rr(-1, 1), 2 + k * .32, c[1] * k * 1.1 + rr(-1, 1)); p.w.set(c[1], rr(-.5, .5), -c[0]).multiplyScalar(3 + k * .7); thud(420, .2); } if (!p.down) { p.down = true; if (quilles.every(z => z.down)) { toast('Strike ! Les quilles reviennent toutes seules.'); chime(); setTimeout(setPins, 4500); } } }
      if (!p.down) continue;
      p.v.y -= 20 * dt; p.p.addScaledVector(p.v, dt); const w = p.w.length(); if (w > .01) p.m.quaternion.premultiply(q.setFromAxisAngle(ax.copy(p.w).divideScalar(w), w * dt));
      const lie = 1 - Math.abs(ax.copy(UP).applyQuaternion(p.m.quaternion).y), g = ground(p.p.x, p.p.z) + .22 * lie;
      if (p.p.y < g) { p.p.y = g; p.v.y = Math.abs(p.v.y) > 2 ? -p.v.y * .35 : 0; const f = Math.exp(-3 * dt); p.v.x *= f; p.v.z *= f; p.w.multiplyScalar(Math.exp((lie > .8 ? -5 : -.8) * dt)); if (lie < .8) { const u = ax.copy(UP).applyQuaternion(p.m.quaternion); p.w.x += u.z * 14 * dt; p.w.z -= u.x * 14 * dt; } }
      p.m.position.copy(p.p);
    }
    for (const s of stars) if (!s.got && Math.hypot(s.m.position.x - v.pos.x, s.m.position.z - v.pos.z) < 2.2 && Math.abs(s.m.position.y - v.pos.y - 1) < 2.6) { s.got = true; s.m.visible = false; const n = stars.filter(x => x.got).length; $('balls').textContent = `${n}/${stars.length}`; toast(n === stars.length ? 'Les deux boules de cristal du quartier sont à toi. 🐉' : 'Boule de cristal ramassée ! 🐉'); confetti(s.m.position.x, s.m.position.y, s.m.position.z); chime(); }
  }

  // ---------- Image ----------
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .2, .55, 1.15); composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, uV: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,vU).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); c=mix(c,c*c*(3.-2.*c),.22); c+=vec3(.018,.004,-.01)*(1.-l); vec2 p=vU-.5; c*=1.-dot(p,p)*.42; gl_FragColor=vec4(c,1.); }` }));
  function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); pts.material.uniforms.uH.value = h * ratio * .95; }
  addEventListener('resize', resize); resize();

  // ---------- Caméra ----------
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), dirV = new THREE.Vector3(); let cyaw = Math.PI, first = true, shake = 0;
  function chase(dt) {
    const sp = v.speed, back = v.f < -1.5; if (orbitT > 0 && !drag) orbitT -= dt; else if (!drag && sp > 2) { orbit *= Math.exp(-2.5 * dt); tilt *= Math.exp(-2.5 * dt); }
    let da = v.yaw - cyaw; da = Math.atan2(Math.sin(da), Math.cos(da)); cyaw += da * Math.min(1, dt * (back ? 1.2 : 3.4));
    const tall = camera.aspect < .8 ? 1.25 : 1, a = cyaw + orbit; let D = (8.2 + sp * .09) * tall; const H = (3.7 + tilt * 9) * tall;
    for (let d = 2; d <= D; d += .4) if (inStand(v.pos.x - Math.sin(a) * d, v.pos.z - Math.cos(a) * d, v.pos.y + H)) { D = Math.max(3.2, d - .7); break; }
    want.set(v.pos.x - Math.sin(a) * D, v.pos.y + H, v.pos.z - Math.cos(a) * D); want.y = Math.max(want.y, ground(want.x, want.z) + 1.1, 1);
    if (first) { cam.copy(want); look.copy(v.pos); first = false; } cam.lerp(want, Math.min(1, dt * 9)); look.lerp(ax.set(v.pos.x + Math.sin(v.yaw) * 2.2, v.pos.y + 1.45, v.pos.z + Math.cos(v.yaw) * 2.2), Math.min(1, dt * 12));
    camera.position.copy(cam); if (shake > 0 && !calm) { shake -= dt * 2.4; camera.position.x += rr(-1, 1) * shake * .18; camera.position.y += rr(-1, 1) * shake * .18; }
    camera.lookAt(look); const fov = (camera.aspect < .8 ? 62 : 50) + sp * .42; if (Math.abs(fov - camera.fov) > .05) { camera.fov = mix(camera.fov, fov, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); const d = camera.position.distanceTo(v.pos); ax.set(v.pos.x, v.pos.y + 1, v.pos.z).project(camera); const H2 = innerHeight * ratio; uVoir.value.set((ax.x * .5 + .5) * innerWidth * ratio, (ax.y * .5 + .5) * H2, H2 * 2.6 / d, d);
  }
  const intro = t => { const k = calm ? 0 : t * .035, a = 2.75 + Math.sin(k) * .55; camera.position.set(Math.sin(a) * -46, 17 + Math.sin(k * 1.4) * 2, 12 - Math.cos(a) * 46); camera.lookAt(camera.aspect > 1 ? -15 : 0, 6, -10); };

  // ---------- Boucle ----------
  let last = performance.now(), slow = 0, frames = 0, T = 0, acc = 0;
  function update(dt) {
    T += dt; uTime.value = T; anims.forEach(f => f(T));
    if (playing) {
      const inp = read(); acc = Math.min(acc + dt, .1); while (acc >= 1 / 120) { v.step(1 / 120, inp); objects(1 / 120); acc -= 1 / 120; }
      if (v.landed) { shake = Math.min(.7, v.landed * .045); thud(80, .5); for (let i = 0; i < 16; i++) emit(v.pos.x + rr(-1, 1), v.pos.y + .2, v.pos.z + rr(-1, 1), rr(-4, 4), rr(.5, 2), rr(-4, 4), DUST, rr(.8, 1.6), rr(.5, 1)); v.landed = 0; }
      if (v.hit) { shake = Math.max(shake, Math.min(.6, v.hit * .035)); thud(95, v.hit * .035); v.hit = 0; }
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), off = world.offroad(v.pos.x, v.pos.z);
      if (!v.air && !calm && (v.water ? v.speed > .6 : (off && v.speed > 4) || (v.slip > 3 && v.speed > 4)) && rnd() < dt * 60) for (const k of [-.75, .75]) { const x = v.pos.x - s * 1.2 + c * k, z = v.pos.z - c * 1.2 - s * k; v.water ? emit(x, .1, z, rr(-1.5, 1.5), rr(1.5, 3.5), rr(-1.5, 1.5), SPRAY, rr(.4, .9), .6) : emit(x, v.pos.y + .2, z, v.vel.x * .12 + rr(-.6, .6), rr(.4, 1.3), v.vel.z * .12 + rr(-.6, .6), off ? DUST : SMOKE, rr(.7, 1.5), rr(.5, 1.1)); }
      if (v.pos.y < -1.7) { toast('Bon. Pour la natation, on repassera. 🏊'); v.place(-4, 53, -Math.PI / 2); first = true; }
      showStop(STOPS.find(q => Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < q.r) || null);
      if (audio) { const n = audio.c.currentTime, r = 48 + Math.abs(v.f || 0) * 5.2 + (inp.gas ? 14 : 0); audio.o.frequency.setTargetAtTime(r, n, .06); audio.o2.frequency.setTargetAtTime(r / 2, n, .06); audio.lp.frequency.setTargetAtTime(260 + v.speed * 38 + Math.abs(inp.gas) * 200, n, .08); audio.eg.gain.setTargetAtTime(.05 + Math.abs(inp.gas) * .05, n, .1); audio.crowd.gain.setTargetAtTime(cheer.value * .2, n, .2); audio.skid.gain.setTargetAtTime(!v.air && v.slip > 4 ? .05 : 0, n, .05); }
      chase(dt);
    } else intro(T);
    parts.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.v.y -= (p.solid ? 12 : 1.2) * dt; if (p.solid) p.v.multiplyScalar(Math.exp(-1.4 * dt)); p.p.addScaledVector(p.v, dt); const k = clamp(p.l / p.L); pP.set([p.p.x, p.p.y, p.p.z], i * 3); pC.set([p.c.r, p.c.g, p.c.b, p.solid ? 2 : k * .42], i * 4); pS[i] = p.solid ? p.s * (k > .15 ? 1 : k / .15) : p.s * (1.7 - k); } else pS[i] = 0; });
    for (const n of ['position', 'aC', 'aS']) pg.attributes[n].needsUpdate = true;
    const f = playing ? v.pos : ax.set(-2, 0, 0); camera.getWorldDirection(dirV); dirV.y = 0; dirV.normalize(); moveGrass(playing ? f : ax.set(camera.position.x, 0, camera.position.z).addScaledVector(dirV, 16).clone(), dirV);
    const cx = (playing ? f.x : -2) + dirV.x * S * .35, cz = (playing ? f.z : 0) + dirV.z * S * .35, sn = S * 2 / sun.shadow.mapSize.x * 8; sun.target.position.set(Math.round(cx / sn) * sn, 2, Math.round(cz / sn) * sn); sun.position.copy(sun.target.position).addScaledVector(SUN, 120);
  }
  function frame(now) {
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; update(dt); composer.render();
    // Si l'appareil peine, on baisse la définition par paliers
    if (raw < .5 && ++frames > 40) { slow = mix(slow, raw, .06); if (slow > .027 && ratio > .7) { ratio = Math.max(.7, ratio * .85); frames = 0; slow = 0; if (ratio < 1) bloom.enabled = false; resize(); } }
    requestAnimationFrame(frame);
  }
  await step(96); update(.016); renderer.compile(scene, camera); composer.render(); await step(100);
  document.body.classList.add('ready'); $('go').disabled = false; $('go').textContent = 'Prendre le volant';
  $('go').addEventListener('click', () => { if (playing) return; playing = true; first = true; document.body.classList.add('play'); startAudio(); cv.focus(); $('go').blur(); setTimeout(() => $('help').classList.add('gone'), 14000); });
  if (location.hash === '#essai') window.__jeu = { v, foot, update, render: () => composer.render(), camera, keys, start: () => { playing = true; first = true; document.body.classList.add('play'); }, get goals() { return goals; }, quilles, stars, info: renderer.info, circles, boxes, ground, STOPS, chase, free: f => { playing = false; } };
  else requestAnimationFrame(t => { last = t; frame(t); });
})().catch(e => { console.error(e); document.body.classList.add('fail'); });
