// Le quartier Sport : on assemble le décor, on conduit, on joue
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, clamp, mix, smooth, height, normalAt, isRoad, isPath, makeTerrain, makeSky, makeSea, makeGrass, makeRocks, plant, trier, uTime, uVoir, SUN, STADE, SIZE, OX, OZ, ZONES, PLACE, PISTE, BOULEVARD, place } from './nature.js';
import { stade, dojo, rugby, phare, cabanon, plage, rampe, lampadaires, mouettes, inStand, inPitch, mesh, std, box, canvasTex, PORTE } from './lieux.js';
import { centre, moi, pro, projets, perso, contact, montgolfieres, shenron, souder, dBoul } from './ville.js';
import { makeCar, Conduite } from './voiture.js';
import { creerGuide } from './guide.js';
import { creerDefis } from './defis.js';
import { L, LANG, STOPS, NOMS, COURTS } from './textes.js';

const $ = id => document.getElementById(id);
const leger = sessionStorageGet('sf-ville-leger') === '1', coarse = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, low = coarse || leger;
function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
const nextFrame = () => new Promise(r => setTimeout(r, 0));

for (const q of STOPS) if (ZONES[q.zone]) [q.x, q.z] = place(q.zone, q.x, q.z);
const DEPART = { sport: [0, 21, Math.PI], place: [165, 33, Math.PI] }; for (const k in ZONES) DEPART[k] = [...place(k, 0, 31), ZONES[k].ry + Math.PI];

