// Les bâtiments et objets du quartier : stade, dojo, rugby, plage, phare, cabanons
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, rr, mix, clamp, height, uTime, STADE, PHARE, routeCurve } from './nature.js';

export const FONT = '"Space Grotesk", sans-serif';
export const std = o => new THREE.MeshStandardMaterial({ roughness: .75, ...o });
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const mesh = (g, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent?.add(o); return o; };
export const box = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
export const group = (scene, x, z, ry = 0, y = height(x, z)) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
export const tube = (pts, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8);
export const C = { blanc: '#fbf6ec', bleu: '#2ba6e0', marine: '#123a63', bois: '#8a5a37', tuile: '#c8623c', nuit: '#1a1c2b' };
export const M = { blanc: std({ color: C.blanc }), bleu: std({ color: C.bleu }), marine: std({ color: C.marine }), bois: std({ color: C.bois }), sombre: std({ color: '#33333d', roughness: .5 }), metal: std({ color: '#c9ccd2', metalness: .8, roughness: .3 }), pierre: std({ color: '#d9c9ae', roughness: .95 }), rouge: std({ color: '#d23c2a', roughness: .55 }), beton: std({ color: '#d8d0c4', roughness: .9 }) };

// ---------- Le stade ----------
const sgn = Math.sign, ell = (t, a, b, n = .72) => { const c = Math.cos(t), s = Math.sin(t); return [a * sgn(c) * Math.abs(c) ** n, b * sgn(s) * Math.abs(s) ** n]; };
export const PORTE = 5.2; // demi-largeur de l'entrée, au sud
const inGate = (x, z) => z > 0 && Math.abs(x) < PORTE;
const rho = (x, z, a, b) => Math.abs(x / a) ** (2 / .72) + Math.abs(z / b) ** (2 / .72);
export function inStand(x, z, y) { x -= STADE.x; z -= STADE.z; return y < 15 && !inGate(x, z) && rho(x, z, STADE.a - .6, STADE.b - .6) > 1 && rho(x, z, STADE.A + 1, STADE.B + 1) < 1; }
export const inPitch = (x, z) => rho(x - STADE.x, z - STADE.z, STADE.a, STADE.b) < 1;

