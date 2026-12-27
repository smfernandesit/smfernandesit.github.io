// Le guidage : un GPS vers la prochaine étape (flèches au sol, colonne de lumière, bandeau)
import * as THREE from 'three';
import { height, isRoad, isPath, SIZE, OX, OZ, uTime } from './nature.js';

const PAS = 2.5, N = Math.ceil(SIZE / PAS), X0 = OX - SIZE / 2, Z0 = OZ - SIZE / 2;
const VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cx = i => X0 + (i % N + .5) * PAS, cz = i => Z0 + ((i / N | 0) + .5) * PAS;
const idx = (x, z) => { const i = Math.floor((x - X0) / PAS), j = Math.floor((z - Z0) / PAS); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };

// bloque(x, z, r) : y a-t-il un obstacle à moins de r mètres ?
export function creerGuide(scene, bloque) {
  const cout = new Float32Array(N * N), H = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) H[i] = height(cx(i), cz(i));
  for (let i = 0; i < N * N; i++) { const x = cx(i), z = cz(i), a = i % N, b = i / N | 0; if (H[i] < .3 || !a || !b || a === N - 1 || b === N - 1 || Math.max(Math.abs(H[i] - H[i - 1]), Math.abs(H[i] - H[i + 1]), Math.abs(H[i] - H[i - N]), Math.abs(H[i] - H[i + N])) > 1.3 || bloque(x, z, 1.5)) continue; cout[i] = isRoad(x, z) ? 1 : isPath(x, z) ? 1.15 : 2.4; }

  // Distances depuis une arrivée vers toute l'île : ensuite, il suffit de descendre la pente
  function champ(x, z, r) {
    const D = new Float64Array(N * N).fill(Infinity), T = [];
    const pousser = (i, d) => { let k = T.length; T.push([d, i]); while (k) { const p = (k - 1) >> 1; if (T[p][0] <= T[k][0]) break; [T[p], T[k]] = [T[k], T[p]]; k = p; } };
    const tirer = () => { const t = T[0], q = T.pop(); if (T.length) { T[0] = q; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= T.length) break; if (c + 1 < T.length && T[c + 1][0] < T[c][0]) c++; if (T[k][0] <= T[c][0]) break; [T[c], T[k]] = [T[k], T[c]]; k = c; } } return t; };
    for (const m of [3, r * .8, r + 3]) { for (let i = 0; i < N * N; i++) if (cout[i] && Math.hypot(cx(i) - x, cz(i) - z) < m) { D[i] = 0; pousser(i, 0); } if (T.length) break; }
    while (T.length) { const [d, i] = tirer(); if (d > D[i]) continue; for (const [a, b] of VOIS) { const j = i + a + b * N; if (!cout[j] || (a && b && (!cout[i + a] || !cout[i + b * N]))) continue; const e = d + (a && b ? 1.414 : 1) * PAS * (cout[i] + cout[j]) / 2; if (e < D[j]) { D[j] = e; pousser(j, e); } } }
    return D;
  }
  const ile = champ(165, 33, 4); // tout ce qui est accessible en voiture depuis la place
  const accessible = (x, z) => { const i = idx(x, z); return i >= 0 && ile[i] < Infinity; };

  // Flèches au sol
  const NB = 13, s = new THREE.Shape(); [[-.75, -.55], [0, .15], [.75, -.55], [.75, .05], [0, .8], [-.75, .05]].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2);
  const fl = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, .2), side: THREE.DoubleSide, transparent: true, opacity: .92, depthWrite: false }), NB); fl.frustumCulled = false; fl.renderOrder = 3; scene.add(fl);
  // Colonne de lumière
  const cg = new THREE.CylinderGeometry(1.5, 1.5, 46, 28, 1, true); cg.translate(0, 23, 0);
  const col = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uTime; void main(){ float h=clamp(1.-vU.y,0.,1.); float a=h*h*(.5+.12*sin(uTime*3.+vU.y*30.)); gl_FragColor=vec4(vec3(2.1,.85,.18),clamp(a,0.,1.)); }' }));
  col.frustumCulled = false; col.renderOrder = 3; scene.add(col);

  let but = null, D = null; const o = new THREE.Object3D(), P = [];
  function viser(q) { if (q === but) return; but = q; D = q && champ(q.x, q.z, q.r); if (q) col.position.set(q.x, height(q.x, q.z), q.z); }
  // Le chemin à suivre depuis la voiture
  function chemin(x, z, n) {
    let i = idx(x, z); if (i < 0) return []; if (D[i] === Infinity) { let m = 1e9, k = -1; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const j = i + a + b * N, e = Math.hypot(a, b); if (D[j] < Infinity && e < m) { m = e; k = j; } } if (k < 0) return []; i = k; }
    const l = [[x, z]]; while (l.length < n && D[i] > 0) { let k = i; for (const [a, b] of VOIS) { const j = i + a + b * N; if (a && b && (D[i + a] === Infinity || D[i + b * N] === Infinity)) continue; if (D[j] < D[k]) k = j; } if (k === i) break; i = k; l.push([cx(i), cz(i)]); }
    if (D[i] === 0) l.push([but.x, but.z]); for (let t = 0; t < 3; t++) for (let k = 1; k < l.length - 1; k++) { l[k] = [(l[k - 1][0] + l[k][0] * 2 + l[k + 1][0]) / 4, (l[k - 1][1] + l[k][1] * 2 + l[k + 1][1]) / 4]; } return l;
  }
  function tour(x, z, t, visible) {
    fl.visible = col.visible = !!(but && visible); if (!fl.visible) return;
    const l = chemin(x, z, 26); P.length = 0; let reste = 4.5 - (t * 2.4 % 2.9) + 2.9;
    for (let k = 1; k < l.length && P.length < NB; k++) { const [a, b] = l[k - 1], [c, d] = l[k], L = Math.hypot(c - a, d - b) || 1e-3; while (reste <= L && P.length < NB) { P.push([a + (c - a) * reste / L, b + (d - b) * reste / L, Math.atan2(c - a, d - b)]); reste += 2.9; } reste -= L; }
    for (let k = 0; k < NB; k++) { const p = P[k]; o.scale.setScalar(p ? 1 - k / NB * .45 : 0.0001); if (p) { o.position.set(p[0], Math.max(0, height(p[0], p[1])) + (isRoad(p[0], p[1]) || isPath(p[0], p[1]) ? .3 : .95), p[1]); o.rotation.set(-.12, p[2], 0, 'YXZ'); } o.updateMatrix(); fl.setMatrixAt(k, o.matrix); } fl.instanceMatrix.needsUpdate = true;
  }
  // Une place dégagée tout près d'un point, pour y déposer la voiture
  function pres(x, z, d, clair = 1.7) { let best = null, m = 1e9; for (let i = 0; i < N * N; i++) { if (ile[i] === Infinity) continue; const a = cx(i), b = cz(i), e = Math.abs(Math.hypot(a - x, b - z) - d) + (cout[i] > 2 ? .6 : 0); if (e < m && !bloque(a, b, clair)) { m = e; best = [a, b]; } } return best || [x, z]; }
  return { viser, tour, accessible, pres, get but() { return but; }, distance: (x, z) => but ? Math.round(Math.hypot(but.x - x, but.z - z)) : 0, chemin };
}