(async () => {
  const bar = $('bar'), step = async (p) => { bar.style.width = p + '%'; await nextFrame(); };
  await step(8);
  const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: false, powerPreference: 'high-performance' });
  // Au plus 3 millions de pixels : un écran 4K saturait la mémoire de la carte graphique
  const plafond = () => Math.sqrt((low ? 1.6e6 : 3e6) / (innerWidth * innerHeight));
  let ratio = Math.min(devicePixelRatio, leger ? 1 : coarse ? 1.5 : 1.75, plafond()); renderer.setPixelRatio(ratio);
  // Mémoire graphique perdue : on relance une fois en version légère, sinon on propose la version texte
  const alleger = () => { try { if (!leger) { sessionStorage.setItem('sf-ville-leger', '1'); location.reload(); return; } } catch (e) { /* stockage bloqué */ } document.body.classList.add('fail'); };
  $('scene').addEventListener('webglcontextlost', e => { e.preventDefault(); alleger(); });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .3, 1500);
  const sun = new THREE.DirectionalLight('#ffc987', 4.6); sun.castShadow = true; const S = low ? 48 : 62; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 260 }); sun.shadow.mapSize.setScalar(low ? 1536 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#a9cbf5', '#b58a58', 1.15));

  // ---------- Décor ----------
  const circles = [], boxes = [], anims = []; const collide = (x, z, r) => circles.push([x, z, r]); const ctx = { collide, boxes, anims, entree: (x, z) => x > 95 && Object.keys(ZONES).some(k => { const [a, b] = place(k, 0, 29); return Math.hypot(a - x, b - z) < 10; }) };
  makeSky(scene, renderer); await step(18);
  const relief = makeTerrain(scene, low); await step(42);
  makeSea(scene, relief); const moveGrass = makeGrass(scene, relief, low ? 26000 : 78000); await step(50);
  const { cheer, score } = stade(scene, ctx); await step(68);
  dojo(scene, ctx); rugby(scene, ctx, 0, 39); phare(scene, ctx); plage(scene, ctx); lampadaires(scene, ctx); lampadaires(scene, ctx, BOULEVARD, 26, 5.7); mouettes(scene, ctx); await step(60);
  centre(scene, ctx, L); await step(66); const fusee = moi(scene, ctx, L); pro(scene, ctx, L); await step(71); projets(scene, ctx, L); await step(75); perso(scene, ctx, L); contact(scene, ctx, L); montgolfieres(scene, ctx); await step(80);
  for (const c of [[72, 15, 2.9, '#f0b48a', '#2f7f8c'], [84, 9, 2.7, '#f6dfa8', '#3c6fb0'], [70, -14, .3, '#e8948a', '#fff3df', 6.2], [90, -24, .5, '#f6dfa8', '#4f8a5c'], [64, 50, -2.3, '#cfe0d8', '#c8553a']]) cabanon(scene, ctx, ...c);
  const ramps = [rampe(scene, 24, 30, -.5), rampe(scene, -30, 32, 2.6), rampe(scene, 262, 131, Math.PI / 2)];
  // Couloirs dégagés : l'entrée du stade, la piste de quilles, l'élan et la réception des tremplins
  const lanes = [[0, 24, 0, 4, 7], [-9, 47, -9, 14, 4], [31, 17, 14, 48, 4], [-37, 45, -22, 18, 4], [0, -61, 6, -61, 5], ...Object.keys(ZONES).map(k => [...place(k, 0, 14), ...place(k, 0, 34), 6]), [PISTE.x0, 131, PISTE.x1, 131, 12], [165, 112, 300, 112, 7]].map(([a, b, c, d, w]) => [a, b, c - a, d - b, w]);
  const clear = (x, z) => lanes.every(([a, b, u, v, w]) => { const k = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v)); return Math.hypot(x - a - u * k, z - b - v * k) > w; });
  const free = (x, z, r) => clear(x, z) && !isRoad(x, z) && !isPath(x, z) && circles.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r) && boxes.every(([a, b, t, w, d]) => { const c = Math.cos(t), s = Math.sin(t), X = x - a, Z = z - b; return Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - w), Math.max(0, Math.abs(X * s + Z * c) - d)) > r + .8; }) && ramps.every(q => Math.hypot(q.x - x, q.z - z) > 9 + r) && STOPS.every(q => Math.hypot(q.x - x, q.z - z) > q.r * .8 + r);
  const semer = (X0, X1, Z0, Z1) => (n, r, ok, s0, s1) => { const out = []; for (let k = 0; k < n * 40 && out.length < n; k++) { const x = rr(X0, X1), z = rr(Z0, Z1); if (Math.hypot(x - PLACE.x, z - PLACE.z) < 50) continue; const h = height(x, z); if (!ok(x, z, h) || !free(x, z, r) || out.some(p => Math.hypot(p[0] - x, p[1] - z) < r * 1.7)) continue; out.push([x, z, rr(s0, s1), rnd() * 6.28]); } return out; };
  const scatter = semer(-95, 95, -95, 90), ville = semer(90, 320, -150, 165);
  const flat = (x, z) => normalAt(x, z, 1.5).y; const land = (x, z, h) => h > 1.7 && h < 14 && flat(x, z) > .84, infield = (x, z) => Math.hypot(x / 40, (z - 31) / 15) < 1;
  const pins = [[-14, 21, 1.05, 1], [16, 21, .95, 2], [-34, 24, 1.1, 3], [40, 25, 1.05, 4], [-19, 44, .95, 5], [21, 44, 1.1, 1.5], [-44, -2, 1.2, 0], [44, -6, 1.1, 2.2], [49, -18, 1.25, 4.4], [-47, -20, 1.15, 3.1], [-52, 3, .95, .4]];
  plant(scene, 'pin', [...pins, ...scatter(low ? 26 : 44, 3.4, (x, z, h) => land(x, z, h) && !infield(x, z), .8, 1.3), ...ville(low ? 36 : 64, 3.4, land, .8, 1.3)], collide);
  plant(scene, 'cypres', [[-9.5, 6.5, 1.1], [9.5, 6.5, 1.1], [-14, 7.4, .95], [14, 7.4, .95], [-62, 9, 1.1], [-61, 32, 1], ...scatter(16, 2, (x, z, h) => land(x, z, h) && !infield(x, z), .8, 1.15), ...ville(26, 2, land, .8, 1.15)], collide);
  plant(scene, 'cerisier', [[-67, 6, 1.05], [-63, 29.5, 1.1, 2], [-78, 31, 1, 1], [-80, 8, .95, 3], ...[[-8, -24], [-13, 2], [14, -14]].map(q => place('moi', ...q)), place('perso', 24, -14), place('perso', 12, -26)].map(q => [q[0], q[1], 1, q[0]]), collide);
  // Palmiers : le boulevard, l'aéroport, la plage
  const palm = []; for (let i = 0; i < 44; i++) { const p = BOULEVARD.getPointAt(i / 44), t = BOULEVARD.getTangentAt(i / 44); let nx = t.z, nz = -t.x; if ((p.x - PLACE.x) * nx + (p.z - PLACE.z) * nz < 0) { nx = -nx; nz = -nz; } const x = p.x + nx * 8, z = p.z + nz * 8; if (Object.keys(ZONES).every(k => { const [a, b] = place(k, 0, 30); return Math.hypot(a - x, b - z) > 9; }) && Math.hypot(x - 104, z + 11) > 9 && height(x, z) > 1.2 && !isPath(x, z)) palm.push([x, z, rr(.85, 1.15), i]); }
  for (let x = 176; x < 300; x += 15) if (free(x, 117, 1)) palm.push([x, 117, rr(.8, 1.05), x]); for (const q of [[-20, 63], [22, 62], [30, 60], [-30, 60]]) palm.push([...q, 1, q[0]]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2; palm.push([PLACE.x + Math.cos(a) * 9, PLACE.z + Math.sin(a) * 9, .72, i]); }
  plant(scene, 'palmier', palm, collide);
  plant(scene, 'olivier', [...scatter(18, 3, land, .8, 1.15), ...ville(30, 3, land, .8, 1.15)], collide); await step(86);
  const bas = (x, z, h) => h > 1.5 && h < 20 && flat(x, z) > .75;
  plant(scene, 'buisson', [...scatter(low ? 90 : 190, 1, bas, .6, 1.4), ...ville(low ? 140 : 300, 1, bas, .6, 1.4)]); const lav = (x, z, h) => bas(x, z, h) && Math.sin(x * .16) + Math.cos(z * .19) > .5; plant(scene, 'lavande', [...scatter(low ? 70 : 150, .7, lav, .7, 1.2), ...ville(low ? 120 : 240, .7, lav, .7, 1.2)]);
  plant(scene, 'laurier', [[66, 17, 1.2], [78, 13, 1.2], [64, -13, 1.2], [60, 46, 1.2], [-6.5, 7.5, 1], [6.5, 7.5, 1], ...scatter(26, 1.2, land, .8, 1.3), ...ville(46, 1.2, land, .8, 1.3)], (x, z) => collide(x, z, .3));
  makeRocks(scene, [...scatter(40, 1.8, (x, z, h) => h > 1.2 && h < 16, .5, 1.7), ...ville(46, 1.8, (x, z, h) => h > 1.2 && h < 16, .5, 1.7), ...Array.from({ length: 46 }, () => { const a = rnd() * 6.28, r = rr(88, 104); return [Math.cos(a) * r, Math.sin(a) * r, rr(.8, 3.2)]; }).filter(([x, z]) => height(x, z) < .8 && !(z > 55 && Math.abs(x) < 45)), ...Array.from({ length: 900 }, () => [rr(90, 330), rr(-160, 175), rr(.7, 2.6)]).filter(([x, z]) => { const h = height(x, z); return h < .4 && h > -2.4; }).slice(0, 90), ...Array.from({ length: 9 }, (_, i) => [82 + Math.cos(i * .7) * 9, 34 + Math.sin(i * .7) * 9, rr(1.4, 2.6)])], collide);
  // La ligne de départ du chrono
  const U0 = .93, LB = BOULEVARD.getLength(), GATES = Array.from({ length: 9 }, (_, i) => { const u = (U0 + i / 9) % 1, p = BOULEVARD.getPointAt(u), t = BOULEVARD.getTangentAt(u); return { x: p.x, z: p.z, tx: t.x, tz: t.z }; });
  { const g = GATES[0], a = new THREE.Group(); a.position.set(g.x, 2, g.z); a.rotation.y = Math.atan2(g.tx, g.tz); scene.add(a); const dam = canvasTex(512, 64, (c, w, h) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#1b1b22' : '#fffaf0'; c.fillRect(i * 16, j * 16, 16, 16); } c.fillStyle = '#ff7a3d'; c.fillRect(130, 6, 252, 52); c.fillStyle = '#2b0e02'; c.font = '700 40px "Space Grotesk", sans-serif'; c.textAlign = 'center'; c.fillText('CHRONO', 256, 47); }); for (const q of [-1, 1]) { mesh(box(.5, 6.4, .5, .1), std({ color: '#ff7a3d' }), q * 5.2, 2.8, 0, a); collide(g.x + g.tz * q * 5.2, g.z - g.tx * q * 5.2, .5); } mesh(box(11, 1.4, .5, .1), std({ map: dam }), 0, 5.6, 0, a); const lig = mesh(new THREE.PlaneGeometry(7.4, 1.2), std({ map: dam }), 0, .04, 0, a); lig.rotation.x = -Math.PI / 2; lig.castShadow = false; }
  await step(90); const soude = souder(scene); await step(93);

  // ---------- Règles du monde ----------
  const onRamp = (x, z) => { for (const r of ramps) { const dx = x - r.x, dz = z - r.z, s = Math.sin(r.ry), c = Math.cos(r.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < 2.2 && lz > -3.5 && lz < 3.5) { const t = 4 - Math.sqrt(16 - (lz + 3.5)); return r.y + .02 * (1 - t) ** 2 + .5 * t * (1 - t) + 2.1 * t * t; } } return -99; };
  const ground = (x, z) => Math.max(height(x, z), onRamp(x, z));
  function push(p, v, R) { // repousse un disque hors des obstacles, renvoie la force du choc
    let hit = 0; const out = (nx, nz, d) => { p.x += nx * d; p.z += nz * d; const k = v.x * nx + v.z * nz; if (k < 0) { hit = Math.max(hit, -k); v.x -= nx * k * 1.35; v.z -= nz * k * 1.35; } };
    const [cs, bs] = pres(p.x, p.z); for (const [x, z, r] of cs) { const dx = p.x - x, dz = p.z - z, m = r + R; if (dx * dx + dz * dz < m * m) { const d = Math.hypot(dx, dz) || .01; out(dx / d, dz / d, m - d); } }
    for (const [x, z, a, w, d] of bs) { const s = Math.sin(a), c = Math.cos(a), dx = p.x - x, dz = p.z - z, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = lx - clamp(lx, -w, w), qz = lz - clamp(lz, -d, d), e = Math.hypot(qx, qz); if (e === 0) { p.x = x + (dx || .1) * 1.05; p.z = z + (dz || .1) * 1.05; continue; } if (e < R) { const nx = qx / e, nz = qz / e; out(nx * c + nz * s, -nx * s + nz * c, R - e); } }
    return hit;
  }
  const GR = new Map(), CG = 7, range = (x0, x1, z0, z1, k, v) => { for (let i = Math.floor(x0 / CG); i <= Math.floor(x1 / CG); i++) for (let j = Math.floor(z0 / CG); j <= Math.floor(z1 / CG); j++) { const n = i * 4096 + j; let q = GR.get(n); if (!q) GR.set(n, q = [[], []]); q[k].push(v); } };
  circles.forEach(q => range(q[0] - q[2] - 1.2, q[0] + q[2] + 1.2, q[1] - q[2] - 1.2, q[1] + q[2] + 1.2, 0, q)); boxes.forEach(q => { const e = Math.hypot(q[3], q[4]) + 1.2; range(q[0] - e, q[0] + e, q[1] - e, q[1] + e, 1, q); });
  const VIDE = [[], []], pres = (x, z) => GR.get(Math.floor(x / CG) * 4096 + Math.floor(z / CG)) || VIDE;
  const mure = (x, z, y) => pres(x, z)[1].some(([a, b, t, w, d, h = 7]) => { if (y > h) return false; const s = Math.sin(t), c = Math.cos(t), X = x - a, Z = z - b; return Math.abs(X * c - Z * s) < w + .5 && Math.abs(X * s + Z * c) < d + .5; });
  const world = { ground, push, normal: (x, z) => normalAt(x, z, .8), offroad: (x, z) => !isRoad(x, z) && !isPath(x, z) && !inPitch(x, z) };
  const model = makeCar(scene), v = new Conduite(model, world); model.car.userData.live = true; v.place(...DEPART.place);

  // ---------- Ballons, quilles, boules de cristal ----------
  const cuir = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#fdfaf3'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) / 2) * w / 6, y = (j + .5) * h / 4; c.fillStyle = j % 3 ? '#1b2a4a' : '#2ba6e0'; c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(x + Math.cos(k * 1.257 + j) * 20, y + Math.sin(k * 1.257 + j) * 19); c.fill(); } });
  const mkBall = (x, z, r, mat, sy = 1) => { const m = mesh(new THREE.SphereGeometry(r, 32, 20), mat, 0, 0, 0, scene); m.scale.set(1, 1, sy); return { m, r, p: new THREE.Vector3(x, height(x, z) + r, z), v: new THREE.Vector3(), home: [x, z] }; };
  const foot = mkBall(6, -28, .95, std({ map: cuir, roughness: .4 })), ovale = mkBall(4, 28, .62, std({ color: '#b0562c', roughness: .6 }), 1.5), balls = [foot, ovale];
  let goals = 0, goalLock = 0;
  const pinG = new THREE.LatheGeometry([[.001, 0], [.2, .02], [.3, .45], [.24, .85], [.12, 1.15], [.13, 1.3], [.18, 1.45], [.14, 1.62], [.001, 1.68]].map(p => new THREE.Vector2(...p)), 18), pinT = canvasTex(8, 128, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8402c'; c.fillRect(0, 34, w, 9); c.fillRect(0, 50, w, 9); }), pinM = std({ map: pinT, roughness: .3 });
  const quilles = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const x = (i - r / 2) * 1.05, z = 31 - r * .95 - 5, m = mesh(pinG, pinM, 0, 0, 0, scene); quilles.push({ m, set: 0, home: [x - 9, z + 4], ry: 0, h: 1.68, r: .28, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), down: false }); }
  for (const q of ctx.pieces) quilles.push({ m: mesh(q.geo, q.mat, 0, 0, 0, scene), set: 1, home: [q.x, q.z], ry: q.ry, h: q.h, r: .42, dy: .1, p: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3(), down: false });
  const setPins = k => quilles.forEach(q => { if (k !== undefined && q.set !== k) return; q.p.set(q.home[0], height(...q.home) + (q.dy || 0), q.home[1]); q.v.set(0, 0, 0); q.w.set(0, 0, 0); q.m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), q.ry); q.m.position.copy(q.p); q.down = false; }); setPins();
  const stars = [[-3, -60.5, 2], [20.2, 37, 4], [...place('perso', -5, -34), 1], [...place('projets', -9, -33), 3], [303, 131, 5], [...place('pro', -9, -32), 6], [...place('moi', 3, -20), 7]].map(([x, z, n]) => { const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ff9d1c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c81e14'; for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const e = n > 1 ? 21 : 0, an = i / (n > 4 ? n - 1 : n) * 6.283, ce = n > 4 && i === n - 1, X = 64 + s * 128 + (ce ? 0 : Math.cos(an) * e), Y = 64 + (ce ? 0 : Math.sin(an) * e); c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = k * .628 - 1.57; c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } c.fill(); } }); const m = mesh(new THREE.SphereGeometry(.62, 32, 20), new THREE.MeshPhysicalMaterial({ map: t, roughness: .08, clearcoat: 1, emissive: '#ff8a10', emissiveIntensity: .45 }), x, 0, z, scene); const y = n === 4 ? 3.7 : 1.1; anims.push(q => { m.position.y = ground(x, z) * (n === 4 ? 0 : 1) + (n === 4 ? height(x, z) : 0) + y + Math.sin(q * 2) * .14; m.rotation.y = q * 1.2; }); return { m, got: false }; });

  // Anneaux au sol devant chaque étape
  const ringM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float a=pow(clamp(1.-vU.y,0.,1.),2.2)*(.55+.2*sin(uTime*2.)); gl_FragColor=vec4(vec3(2.2,.95,.25),a*1.05); }' });
  { const gs = STOPS.filter(q => q.icon !== '⚽').map(q => { const g = new THREE.CylinderGeometry(2.1, 2.1, 1.3, 40, 1, true); g.translate(q.x, height(q.x, q.z) + .66, q.z); return g; }), m = new THREE.Mesh(mergeGeometries(gs), ringM); m.renderOrder = 3; m.frustumCulled = false; scene.add(m); }
  const pastille = STOPS.map(q => { const t = canvasTex(128, 128, c => { c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); c.lineWidth = 7; c.strokeStyle = '#ff7a3d'; c.stroke(); c.font = '62px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.icon, 64, 69); }), o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); o.position.set(q.x, height(q.x, q.z) + (q.icon === '⚽' ? 6 : 3.4), q.z); o.scale.setScalar(1.5); o.userData.y = o.position.y; scene.add(o); return o; });
  // Le champignon de Teemo, quelque part dans l'herbe
  const champi = new THREE.Group(); { const [x, z] = place('perso', -34, -10); champi.position.set(x, height(x, z), z); scene.add(champi); mesh(new THREE.CylinderGeometry(.22, .3, .7, 14), std({ color: '#f6ead2' }), 0, .3, 0, champi); mesh(new THREE.SphereGeometry(.62, 20, 10, 0, 7, 0, 1.6), std({ color: '#8a3fc4', emissive: '#5a1f94', emissiveIntensity: .4 }), 0, .55, 0, champi); }
  // Les portes du chrono et le dragon
  const porte = mesh(new THREE.TorusGeometry(4.2, .22, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, .5) }), 0, 0, 0, scene); porte.visible = false; porte.castShadow = false; const dragon = shenron(scene); let voeu = 0;
  function invoquer() { voeu = .001; toast(L('Les 7 boules de cristal sont réunies. Shenron apparaît au-dessus de la place ! 🐉', 'All 7 Dragon Balls are together. Shenron rises above the square! 🐉')); }
  const sonde = {};

  // ---------- Particules : poussière, éclaboussures, confettis ----------
  const PN = 420, pg = new THREE.BufferGeometry(), pP = new Float32Array(PN * 3), pC = new Float32Array(PN * 4), pS = new Float32Array(PN), parts = Array.from({ length: PN }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pg.setAttribute('aC', new THREE.BufferAttribute(pC, 4)); pg.setAttribute('aS', new THREE.BufferAttribute(pS, 1));
  const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aS*uH/max(.1,-p.z); if(aC.a>1.) gl_PointSize=min(gl_PointSize,uH*.022); }', fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=vC.a>1.?step(d,.4):smoothstep(.5,.08,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a); }' })); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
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
  const read = () => { if (defis.gele) return { gas: 0, turn: 0, boost: false, brake: true }; const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0; return { gas: clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - touch.y, -1, 1), turn: clamp(k('KeyA', 'ArrowLeft') - k('KeyD', 'ArrowRight') - touch.x, -1, 1), boost: !!k('ShiftLeft', 'ShiftRight') || touch.boost, brake: !!k('Space') || touch.brake }; };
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
  const showStop = s => { if (s === stop) return; stop = s; $('card').classList.toggle('on', !!s); if (s) { $('card-icon').textContent = s.icon; $('card-title').textContent = s.title; $('card-text').textContent = s.text; $('card-links').replaceChildren(...(s.links || []).map(([t, h]) => Object.assign(document.createElement('a'), { textContent: t, href: h, target: '_blank', rel: 'noopener' })), ...actions(s)); if (!seen.has(s)) { seen.add(s); $('count').textContent = `${seen.size}/${STOPS.length}`; chime(); suivre(); if (seen.size === STOPS.length) { toast(L('30 sur 30 : tu connais tout mon CV. On discute ?', '30 out of 30: you know my whole CV. Shall we talk?')); confetti(v.pos.x, 6, v.pos.z); } } } };
  $('count').textContent = `0/${STOPS.length}`;
  function respawn() { inPitch(v.pos.x, v.pos.z) ? v.place(0, -20, Math.PI) : v.place(...DEPART[zoneOf(v.pos.x, v.pos.z) || 'place']); first = true; course = null;  balls.forEach(b => { b.p.set(b.home[0], height(...b.home) + b.r, b.home[1]); b.v.set(0, 0, 0); }); setPins(); orbit = tilt = 0; }
  $('reset').addEventListener('click', respawn);
  $('mute').addEventListener('click', () => { muted = !muted; if (audio) audio.out.gain.value = muted ? 0 : .5; $('mute').setAttribute('aria-pressed', muted); $('mute').textContent = muted ? '🔇' : '🔊'; });

  // ---------- Quartiers, carte, chrono ----------
  const zoneOf = (x, z) => { if (Math.hypot(x - PLACE.x, z - PLACE.z) < 26) return 'place'; if (x < 92) return 'sport'; let b = null, m = 40; for (const k in ZONES) { const d = Math.hypot(x - ZONES[k].x, z - ZONES[k].z); if (d < m) { m = d; b = k; } } return b || (z > 112 && x > 155 ? 'contact' : null); };
  let zone = 'place', course = null, best = 0; try { best = +localStorage.getItem('sf-ville-chrono') || 0; } catch (e) { /* stockage bloqué */ }
  const carte = document.createElement('canvas'), CK = 2; carte.width = carte.height = SIZE / CK * 2; { const c = carte.getContext('2d'), n = SIZE; for (let j = 0; j < n; j += CK) for (let i = 0; i < n; i += CK) { const x = i - n / 2 + OX, z = j - n / 2 + OZ, h = height(x, z); if (h < .1) continue; c.fillStyle = isRoad(x, z) ? '#4b4350' : isPath(x, z) ? '#e6cfa4' : h < 1.5 ? '#f3dba6' : h > 8 ? '#ece4d6' : h > 4 ? '#b9b087' : '#93b45c'; c.fillRect(i, j, CK, CK); } c.fillStyle = '#c9785a'; for (const [x, z, a, w, d] of boxes) { c.save(); c.translate(x - OX + n / 2, z - OZ + n / 2); c.rotate(-a); c.fillRect(-w, -d, w * 2, d * 2); c.restore(); } }
  const mini = $('mini'), mc = mini.getContext('2d'); mini.width = mini.height = 260; const mx = x => x - OX + SIZE / 2, mz = z => z - OZ + SIZE / 2;
  function dessiner() { const k = 1.35, w = 260; mc.setTransform(1, 0, 0, 1, 0, 0); mc.fillStyle = '#4fa3b8'; mc.fillRect(0, 0, w, w); mc.setTransform(k, 0, 0, k, w / 2 - mx(v.pos.x) * k, w / 2 - mz(v.pos.z) * k); mc.drawImage(carte, 0, 0); for (const q of STOPS) { mc.fillStyle = seen.has(q) ? '#2f8f6c' : '#ff7a3d'; mc.beginPath(); mc.arc(mx(q.x), mz(q.z), 4, 0, 7); mc.fill(); mc.strokeStyle = '#fff'; mc.lineWidth = 1.4; mc.stroke(); } if (guide.but && !defis.actif) { mc.fillStyle = '#ff5a1f'; mc.beginPath(); mc.arc(mx(guide.but.x), mz(guide.but.z), 7 + Math.sin(T * 5) * 1.5, 0, 7); mc.fill(); mc.lineWidth = 2.5; mc.stroke(); } for (const [x, z, c] of defis.points()) { mc.fillStyle = c; mc.beginPath(); mc.arc(mx(x), mz(z), 5, 0, 7); mc.fill(); mc.strokeStyle = '#14283d'; mc.lineWidth = 1.2; mc.stroke(); } if (course) { const g = GATES[course.i % 9]; mc.fillStyle = '#ffe14a'; mc.beginPath(); mc.arc(mx(g.x), mz(g.z), 7, 0, 7); mc.fill(); } mc.setTransform(1, 0, 0, 1, w / 2, w / 2); mc.rotate(-v.yaw + Math.PI); mc.fillStyle = '#1f9bd8'; mc.strokeStyle = '#fff'; mc.lineWidth = 4; mc.beginPath(); mc.moveTo(0, -17); mc.lineTo(11, 12); mc.lineTo(0, 6); mc.lineTo(-11, 12); mc.closePath(); mc.stroke(); mc.fill(); }
  const plan = $('plan'), ouvrir = o => { plan.classList.toggle('on', o); if (o) { const c = $('grande'), g = c.getContext('2d'); c.width = c.height = SIZE * 2; g.scale(2, 2); g.drawImage(carte, 0, 0); for (const q of STOPS) { g.fillStyle = seen.has(q) ? '#2f8f6c' : '#ff7a3d'; g.beginPath(); g.arc(mx(q.x), mz(q.z), 3.6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke(); } g.fillStyle = '#1f9bd8'; g.beginPath(); g.arc(mx(v.pos.x), mz(v.pos.z), 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); keys.clear(); $('fermer').focus(); } };
  for (const k of ['sport', 'place', ...Object.keys(ZONES)]) { const b = document.createElement('button'), [x, z] = k === 'sport' ? [0, 8] : k === 'place' ? [PLACE.x, PLACE.z] : [ZONES[k].x, ZONES[k].z]; b.type = 'button'; b.textContent = COURTS[k]; b.style.left = mx(x) / SIZE * 100 + '%'; b.style.top = mz(z) / SIZE * 100 + '%'; b.addEventListener('click', () => { ouvrir(false); v.place(...DEPART[k]); first = true; course = null; b.blur(); }); $('lieux').append(b); }
  mini.addEventListener('click', () => ouvrir(true)); $('fermer').addEventListener('click', () => ouvrir(false)); plan.addEventListener('click', e => { if (e.target === plan) ouvrir(false); }); addEventListener('keydown', e => { if (!playing) return; if (e.code === 'KeyC') ouvrir(!plan.classList.contains('on')); if (e.key === 'Escape') ouvrir(false); });
  $('lang').textContent = LANG === 'en' ? 'FR' : 'EN'; $('lang').addEventListener('click', () => { const n = LANG === 'en' ? 'fr' : 'en'; try { localStorage.setItem('sf-lang', n); location.reload(); } catch (e) { location.search = '?lang=' + n; } });
  const sec = t => t.toFixed(2).replace('.', L(',', '.')) + ' s';
  function chrono(dt) {
    const near = (g, r) => Math.hypot(g.x - v.pos.x, g.z - v.pos.z) < r, g0 = GATES[0], along = v.vel.x * g0.tx + v.vel.z * g0.tz;
    if (defis.actif) course = null; else if (!course) { if (near(g0, 4.5) && along > 3) { course = { t: 0, i: 1 }; toast(L('Chrono lancé : un tour du boulevard !', 'Timer started: one lap of the boulevard!')); chime(); } }
    else { course.t += dt; const g = GATES[course.i % 9]; porte.position.set(g.x, 4, g.z); porte.rotation.y = Math.atan2(g.tx, g.tz); porte.rotation.z += dt; if (near(g, 6)) { thud(900, .25); if (++course.i > 9) { const t = course.t, rec = !best || t < best; if (rec) { best = t; try { localStorage.setItem('sf-ville-chrono', t); } catch (e) { /* stockage bloqué */ } confetti(v.pos.x, 6, v.pos.z); } toast(rec ? L(`${sec(t)} : nouveau record !`, `${sec(t)}: new record!`) : L(`${sec(t)}. Ton record : ${sec(best)}`, `${sec(t)}. Your best: ${sec(best)}`)); course = null; chime(); } } if (course && course.t > 120) course = null; }
    porte.visible = !!course; $('chrono').classList.toggle('on', !!course); if (course) $('chrono').textContent = sec(course.t);
    // La vitesse sur la piste
    if (Math.abs(v.pos.z - PISTE.z) < 8 && v.pos.x > PISTE.x0 && v.pos.x < PISTE.x1) sonde.v = Math.max(sonde.v || 0, v.speed); else if (sonde.v) { if (sonde.v > 24) toast(L(`Pointe à ${Math.round(sonde.v * 6)} km/h sur la piste. Presque le décollage. ✈️`, `Top speed ${Math.round(sonde.v * 6)} km/h on the runway. Almost airborne. ✈️`)); sonde.v = 0; }
    // Le champignon
    if (champi.visible && Math.hypot(champi.position.x - v.pos.x, champi.position.z - v.pos.z) < 1.7) { champi.visible = false; v.air = true; v.vy = 15; toast(L('Un champignon de Teemo. Forcément. 🍄', 'A Teemo mushroom. Of course. 🍄')); thud(60, .7); for (let i = 0; i < 40; i++) emit(v.pos.x, v.pos.y + .3, v.pos.z, rr(-5, 5), rr(1, 5), rr(-5, 5), VERT, rr(.8, 2), rr(.6, 1.6)); setTimeout(() => { champi.visible = true; }, 20000); }
    // La fusée décolle quand on arrive
    if (fT < 0) { if (stop && stop.icon === '🚀') { if (!fArm) { fT = 0; fArm = true; } } else fArm = false; }
    const z = zoneOf(v.pos.x, v.pos.z); if (z && z !== zone) { zone = z; if (!defis.actif && !$('toast').classList.contains('on')) toast(NOMS[z]); }
  }
  const VERT = new THREE.Color('#a86be0'); let fT = -1, fArm = false;
  function vol(dt) {
    if (fT < 0) return; fT += dt; const [bx, bz] = fusee.base, r = fusee.fusee, up = fT < 1.6 ? 0 : fT < 9 ? 1.7 * (fT - 1.6) ** 2.1 : fT < 15 ? 1.7 * 7.4 ** 2.1 * (1 - smooth(9, 15, fT)) : 0; r.position.y = up; fusee.flamme.visible = fT < 15; fusee.flamme.scale.y = .8 + rnd() * .5; r.position.x = fT < 2.4 ? rr(-.03, .03) : 0;
    if (up < 45 && fT < 15.2 && !calm) for (let i = 0; i < 2; i++) { const a = rnd() * 6.28; emit(bx + Math.cos(a), Math.max(2.6, 2 + up - 2), bz + Math.sin(a), Math.cos(a) * rr(3, 8), rr(0, 1.5), Math.sin(a) * rr(3, 8), SMOKE, rr(1.6, 3.6), rr(1, 2.2)); } if (fT < 4) shake = Math.max(shake, .3); if (audio) audio.crowd.gain.setTargetAtTime(fT < 5 ? .5 : 0, audio.c.currentTime, .3); if (fT > 15.5) fT = -1;
  }
  let jour = 1; function ciel(dt) {
    if (voeu) { voeu += dt; dragon.g.visible = true; dragon.maj(T, smooth(1, 5, voeu) * (1 - smooth(26, 31, voeu))); if (voeu > 9 && !voeu.dit && !ciel.dit) { ciel.dit = true; toast(L('« Exauce ton vœu. » Un architecte SI ? Accordé. 🐉', '“State your wish.” An IT architect? Granted. 🐉')); } if (voeu > 32) { voeu = 0; dragon.g.visible = false; } }
    const j = voeu && voeu < 28 ? 0 : 1; if (Math.abs(j - jour) > .002) { jour = mix(jour, j, Math.min(1, dt * .9)); renderer.toneMappingExposure = mix(.3, .86, jour); sun.intensity = mix(1.2, 4.6, jour); }
  }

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
    if (Math.abs(lx) > 19.3 && Math.abs(lx) < 22.5 && Math.abs(lz) < 4 && foot.p.y < 5.4) { foot.v.x *= .86; foot.v.z *= .86; if (!goalLock) { goals++; goalLock = 3.6; score(goals, L('BUUUT !', 'GOAL!')); toast(goals === 1 ? L('BUUUT ! Le Vélodrome explose. 💙🤍', 'GOOOAL! The Vélodrome erupts. 💙🤍') : L(`${goals} – 0 pour l’OM. On y croit. 💙🤍`, `${goals} – 0 to Marseille. We believe. 💙🤍`)); $('goals').textContent = goals; confetti(foot.p.x, 4, foot.p.z); confetti(STADE.x, 8, STADE.z); chime(); } }
    if (goalLock) { goalLock = Math.max(0, goalLock - dt); if (!goalLock) { foot.p.set(STADE.x, 9, STADE.z); foot.v.set(0, 0, 0); score(goals); } }
    cheer.value = mix(cheer.value, goalLock ? 1 : inPitch(v.pos.x, v.pos.z) ? .22 : .05, Math.min(1, dt * 4));
    for (const p of quilles) {
      if (Math.abs(p.p.x - v.pos.x) + Math.abs(p.p.z - v.pos.z) > 70) continue;
      const c = carHit(p.p, p.r) || (p.set ? null : balls.map(b => { const dx = p.p.x - b.p.x, dz = p.p.z - b.p.z, d = Math.hypot(dx, dz); return d < b.r + .28 && b.p.y < p.p.y + 2 ? [dx / d, dz / d, b.r + .28 - d, b] : null; }).find(Boolean));
      if (c) { const u = c[3] ? c[3].v : v.vel, k = Math.max(0, u.x * c[0] + u.z * c[1]) + .4; p.p.x += c[0] * c[2]; p.p.z += c[1] * c[2]; if (!p.down || k > 3) { p.v.set(c[0] * k * 1.1 + rr(-1, 1), 2 + k * .32, c[1] * k * 1.1 + rr(-1, 1)); p.w.set(c[1], rr(-.5, .5), -c[0]).multiplyScalar(3 + k * .7); thud(420, .2); } if (!p.down) { p.down = true; if (quilles.every(z => z.set !== p.set || z.down)) { toast(p.set ? L('Échec et mat. Les pièces se remettent en place.', 'Checkmate. The pieces will set themselves up again.') : L('Strike ! Les quilles reviennent toutes seules.', 'Strike! The pins will come back on their own.')); chime(); setTimeout(() => setPins(p.set), 4500); } } }
      if (!p.down) continue;
      p.v.y -= 20 * dt; p.p.addScaledVector(p.v, dt); const w = p.w.length(); if (w > .01) p.m.quaternion.premultiply(q.setFromAxisAngle(ax.copy(p.w).divideScalar(w), w * dt));
      const lie = 1 - Math.abs(ax.copy(UP).applyQuaternion(p.m.quaternion).y), g = ground(p.p.x, p.p.z) + (p.dy || 0) + (p.set ? .34 : .22) * lie;
      if (p.p.y < g) { p.p.y = g; p.v.y = Math.abs(p.v.y) > 2 ? -p.v.y * .35 : 0; const f = Math.exp(-3 * dt); p.v.x *= f; p.v.z *= f; p.w.multiplyScalar(Math.exp((lie > .8 ? -5 : -.8) * dt)); if (lie < .8) { const u = ax.copy(UP).applyQuaternion(p.m.quaternion); p.w.x += u.z * 14 * dt; p.w.z -= u.x * 14 * dt; } }
      p.m.position.copy(p.p);
    }
    for (const s of stars) if (!s.got && Math.hypot(s.m.position.x - v.pos.x, s.m.position.z - v.pos.z) < 2.2 && Math.abs(s.m.position.y - v.pos.y - 1) < 2.6) { s.got = true; s.m.visible = false; const n = stars.filter(x => x.got).length; $('balls').textContent = `${n}/${stars.length}`; n === stars.length ? invoquer() : toast(L(`Boule de cristal ${n} sur 7 🐉`, `Dragon Ball ${n} of 7 🐉`)); confetti(s.m.position.x, s.m.position.y, s.m.position.z); chime(); }
  }

  // ---------- Guidage et défis ----------
  const bloque = (x, z, r) => { const [cs, bs] = pres(x, z); return cs.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r) || bs.some(([a, b, t, w, d]) => { const s = Math.sin(t), c = Math.cos(t), X = x - a, Z = z - b; return Math.hypot(Math.max(0, Math.abs(X * c - Z * s) - w), Math.max(0, Math.abs(X * s + Z * c) - d)) < r; }); };
  const guide = creerGuide(scene, bloque); let guideOn = true;
  // Ordre de la visite : le parcours d'abord, puis la vie perso, et le contact pour finir
  const visite = ['moi', 'pro', 'projets', 'perso', 'sport', 'contact'].flatMap(z => STOPS.filter(q => q.zone === z));
  const prochaine = () => { const i = visite.indexOf(guide.but), l = [...visite.slice(i + 1), ...visite.slice(0, i + 1)]; return l.find(q => !seen.has(q)) || null; };
  const suivre = () => { if (!guide.but || seen.has(guide.but)) { guide.viser(prochaine()); } };
  const deposer = (x, z, yaw) => { v.place(x, z, yaw); first = true; orbit = tilt = 0; course = null; };
  const aller = q => { const [x, z] = guide.pres(q.x, q.z, Math.min(3.4, q.r * .6)); deposer(x, z, Math.hypot(q.x - x, q.z - z) > .8 ? Math.atan2(q.x - x, q.z - z) : ZONES[q.zone] ? ZONES[q.zone].ry + Math.PI : Math.PI); };
  const suivante = () => { if (defis.actif) return; if (guide.but === stop) guide.viser(prochaine()); if (guide.but) aller(guide.but); };
  const defis = creerDefis({ scene, v, L, STOPS, ground, push, emit, confetti, chime, thud, toast, bloque, foot, avion: ctx.avion, deposer, aller, accessible: guide.accessible, pres: guide.pres, voiture: model.body, secouer: k => { shake = Math.max(shake, k); }, buts: () => goals, ballon: (x, z) => { goalLock = 0; foot.p.set(x, height(x, z) + foot.r, z); foot.v.set(0, 0, 0); } });
  function actions(s) {
    const l = [], b = (t, f, c) => { const e = Object.assign(document.createElement('button'), { type: 'button', textContent: t, className: c }); e.addEventListener('click', () => { e.blur(); f(); }); l.push(e); }, d = defis.pour(s);
    if (d) b(L(`🎮 Jouer : ${d.nom}`, `🎮 Play: ${d.nom}`), () => defis.lancer(d.id), 'jouer'); if (seen.size < STOPS.length - (seen.has(s) ? 0 : 1)) b(L('Étape suivante ➜', 'Next stop ➜'), suivante, 'suite'); return l;
  }
  let gT = ''; function guider() {
    const on = guideOn && !defis.actif && !course && !!guide.but; guide.tour(v.pos.x, v.pos.z, T, on && guide.but !== stop); $('guide').classList.toggle('on', on && !stop); $('g-voir').classList.toggle('off', !guideOn);
    if (on) { const t = `${guide.but.icon} ${guide.but.title} · ${Math.round(guide.distance(v.pos.x, v.pos.z) / 5) * 5} m`; if (t !== gT) $('g-texte').textContent = gT = t; }
  }
  $('g-aller').addEventListener('click', e => { e.currentTarget.blur(); suivante(); }); $('g-voir').addEventListener('click', e => { e.currentTarget.blur(); guideOn = !guideOn; toast(guideOn ? L('Guidage activé', 'Guidance on') : L('Guidage coupé : balade libre', 'Guidance off: roam freely')); });
  addEventListener('keydown', e => { if (!playing || defis.actif || e.repeat || e.ctrlKey || e.metaKey) return; if (e.code === 'KeyN') suivante(); if (e.code === 'KeyE' && stop && defis.pour(stop)) defis.lancer(defis.pour(stop).id); if (e.code === 'KeyG') $('g-voir').click(); });
  guide.viser(visite[0]);

  // ---------- Image ----------
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: leger ? 0 : low ? 2 : 4 }), composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  // Un seul pixel invalide (NaN) serait étalé en tache noire par le halo : on les remplace avant
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D tDiffuse;
    float s(float x){ return x > 0. ? (x < 40. ? x : 40.) : 0.; } bool ko(vec3 c){ return any(isnan(c)) || any(isinf(c)); }
    vec3 lire(ivec2 p){ vec3 c = texelFetch(tDiffuse, clamp(p, ivec2(0), textureSize(tDiffuse,0)-1), 0).rgb; return ko(c) ? vec3(0.) : vec3(s(c.r),s(c.g),s(c.b)); }
    void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(tDiffuse, p, 0).rgb; if (ko(c)) c = max(max(lire(p+ivec2(1,0)), lire(p-ivec2(1,0))), max(lire(p+ivec2(0,1)), lire(p-ivec2(0,1)))); gl_FragColor = vec4(s(c.r), s(c.g), s(c.b), 1.); }` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .2, .55, 1.15); composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null }, uV: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,vU).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); c=mix(c,c*c*(3.-2.*c),.22); c+=vec3(.018,.004,-.01)*(1.-l); vec2 p=vU-.5; c*=1.-dot(p,p)*.42; gl_FragColor=vec4(c,1.); }` }));
  function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); pts.material.uniforms.uH.value = h * ratio * .95; }
  addEventListener('resize', () => { ratio = Math.min(ratio, plafond()); resize(); }); resize();
  // Filet de sécurité : si l'image sort noire, on simplifie le rendu par étapes
  const gl = renderer.getContext(); let direct = !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'), noires = 0, palier = 0, vues = 0;
  const rendre = () => { direct ? renderer.render(scene, camera) : composer.render(); };
  function verifier() {
    if (++vues > 40 && vues % 90) return; const w = gl.drawingBufferWidth, b = new Uint8Array(w * 4); let m = 0;
    for (const k of [.3, .75]) { gl.readPixels(0, Math.floor(gl.drawingBufferHeight * k), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); for (let i = 0; i < b.length; i += 4) m = Math.max(m, b[i], b[i + 1], b[i + 2]); }
    if (m > 12) { noires = 0; return; } vues = 0; if (++noires < 3) return; noires = 0;
    if (++palier === 1) { bloom.enabled = false; for (const r of [composer.renderTarget1, composer.renderTarget2]) { r.samples = 0; r.dispose(); } } else if (palier === 2) direct = true; else if (palier === 3) alleger();
  }

  // ---------- Caméra ----------
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), dirV = new THREE.Vector3(); let cyaw = Math.PI, first = true, shake = 0;
  function chase(dt) {
    const sp = v.speed, back = v.f < -1.5; if (orbitT > 0 && !drag) orbitT -= dt; else if (!drag && sp > 2) { orbit *= Math.exp(-2.5 * dt); tilt *= Math.exp(-2.5 * dt); }
    let da = v.yaw - cyaw; da = Math.atan2(Math.sin(da), Math.cos(da)); cyaw += da * Math.min(1, dt * (back ? 1.2 : 3.4));
    const tall = camera.aspect < .8 ? 1.25 : 1, a = cyaw + orbit; let D = (8.2 + sp * .09) * tall; const H = (3.7 + tilt * 9) * tall;
    for (let d = 2; d <= D; d += .4) if (inStand(v.pos.x - Math.sin(a) * d, v.pos.z - Math.cos(a) * d, v.pos.y + H) || mure(v.pos.x - Math.sin(a) * d, v.pos.z - Math.cos(a) * d, v.pos.y + H)) { D = Math.max(3.2, d - .7); break; }
    want.set(v.pos.x - Math.sin(a) * D, v.pos.y + H, v.pos.z - Math.cos(a) * D); want.y = Math.max(want.y, ground(want.x, want.z) + 1.1, 1);
    if (first) { cam.copy(want); look.copy(v.pos); first = false; } cam.lerp(want, Math.min(1, dt * 9)); look.lerp(ax.set(v.pos.x + Math.sin(v.yaw) * 2.2, v.pos.y + 1.45, v.pos.z + Math.cos(v.yaw) * 2.2), Math.min(1, dt * 12));
    camera.position.copy(cam); if (shake > 0 && !calm) { shake -= dt * 2.4; camera.position.x += rr(-1, 1) * shake * .18; camera.position.y += rr(-1, 1) * shake * .18; }
    camera.lookAt(look); const fov = (camera.aspect < .8 ? 62 : 50) + sp * .42; if (Math.abs(fov - camera.fov) > .05) { camera.fov = mix(camera.fov, fov, Math.min(1, dt * 4)); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); const d = camera.position.distanceTo(v.pos); ax.set(v.pos.x, v.pos.y + 1, v.pos.z).project(camera); const H2 = innerHeight * ratio; uVoir.value.set((ax.x * .5 + .5) * innerWidth * ratio, (ax.y * .5 + .5) * H2, H2 * 2.6 / d, d);
  }
  const intro = t => { const k = calm ? 0 : t * .03, a = .62 + Math.sin(k) * .4, R = camera.aspect > 1 ? 118 : 126; camera.position.set(PLACE.x + Math.sin(a) * R, 52 + Math.sin(k * 1.4) * 5, PLACE.z + Math.cos(a) * R); camera.lookAt(PLACE.x - (camera.aspect > 1 ? 26 : 0), 6, PLACE.z - 12); };

  // ---------- Boucle ----------
  const bloc = { x: 0, z: 0, av: 0, ar: 0 }; let eco = false, aRegler = false, nb = 0, last = performance.now(), slow = 0, frames = 0, T = 0, acc = 0;
  function update(dt) {
    T += dt; uTime.value = T; anims.forEach(f => f(T));
    if (playing) {
      const inp = read(); acc = Math.min(acc + dt, .1); while (acc >= 1 / 120) { v.step(1 / 120, inp); objects(1 / 120); acc -= 1 / 120; }
      if (v.landed) { shake = Math.min(.7, v.landed * .045); thud(80, .5); for (let i = 0; i < 16; i++) emit(v.pos.x + rr(-1, 1), v.pos.y + .2, v.pos.z + rr(-1, 1), rr(-4, 4), rr(.5, 2), rr(-4, 4), DUST, rr(.8, 1.6), rr(.5, 1)); v.landed = 0; }
      if (v.hit) { shake = Math.max(shake, Math.min(.6, v.hit * .035)); thud(95, v.hit * .035); v.hit = 0; }
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), off = world.offroad(v.pos.x, v.pos.z);
      if (!v.air && !calm && (v.water ? v.speed > .6 : (off && v.speed > 4) || (v.slip > 3 && v.speed > 4)) && rnd() < dt * 60) for (const k of [-.75, .75]) { const x = v.pos.x - s * 1.2 + c * k, z = v.pos.z - c * 1.2 - s * k; v.water ? emit(x, .1, z, rr(-1.5, 1.5), rr(1.5, 3.5), rr(-1.5, 1.5), SPRAY, rr(.4, .9), .6) : emit(x, v.pos.y + .2, z, v.vel.x * .12 + rr(-.6, .6), rr(.4, 1.3), v.vel.z * .12 + rr(-.6, .6), off ? DUST : SMOKE, rr(.7, 1.5), rr(.5, 1.1)); }
      if (v.pos.y < -1.7) { toast(L('Bon. Pour la natation, on repassera. 🏊', 'Right. Swimming can wait. 🏊')); v.place(...(v.pos.x < 92 ? [-4, 53, -Math.PI / 2] : DEPART[zoneOf(v.pos.x, v.pos.z) || 'place'])); first = true; course = null; }
      showStop(defis.actif ? null : STOPS.find(q => Math.hypot(q.x - v.pos.x, q.z - v.pos.z) < q.r) || null); defis.tour(dt); guider();
      if (audio) { const n = audio.c.currentTime, r = 48 + Math.abs(v.f || 0) * 5.2 + (inp.gas ? 14 : 0); audio.o.frequency.setTargetAtTime(r, n, .06); audio.o2.frequency.setTargetAtTime(r / 2, n, .06); audio.lp.frequency.setTargetAtTime(260 + v.speed * 38 + Math.abs(inp.gas) * 200, n, .08); audio.eg.gain.setTargetAtTime(.05 + Math.abs(inp.gas) * .05, n, .1); audio.crowd.gain.setTargetAtTime(cheer.value * .2, n, .2); audio.skid.gain.setTargetAtTime(!v.air && v.slip > 4 ? .05 : 0, n, .05); }
      // Coincée malgré la marche avant et la marche arrière : on la replace
      if (Math.hypot(v.pos.x - bloc.x, v.pos.z - bloc.z) > 1.5) Object.assign(bloc, { x: v.pos.x, z: v.pos.z, av: 0, ar: 0 }); else if (inp.gas > 0) bloc.av += dt; else if (inp.gas < 0) bloc.ar += dt;
      if (bloc.av > 1.2 && bloc.ar > 1.2) { v.place(...DEPART[zoneOf(v.pos.x, v.pos.z) || 'place']); first = true; course = null; toast(L('Voiture dégagée !', 'Car freed!')); }
      chrono(dt); if (++nb % 3 === 0) dessiner(); chase(dt);
    } else intro(T);
    pastille.forEach((o, i) => { const d = o.position.distanceTo(camera.position); o.visible = playing && d < 120 && stop !== STOPS[i]; o.position.y = o.userData.y + Math.sin(T * 2 + i) * .15; o.scale.setScalar(guide.but === STOPS[i] ? 2.6 : 1.5); if (defis.actif) o.visible = false; o.material.opacity = (seen.has(STOPS[i]) ? .4 : 1) * clamp((120 - d) / 25); });
    vol(dt); ciel(dt); ctx.vivants(dt, playing ? v.pos : null); if (nb % 10 === 0 || !playing) trier(camera.position);
    parts.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.v.y -= (p.solid ? 12 : 1.2) * dt; if (p.solid) p.v.multiplyScalar(Math.exp(-1.4 * dt)); p.p.addScaledVector(p.v, dt); const k = clamp(p.l / p.L); pP.set([p.p.x, p.p.y, p.p.z], i * 3); pC.set([p.c.r, p.c.g, p.c.b, p.solid ? 2 : k * .42], i * 4); pS[i] = p.solid ? p.s * (k > .15 ? 1 : k / .15) : p.s * (1.7 - k); } else pS[i] = 0; });
    for (const n of ['position', 'aC', 'aS']) pg.attributes[n].needsUpdate = true;
    const f = playing ? v.pos : ax.set(PLACE.x, 0, PLACE.z); camera.getWorldDirection(dirV); dirV.y = 0; dirV.normalize(); moveGrass(playing ? f : ax.set(camera.position.x, 0, camera.position.z).addScaledVector(dirV, 16).clone(), dirV, eco);
    const cx = (playing ? f.x : PLACE.x) + dirV.x * S * .35, cz = (playing ? f.z : PLACE.z) + dirV.z * S * .35, sn = S * 2 / sun.shadow.mapSize.x * 8; sun.target.position.set(Math.round(cx / sn) * sn, 2, Math.round(cz / sn) * sn); sun.position.copy(sun.target.position).addScaledVector(SUN, 120);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (aRegler) { aRegler = false; resize(); } // avant de dessiner : redimensionner efface l'image
    if (eco && nb % 2) renderer.shadowMap.needsUpdate = true; const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; update(dt); rendre(); verifier();
    // Si l'appareil peine, on baisse la définition par paliers
    if (raw < .5 && ++frames > 40) { slow = mix(slow, raw, .06); if (slow > .027 && ratio <= .7 && !eco) { eco = true; renderer.shadowMap.autoUpdate = false; slow = 0; } if (slow > .027 && ratio > .7) { ratio = Math.max(.7, ratio * .85); frames = 0; slow = 0; if (ratio < 1) bloom.enabled = false; aRegler = true; } }
  }
  await step(96); update(.016); renderer.compile(scene, camera); rendre(); await step(100);
  document.body.classList.add('ready'); $('go').disabled = false; $('go').textContent = L('Prendre le volant', 'Take the wheel');
  $('go').addEventListener('click', () => { if (playing) return; playing = true; first = true; document.body.classList.add('play'); startAudio(); cv.focus(); $('go').blur(); setTimeout(() => $('help').classList.add('gone'), 14000); });
  if (location.hash === '#essai') window.__jeu = { defis, guide, seen, aller, suivante, bloque, v, foot, update, render: rendre, verifier, composer, bloom, get palier() { return palier; }, get direct() { return direct; }, camera, keys, start: () => { playing = true; first = true; document.body.classList.add('play'); }, get goals() { return goals; }, quilles, stars, info: renderer.info, soude, mure, DEPART, GATES, zoneOf, champi, ouvrir, invoquer, renderer, scene, get course() { return course; }, get best() { return best; }, circles, boxes, ground, STOPS, chase, free: f => { playing = false; } };
  else requestAnimationFrame(t => { last = t; frame(t); });
})().catch(e => { console.error(e); document.body.classList.add('fail'); });