export function stade(scene, ctx) {
  const { a, b, A, B } = STADE, g = group(scene, STADE.x, STADE.z, 0, 2), SEG = 160, TIERS = 11;
  const grid = (rows, f, skip) => { // surface réglée le long de l'anneau
    const P = [], U = [], I = [];
    for (let i = 0; i <= SEG; i++) for (let k = 0; k < rows; k++) { const [x, y, z] = f(i / SEG * Math.PI * 2, k); P.push(x, y, z); U.push(i / SEG * 40, k / (rows - 1)); }
    for (let i = 0; i < SEG; i++) for (let k = 0; k < rows - 1; k++) { const p = i * rows + k; if (skip && skip((i + .5) / SEG * Math.PI * 2)) continue; I.push(p, p + 1, p + rows, p + 1, p + rows + 1, p + rows); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); return q;
  };
  const gap = t => { const [x, z] = ell(t, a, b); return inGate(x, z) || inGate(...ell(t, A, B)); };
  const prof = k => { const s = Math.floor(k / 2), up = k % 2; return [mix(0, .92, s / TIERS), 1.1 + (s + up) * .82]; }; // marches
  // Tribunes
  const stands = grid(TIERS * 2 + 1, (t, k) => { const [f, y] = prof(k), [x, z] = ell(t, mix(a, A, f), mix(b, B, f)); return [x, y, z]; }, gap).toNonIndexed(); stands.computeVertexNormals();
  mesh(stands, std({ color: '#bcd8ea', side: THREE.DoubleSide, roughness: .85 }), 0, 0, 0, g);
  const top = prof(TIERS * 2)[1];
  // Façade à arches, mur d'enceinte de la pelouse
  const fac = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#f3ebdd'; c.fillRect(0, 0, w, h); c.fillStyle = C.bleu; c.fillRect(0, 26, w, 34);
    for (const [y, H, col] of [[118, 130, '#5d7f99'], [300, 212, '#35465c']]) { c.fillStyle = '#d5c8b2'; c.beginPath(); c.roundRect(38, y - 8, 180, H + 20, [96, 96, 0, 0]); c.fill(); c.fillStyle = col; c.beginPath(); c.roundRect(52, y, 152, H + 12, [80, 80, 0, 0]); c.fill(); }
    const gr = c.createLinearGradient(0, 300, 0, 512); gr.addColorStop(0, 'rgba(255,190,110,0)'); gr.addColorStop(1, 'rgba(255,190,110,.55)'); c.fillStyle = gr; c.beginPath(); c.roundRect(52, 300, 152, 224, [80, 80, 0, 0]); c.fill();
  }); fac.wrapS = THREE.RepeatWrapping;
  const wall = grid(2, (t, k) => { const [x, z] = ell(t, A, B); return [x, k ? top : -.6, z]; }, gap); wall.computeVertexNormals();
  mesh(wall, std({ map: fac, side: THREE.DoubleSide }), 0, 0, 0, g);
  const ads = canvasTex(2048, 64, (c, w, h) => { const t = ['DROIT AU BUT', 'SAMUEL FERNANDES', 'ALLEZ L’OM', 'AWS · SÉCURITÉ · CLOUD']; t.forEach((s, i) => { c.fillStyle = i % 2 ? C.blanc : C.bleu; c.fillRect(i * w / 4, 0, w / 4, h); c.fillStyle = i % 2 ? C.marine : '#fff'; c.font = `700 36px ${FONT}`; c.textAlign = 'center'; c.fillText(s, (i + .5) * w / 4, 45); }); }); ads.wrapS = THREE.RepeatWrapping; ads.repeat.x = .125;
  const rail = grid(2, (t, k) => { const [x, z] = ell(t, a - .05, b - .05); return [x, k * 1.15, z]; }, gap); rail.computeVertexNormals();
  mesh(rail, std({ map: ads, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: ads, emissiveIntensity: .25 }), 0, 0, 0, g);
  // Les deux flancs de l'entrée
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(), z0 = b * .985, z1 = B * .99; sh.moveTo(z0, -.6);
    for (let k = 0; k <= TIERS * 2; k++) { const [f, y] = prof(k); sh.lineTo(mix(z0, z1, f / .92), y); }
    sh.lineTo(z1, -.6); const q = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }); q.rotateY(-Math.PI / 2);
    mesh(q, M.blanc, s > 0 ? PORTE + 1.7 : -PORTE - .1, 0, 0, g);
    mesh(box(.12, .9, z1 - z0), M.bleu, s * (PORTE + .05), 1.6, (z0 + z1) / 2, g);
  }
  // La grande vague blanche du toit
  const wave = t => Math.sin(t * 5 + .6) * .9 + Math.sin(t * 2 + 1.2) * 1.3;
  const roofAt = (t, k, n) => { const f = k / n, [x, z] = ell(t, mix(A + 2.4, a + 5, f), mix(B + 2.4, b + 4.6, f), .8); return [x, top + 2 + wave(t) * mix(.75, 1.15, f) + Math.sin(f * Math.PI * .62) * 3.6, z]; };
  const roof = grid(11, (t, k) => roofAt(t, k, 10)); roof.computeVertexNormals();
  const roofTex = canvasTex(128, 16, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d5cfc6'; c.fillRect(0, 0, 5, h); c.fillStyle = '#eee6da'; c.fillRect(64, 0, 3, h); }); roofTex.wrapS = THREE.RepeatWrapping;
  mesh(roof, std({ map: roofTex, side: THREE.DoubleSide, roughness: .5, emissive: '#ffe2bd', emissiveIntensity: .07 }), 0, 0, 0, g);
  const rim = [], beams = [];
  for (const k of [0, 10]) { const pts = []; for (let i = 0; i < 120; i++) pts.push(new THREE.Vector3(...roofAt(i / 120 * Math.PI * 2, k, 10))); rim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 300, .17, 6)); }
  for (let i = 0; i < 40; i++) {
    const t = i / 40 * Math.PI * 2, [x, y, z] = roofAt(t, 1, 10), [X, Y, Z] = roofAt(t, 9, 10); if (gap(t)) continue;
    beams.push(tube([[x * .985, top - .4, z * .985], [x * .99, y - .1, z * .99]], .13, 1), tube([[x * .97, top - .2, z * .97], [mix(x, X, .55), mix(y, Y, .55) - .1, mix(z, Z, .55)]], .08, 1));
  }
  mesh(mergeGeometries(rim), M.metal, 0, 0, 0, g); mesh(mergeGeometries(beams), M.blanc, 0, 0, 0, g);
  // Pelouse
  const gazon = canvasTex(1536, 1024, (c, w, h) => {
    const m = w / 52, X = v => w / 2 + v * m, Z = v => h / 2 + v * m;
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#4f9a35' : '#66b045'; c.fillRect(i * w / 20, 0, w / 20 + 1, h); }
    for (let i = 0; i < 26000; i++) { c.fillStyle = rnd() < .5 ? 'rgba(20,60,10,.10)' : 'rgba(220,240,120,.10)'; c.fillRect(rnd() * w, rnd() * h, 2, 5); }
    c.strokeStyle = 'rgba(255,255,250,.92)'; c.lineWidth = .16 * m; const R = (x0, z0, x1, z1) => c.strokeRect(X(x0), Z(z0), (x1 - x0) * m, (z1 - z0) * m);
    R(-19, -12, 19, 12); R(-19, -7, -13, 7); R(13, -7, 19, 7); R(-19, -4.4, -17, 4.4); R(17, -4.4, 19, 4.4);
    c.beginPath(); c.moveTo(X(0), Z(-12)); c.lineTo(X(0), Z(12)); c.stroke(); c.beginPath(); c.arc(X(0), Z(0), 4 * m, 0, 7); c.stroke();
  });
  const disc = new THREE.Shape(); for (let i = 0; i <= 90; i++) { const [x, z] = ell(i / 90 * Math.PI * 2, a, b); i ? disc.lineTo(x, z) : disc.moveTo(x, z); }
  const pg = new THREE.ShapeGeometry(disc), pp = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) / 52 + .5, .5 + pp.getY(i) / (52 / 1.5)); pg.rotateX(-Math.PI / 2);
  mesh(pg, std({ map: gazon, roughness: 1, envMapIntensity: .3 }), 0, .06, 0, g).castShadow = false;
  // Buts
  const filet = canvasTex(128, 128, (c, w) => { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; for (let i = 0; i <= w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }); filet.wrapS = filet.wrapT = THREE.RepeatWrapping; filet.repeat.set(2, 1);
  const net = new THREE.MeshStandardMaterial({ map: filet, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .8 });
  for (const s of [-1, 1]) {
    const b0 = new THREE.Group(); b0.position.x = s * 19; b0.rotation.y = s > 0 ? 0 : Math.PI; g.add(b0);
    for (const z of [-4.2, 4.2]) mesh(cyl(.13, .13, 3.4, 12), M.blanc, 0, 1.7, z, b0);
    const bar = mesh(cyl(.13, .13, 8.6, 12), M.blanc, 0, 3.4, 0, b0); bar.rotation.x = Math.PI / 2;
    for (const [w, h, x, y, z, rx, ry] of [[8.4, 3.4, 2.2, 1.7, 0, 0, Math.PI / 2], [2.2, 8.4, 1.1, 3.38, 0, Math.PI / 2, 0], [2.2, 3.4, 1.1, 1.7, 4.2, 0, 0], [2.2, 3.4, 1.1, 1.7, -4.2, 0, 0]]) { const n = mesh(new THREE.PlaneGeometry(w, h), net, x, y, z, b0); n.rotation.set(rx, ry, 0); n.castShadow = false; }
  }
  // Le public
  const seats = [];
  for (let s = 0; s < TIERS; s++) { const f = (s + .55) / TIERS * .92, n = Math.round(mix(125, 185, s / TIERS)); for (let i = 0; i < n; i++) { const t = (i + rr(-.25, .25)) / n * Math.PI * 2; if (gap(t) || rnd() < .08) continue; const [x, z] = ell(t, mix(a, A, f), mix(b, B, f)); if (Math.abs(x) < PORTE + 2 && z > 0) continue; seats.push([x, 1.92 + s * .82, z, t]); } }
  const cheer = { value: 0 };
  const crowdMat = col => { const m = std({ color: col, roughness: .9 }); m.onBeforeCompile = q => { q.uniforms.uTime = uTime; q.uniforms.uCheer = cheer; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uCheer;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x*3.1 + instanceMatrix[3].z*1.7; transformed.y += abs(sin(uTime*(6.+fract(ph)*3.)+ph))*(.04+uCheer*.55);'); }; return m; };
  const bodyG = new THREE.CapsuleGeometry(.24, .34, 2, 6), headG = new THREE.IcosahedronGeometry(.17, 1);
  const bodies = new THREE.InstancedMesh(bodyG, crowdMat('#fff'), seats.length), heads = new THREE.InstancedMesh(headG, crowdMat('#fff'), seats.length), o = new THREE.Object3D(), col = new THREE.Color();
  const kit = ['#f7f5ee', '#f7f5ee', '#2ba6e0', '#2ba6e0', '#7fcbee', '#123a63', '#f2b134'], skin = ['#e8b48c', '#c98a5e', '#8d5a3a', '#f0c7a2'];
  seats.forEach(([x, y, z, t], i) => { o.position.set(x, y + .4, z); o.rotation.y = -t; o.scale.setScalar(1.35); o.updateMatrix(); bodies.setMatrixAt(i, o.matrix); bodies.setColorAt(i, col.set(kit[Math.floor(rnd() * kit.length)])); o.position.y = y + 1.12; o.updateMatrix(); heads.setMatrixAt(i, o.matrix); heads.setColorAt(i, col.set(skin[i % 4])); });
  bodies.receiveShadow = heads.receiveShadow = true; g.add(bodies, heads);
  // Écran géant, projecteurs, drapeaux
  const sc = document.createElement('canvas'); sc.width = 768; sc.height = 288; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  const score = (n, msg) => { const c = sc.getContext('2d'); c.fillStyle = '#071626'; c.fillRect(0, 0, 768, 288); c.fillStyle = C.bleu; c.fillRect(0, 0, 768, 14); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `700 54px ${FONT}`; c.fillText(msg || 'OM · Vélodrome', 384, 92); c.font = `700 130px ${FONT}`; c.fillStyle = '#ffd37a'; c.fillText(`${n} – 0`, 384, 228); st.needsUpdate = true; };
  score(0); document.fonts?.ready.then(() => score(0));
  const ecran = new THREE.Group(); ecran.position.set(0, top + .6, -b - 5.4); ecran.rotation.x = .12; g.add(ecran);
  mesh(box(12.6, 4.9, .5, .15), M.sombre, 0, 0, -.3, ecran); mesh(new THREE.PlaneGeometry(12, 4.5), new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 0, 0, ecran).castShadow = false;
  const flags = [];
  for (let i = 0; i < 14; i++) {
    const t = (i + .5) / 14 * Math.PI * 2, [x, y, z] = roofAt(t, 0, 10); mesh(cyl(.06, .06, 4, 6), M.metal, x, y + 1.9, z, g);
    const fg = new THREE.PlaneGeometry(2.6, 1.5, 10, 1); fg.translate(1.3, 0, 0); const f = mesh(fg, std({ color: i % 2 ? C.bleu : '#fff', side: THREE.DoubleSide }), x, y + 3.1, z, g); f.rotation.y = .4; f.userData.live = true; flags.push(f);
  }
  ctx.anims.push(t => flags.forEach((f, k) => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.6 - t * 6 + k) * .16 * p.getX(i)); p.needsUpdate = true; f.geometry.computeVertexNormals(); }));
  // Collisions : le bord de la pelouse, la façade, les flancs, les poteaux
  for (const [ra, rb, n] of [[a, b, 110], [A, B, 150]]) for (let i = 0; i < n; i++) { const [x, z] = ell((i + .5) / n * Math.PI * 2, ra + .5, rb + .5); if (!(z > 0 && Math.abs(x) < PORTE + .8)) ctx.collide(x + STADE.x, z + STADE.z, 1); }
  for (const s of [-1, 1]) for (let z = b - 1; z <= B; z += 1.2) ctx.collide(STADE.x + s * (PORTE + .9), STADE.z + z, .9);
  for (const sx of [-1, 1]) for (const z of [-4.2, 4.2]) ctx.collide(STADE.x + sx * 19, STADE.z + z, .2);
  return { cheer, score };
}

// ---------- Le dojo ----------
function toitJaponais(w, d, h, eave) {
  const N = 14, S = 40, P = [], U = [], I = [];
  for (let k = 0; k <= N; k++) for (let i = 0; i <= S; i++) {
    const f = k / N, a = i / S * 4, side = Math.min(3, Math.floor(a)), u = (a - side) * 2 - 1, [x, z] = [[u, 1], [1, -u], [-u, -1], [-1, u]][side];
    const X = mix(w / 2 + eave, w * .28, f), Z = mix(d / 2 + eave, .12, f); P.push(x * X, h * f ** 1.55 + Math.abs(u) ** 5 * (1 - f) ** 2 * .75, z * Z); U.push(a * 9, f * 3);
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < S; i++) { const p = k * (S + 1) + i; I.push(p, p + 1, p + S + 1, p + 1, p + S + 2, p + S + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
export function judoka(belt, skin) {
  const g = new THREE.Group(), gi = std({ color: '#fdfaf2', roughness: .9 });
  for (const s of [-1, 1]) { const l = mesh(new THREE.CapsuleGeometry(.17, .6, 4, 10), gi, s * .24, .45, 0, g); l.rotation.z = s * .16; const a = mesh(new THREE.CapsuleGeometry(.13, .5, 4, 10), gi, s * .5, 1.36, .24, g); a.rotation.set(-1, 0, s * .5); mesh(new THREE.SphereGeometry(.12, 12, 8), std({ color: skin }), s * .57, 1.52, .58, g); }
  mesh(new THREE.CapsuleGeometry(.33, .5, 6, 16), gi, 0, 1.22, 0, g).scale.z = .75; mesh(new THREE.TorusGeometry(.33, .065, 8, 24), std({ color: belt }), 0, .98, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.SphereGeometry(.27, 20, 16), std({ color: skin }), 0, 1.98, 0, g); mesh(new THREE.SphereGeometry(.285, 20, 12, 0, 7, 0, 1.45), std({ color: '#241a18' }), 0, 2.02, -.03, g).rotation.x = -.25;
  return g;
}
export function dojo(scene, ctx) {
  const g = group(scene, -73, 19, Math.PI / 2), wood = std({ color: '#6b3f28', roughness: .6 }), W = 11, D = 8;
  mesh(box(W + 3.4, 1.4, D + 3.4, .12), M.pierre, 0, 0, 0, g); mesh(box(W + 1.8, .22, D + 1.8), wood, 0, .8, 0, g);
  const shoji = canvasTex(1024, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffe9bf'); q.addColorStop(1, '#ffc27a'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#5a3422'; for (let i = 0; i <= 24; i++) c.fillRect(i * w / 24 - 2, 0, i % 4 ? 4 : 13, h); for (const y of [0, 62, 124, 186, 244]) c.fillRect(0, y, w, y % 244 ? 4 : 12); });
  mesh(new THREE.BoxGeometry(W, 3.2, D), std({ map: shoji, emissive: '#fff', emissiveMap: shoji, emissiveIntensity: .75 }), 0, 2.5, 0, g);
  for (const x of [-1, -.34, .34, 1]) for (const z of [-1, 1]) mesh(cyl(.17, .19, 3.4, 12), wood, x * (W / 2 + .5), 2.5, z * (D / 2 + .5), g);
  const tuiles = canvasTex(64, 64, (c, w) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#242b3a'); q.addColorStop(.5, '#66758c'); q.addColorStop(1, '#242b3a'); c.fillStyle = q; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(10,14,24,.55)'; c.fillRect(0, 54, w, 7); }); tuiles.wrapS = tuiles.wrapT = THREE.RepeatWrapping; tuiles.repeat.set(1.6, 2.5);
  const tm = std({ map: tuiles, side: THREE.DoubleSide, roughness: .45 });
  mesh(toitJaponais(W, D, 3.1, 2.2), tm, 0, 4.1, 0, g); mesh(box(W * .62, .5, .55, .1), std({ color: '#39445a' }), 0, 7.25, 0, g);
  for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(.3, .9, 8), std({ color: '#e0a83e', metalness: .7, roughness: .3 }), s * W * .31, 7.75, 0, g);
  const pan = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#2a1a14'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdc9a'; c.font = `700 62px ${FONT}`; c.textAlign = 'center'; c.fillText('柔術 · DOJO', w / 2, 86); });
  mesh(new THREE.BoxGeometry(4, 1, .16), std({ map: pan, emissive: '#fff', emissiveMap: pan, emissiveIntensity: .5 }), 0, 4.15, D / 2 + 1.4, g);
  for (let i = 0; i < 3; i++) mesh(box(3.6, .3, .6), M.pierre, 0, .1 + i * .22 - .1, D / 2 + 3.2 - i * .5, g);
  // Tatami dehors, deux combattants
  const tat = canvasTex(256, 256, c => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i === 0 || j === 0 || i === 3 || j === 3) ? '#c9412f' : '#2f8f7c'; c.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); } });
  mesh(box(6.4, .3, 6.4), std({ map: tat }), 8, .12, D / 2 + 6.4, g); const duo = new THREE.Group(); duo.position.set(8, .28, D / 2 + 6.4); g.add(duo);
  const j1 = judoka('#2458d6', '#d9a077'), j2 = judoka('#7a45c9', '#8d5a3a'); j1.position.z = -.75; j2.position.z = .75; j2.rotation.y = Math.PI; duo.add(j1, j2); duo.userData.live = true;
  ctx.anims.push(t => { duo.rotation.y = t * .35; j1.rotation.z = Math.sin(t * 2.1) * .1; j2.rotation.z = Math.sin(t * 2.1 + .5) * .1; j1.position.y = Math.abs(Math.sin(t * 3)) * .06; });
  // Torii et lanternes
  const T = new THREE.Group(); T.position.set(0, 0, D / 2 + 8); g.add(T);
  for (const s of [-1, 1]) { mesh(cyl(.27, .36, 6.2, 20), M.rouge, s * 3.1, 2.8, 0, T).rotation.z = s * .035; mesh(cyl(.5, .55, .6, 20), M.sombre, s * 3.2, .1, 0, T); }
  mesh(box(7.2, .42, .36), M.rouge, 0, 4.7, 0, T); mesh(box(.5, .8, .3), M.sombre, 0, 5.25, 0, T);
  const lint = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-4.7, .55); s.quadraticCurveTo(0, -.2, 4.7, .55); s.lineTo(4.95, 1.15); s.quadraticCurveTo(0, .4, -4.95, 1.15); return s; })(), { depth: .7, bevelSize: .05, bevelThickness: .05 });
  mesh(lint, M.rouge, 0, 5.55, -.35, T); mesh(lint, M.sombre, 0, 6.08, -.35, T).scale.set(1.03, .4, 1.1);
  const lan = std({ color: '#ff8d4d', emissive: '#ff7a2e', emissiveIntensity: 2.2 }), lans = [];
  for (const [x, y, z] of [[-1.9, 4.05, D / 2 + 8], [1.9, 4.05, D / 2 + 8], [-5.6, 3.3, D / 2 + 1.9], [5.6, 3.3, D / 2 + 1.9]]) { const l = new THREE.Group(); l.position.set(x, y, z); g.add(l); mesh(new THREE.SphereGeometry(.36, 16, 12), lan, 0, -.35, 0, l).scale.y = 1.25; mesh(cyl(.17, .17, .1), M.sombre, 0, .1, 0, l); mesh(cyl(.17, .17, .1), M.sombre, 0, -.8, 0, l); l.userData.live = true; lans.push(l); }
  ctx.anims.push(t => lans.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.6 + i) * .09; }));
  const lp = new THREE.PointLight('#ff9d55', 60, 18); lp.position.set(0, 3, D / 2 + 3); g.add(lp);
  const w = (x, z) => new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); g.updateMatrixWorld(true);
  for (let x = -7; x <= 7; x += 1.55) for (let z = -5.5; z <= 5.5; z += 1.55) if (Math.abs(x) > 5.4 || Math.abs(z) > 3.9) { const p = w(x, z); ctx.collide(p.x, p.z, .95); }
  for (const s of [-3.2, 3.2]) { const p = w(s, D / 2 + 8); ctx.collide(p.x, p.z, .5); } { const p = w(8, D / 2 + 6.4); ctx.collide(p.x, p.z, 3.6); }
}

// ---------- Rugby, phare, cabanons, plage ----------
export function rugby(scene, ctx, x, z) {
  const g = group(scene, x, z);
  for (const s of [-1, 1]) { mesh(cyl(.15, .17, 9, 14), M.blanc, s * 2.7, 4.4, 0, g); mesh(cyl(.4, .4, 1.9, 18), M.bleu, s * 2.7, .95, 0, g); ctx.collide(x + s * 2.7, z, .45); }
  mesh(cyl(.13, .13, 5.4, 12), M.blanc, 0, 3.2, 0, g).rotation.z = Math.PI / 2;
}
export function phare(scene, ctx) {
  const g = group(scene, PHARE.x, PHARE.z), stripe = canvasTex(8, 256, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8402c'; c.fillRect(0, 42, w, 44); c.fillRect(0, 138, w, 44); });
  mesh(cyl(3.4, 4, 1.6, 28), M.pierre, 0, .3, 0, g);
  mesh(new THREE.LatheGeometry([[2.1, 0], [1.75, 3], [1.45, 7], [1.25, 11.5]].map(p => new THREE.Vector2(...p)), 32), std({ map: stripe }), 0, 1, 0, g);
  mesh(cyl(1.9, 1.5, .4, 28), M.sombre, 0, 12.6, 0, g); mesh(new THREE.TorusGeometry(1.8, .05, 6, 32), M.sombre, 0, 13.5, 0, g).rotation.x = Math.PI / 2;
  mesh(cyl(.95, .95, 1.7, 12, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.7, 1.3) }), 0, 13.7, 0, g).castShadow = false; mesh(new THREE.ConeGeometry(1.4, 1.3, 20), std({ color: '#d8402c' }), 0, 15.2, 0, g); mesh(new THREE.SphereGeometry(.2), M.metal, 0, 16, 0, g);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ gl_FragColor=vec4(vec3(1.,.75,.42)*pow(clamp(vU.y,0.,1.),2.5)*.3,1.); }' });
  const beam = new THREE.Group(); beam.userData.live = true; beam.position.y = 13.7; g.add(beam); for (const s of [-1, 1]) { const q = new THREE.CylinderGeometry(.4, 4.5, 45, 24, 1, true); q.translate(0, -22.5, 0); q.rotateZ(s * Math.PI / 2); beam.add(new THREE.Mesh(q, bm)); }
  ctx.anims.push(t => { beam.rotation.y = t * .5; }); ctx.collide(PHARE.x, PHARE.z, 4);
}
export function cabanon(scene, ctx, x, z, ry, wall, volet, w = 5.4) {
  const g = group(scene, x, z, ry), d = 4.6, h = 3.3, wm = std({ color: wall, roughness: .95 }), vm = std({ color: volet });
  mesh(box(w, h + 1, d, .05), wm, 0, h / 2 - .5, 0, g);
  const pig = new THREE.Shape(); pig.moveTo(-d / 2, 0); pig.lineTo(d / 2, 0); pig.lineTo(0, 1.5); const pg = new THREE.ExtrudeGeometry(pig, { depth: w - .02, bevelEnabled: false }); pg.rotateY(Math.PI / 2); mesh(pg, wm, -w / 2 + .01, h, 0, g);
  const tx = canvasTex(64, 64, c => { const q = c.createLinearGradient(0, 0, 64, 0); q.addColorStop(0, '#8e3d22'); q.addColorStop(.5, '#e2855a'); q.addColorStop(1, '#8e3d22'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(80,25,10,.45)'; c.fillRect(0, 56, 64, 8); }); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(16, 6);
  const L = Math.hypot(d / 2 + .45, 1.8); for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(w + .7, .16, L), std({ map: tx, roughness: .85 }), 0, h + .68, s * (d / 4 + .16), g); r.rotation.x = s * .578; }
  mesh(cyl(.13, .13, w + .7, 8), std({ color: '#c8623c' }), 0, h + 1.6, 0, g).rotation.z = Math.PI / 2; mesh(box(.6, 1.2, .6), wm, w * .28, h + 1.4, -.7, g);
  const glow = std({ color: '#ffd58c', emissive: '#ffb04a', emissiveIntensity: 1.3 }), f = d / 2 + .03;
  mesh(box(1, 2.1, .1), vm, 0, .95, f, g);
  for (const s of [-1, 1]) { mesh(box(.85, 1.05, .06), glow, s * w * .32, 1.6, f, g); for (const k of [-1, 1]) mesh(box(.42, 1.15, .08), vm, s * w * .32 + k * .68, 1.6, f + .04, g); }
  mesh(box(1.7, .1, 1.2), vm, 0, 2.4, f + .5, g).rotation.x = .2; mesh(box(1.9, .5, 1.6), M.pierre, 0, -.28, f + .5, g);
  ctx.collide(x, z, w * .56); ctx.boxes.push([x, z, ry, w / 2, d / 2]);
}
export function plage(scene, ctx) {
  const cols = [['#ff7a59', '#fff3df'], ['#2ba6e0', '#ffffff'], ['#ffc247', '#fff3df'], ['#ea5d8c', '#fff3df']];
  [[-6, 71], [-15, 68], [16, 69], [25, 67], [-24, 66], [33, 64]].forEach(([x, z], i) => {
    const y = height(x, z); if (y < .2) return; const g = group(scene, x, z, i), [a, b] = cols[i % 4], tex = canvasTex(256, 8, c => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? a : b; c.fillRect(k * 32, 0, 32, 8); } });
    mesh(cyl(.05, .05, 3, 8), M.bois, 0, 1.3, 0, g); const p = mesh(new THREE.ConeGeometry(1.9, .8, 24, 1, true), std({ map: tex, side: THREE.DoubleSide }), 0, 2.6, 0, g); p.rotation.z = .12;
    mesh(box(.95, .06, 2), std({ color: a }), 1.5, .08, .3, g).rotation.y = .3; ctx.collide(x, z, .3);
  });
  // Arche du triathlon et vélos
  const g = group(scene, 9, 63, 0), arch = std({ color: '#ff6a3d', roughness: .4 });
  mesh(tube([[-3.6, -.2, 0], [-3.6, 2.6, 0], [-2.6, 4.4, 0], [0, 4.9, 0], [2.6, 4.4, 0], [3.6, 2.6, 0], [3.6, -.2, 0]], .5), arch, 0, 0, 0, g);
  const ban = canvasTex(512, 96, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8402c'; c.font = `700 62px ${FONT}`; c.textAlign = 'center'; c.fillText('TRIATHLON', w / 2, 70); }); mesh(box(4.6, .9, .1), std({ map: ban }), 0, 4.75, .56, g); mesh(box(4.6, .9, .1), std({ map: ban }), 0, 4.75, -.56, g);
  for (const s of [-3.6, 3.6]) ctx.collide(9 + s, 63, .6);
  for (let i = 0; i < 3; i++) { const b = group(scene, 16.5 + i * 1.5, 61.5, 1.2), m = std({ color: ['#2ba6e0', '#ffc247', '#ea5d8c'][i], roughness: .35 }); for (const s of [-.62, .62]) mesh(new THREE.TorusGeometry(.42, .05, 8, 28), M.sombre, s, .42, 0, b); mesh(mergeGeometries([tube([[-.62, .42, 0], [-.15, 1, 0]], .035, 1), tube([[-.62, .42, 0], [0, .4, 0], [.42, .95, 0], [-.15, 1, 0], [0, .4, 0]], .04, 24), tube([[.62, .42, 0], [.42, 1.12, 0], [.58, 1.2, 0]], .035, 10)]), m, 0, 0, 0, b); mesh(box(.3, .08, .15), M.sombre, -.17, 1.08, 0, b); ctx.collide(16.5 + i * 1.5, 61.5, .5); }
  // Bouées et barques marseillaises
  const float = [];
  for (const [x, z] of [[-14, 95], [4, 100], [22, 96]]) { const b = mesh(new THREE.SphereGeometry(1, 20, 14), std({ color: '#ff7a1f', roughness: .35 }), x, .3, z, scene); b.scale.y = 1.15; b.userData.live = true; float.push(b); }
  [[-34, 90, .5, '#2f8f9c'], [40, 88, -.7, '#d8402c'], [54, 80, 1.1, '#f2b134'], [-46, 84, 2.2, '#fbf6ec']].forEach(([x, z, r, c]) => {
    const b = new THREE.Group(); b.position.set(x, .1, z); b.rotation.y = r; b.userData.live = true; scene.add(b); const q = new THREE.SphereGeometry(1, 28, 14, 0, 7, Math.PI / 2, Math.PI / 2), p = q.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = p.getX(i); p.setZ(i, p.getZ(i) * (1 - k * k * .35)); p.setY(i, p.getY(i) + k * k * .55); } q.computeVertexNormals();
    mesh(q, std({ color: c, side: THREE.DoubleSide, roughness: .5 }), 0, .55, 0, b).scale.set(2.9, .95, 1.05); mesh(box(.5, .1, 1.7), M.bois, .7, .42, 0, b); mesh(box(.5, .1, 1.7), M.bois, -.8, .42, 0, b); mesh(cyl(.05, .07, 3, 8), M.bois, .2, 1.7, 0, b); float.push(b);
  });
  ctx.anims.push(t => float.forEach((b, i) => { b.position.y = .12 + Math.sin(t * 1.3 + i * 2) * .14; b.rotation.z = Math.sin(t * 1.1 + i) * .07; b.rotation.x = Math.cos(t * .9 + i) * .06; }));
}
export function rampe(scene, x, z, ry) {
  const g = group(scene, x, z, ry), s = new THREE.Shape(); s.moveTo(-3.5, -.5); s.lineTo(-3.5, .02); s.quadraticCurveTo(.5, .25, 3.5, 2.1); s.lineTo(3.5, -.5); const q = new THREE.ExtrudeGeometry(s, { depth: 4.4, bevelEnabled: false }); q.translate(0, 0, -2.2); q.rotateY(-Math.PI / 2);
  const tex = canvasTex(256, 256, c => { c.fillStyle = '#c98a55'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(80,40,15,.35)'; for (let i = 0; i < 256; i += 32) c.fillRect(0, i, 256, 4); }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(.25, .25);
  mesh(q, std({ map: tex }), 0, 0, 0, g); for (const k of [-1, 1]) mesh(box(.2, .16, 7.1), std({ color: '#d8402c' }), k * 2.25, .95, 0, g).rotation.x = -.29;
  return { x, z, ry, y: height(x, z) };
}
export function lampadaires(scene, ctx, courbe = routeCurve, n = 16, ecart = 4.9) {
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.2, 1.1) }), pole = mergeGeometries([tube([[0, -.3, 0], [0, 3.6, 0], [.35, 4.3, 0], [1.1, 4.4, 0]], .07, 16)]);
  for (let i = 0; i < n; i++) { const u = (i + .4) / n, p = courbe.getPointAt(u), t = courbe.getTangentAt(u), s = i % 2 ? 1 : -1, x = p.x - t.z * ecart * s, z = p.z + t.x * ecart * s; if ((Math.abs(x) < 6 && z < 12) || ctx.entree?.(x, z)) continue; const g = group(scene, x, z, Math.atan2(-(p.z - z), p.x - x)); mesh(pole, M.sombre, 0, 0, 0, g); mesh(cyl(.12, .34, .24, 16), M.sombre, 1.1, 4.32, 0, g); mesh(new THREE.SphereGeometry(.17, 12, 8), glow, 1.1, 4.18, 0, g).castShadow = false; ctx.collide(x, z, .25); }
}
export function mouettes(scene, ctx) {
  const mat = std({ color: '#fffaf2', side: THREE.DoubleSide }), list = [];
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.userData.live = true; scene.add(g); mesh(new THREE.CapsuleGeometry(.13, .5, 3, 8), mat, 0, 0, 0, g).rotation.x = Math.PI / 2; const w = [-1, 1].map(s => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .2, s * .7, .12, .1, 0, 0, -.2, s * .7, .12, .1, s * 1.35, 0, -.25, 0, 0, -.2], 3)); q.computeVertexNormals(); return mesh(q, mat, 0, 0, 0, g); }); list.push([g, w, rr(18, 50), rr(14, 26), rnd() * 7, rr(.12, .22)]); }
  ctx.anims.push(t => list.forEach(([g, w, r, y, p, v], i) => { const a = t * v + p; g.position.set(Math.cos(a) * r + (i % 3) * 90 - 20, y + Math.sin(t * .5 + p) * 2, 60 + Math.sin(a) * r); g.rotation.set(0, -a, -.3); const f = Math.sin(t * 5 + p) * .45 * clamp(Math.sin(t * .4 + p) + .6); w[0].rotation.z = -f; w[1].rotation.z = f; }));
}
