// La voiture : modèle, conduite, suspension
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix } from './nature.js';
import { mesh, box, std, canvasTex } from './lieux.js';

export function makeCar(scene) {
  const car = new THREE.Group(), body = new THREE.Group(); scene.add(car); car.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: '#1f9bd8', roughness: .32, clearcoat: 1, clearcoatRoughness: .08 }), cream = new THREE.MeshPhysicalMaterial({ color: '#fff2d8', roughness: .35, clearcoat: .8 });
  const chrome = std({ color: '#eceef2', metalness: 1, roughness: .16 }), black = std({ color: '#1b1b21', roughness: .7 }), glass = new THREE.MeshPhysicalMaterial({ color: '#16283a', roughness: .06, metalness: .2, clearcoat: 1 });
  const shape = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new THREE.Vector2(...p))); return s; };
  const ext = (s, w, b = .1) => { const g = new THREE.ExtrudeGeometry(s, { depth: w - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -w / 2 + b); g.rotateY(-Math.PI / 2); return g; }; // l'avant est vers +z
  // Caisse avec passages de roues
  const s = new THREE.Shape(); s.moveTo(-1.72, .5); s.lineTo(-1.72, .78); s.quadraticCurveTo(-1.72, 1.06, -1.4, 1.1); s.lineTo(.62, 1.12); s.quadraticCurveTo(1.5, 1.06, 1.72, .86); s.lineTo(1.74, .5); s.lineTo(1.56, .46); s.absarc(1.12, .44, .44, 0, Math.PI, false); s.lineTo(-.66, .4); s.absarc(-1.1, .44, .44, 0, Math.PI, false); s.lineTo(-1.6, .46);
  mesh(ext(s, 1.72, .09), paint, 0, 0, 0, body);
  mesh(ext(shape([[-1.42, 1.06], [-1.34, 1.5], [-1.05, 1.76], [-.2, 1.82], [.32, 1.72], [.72, 1.12], [.72, 1.06]]), 1.46, .12), glass, 0, .02, 0, body);
  mesh(ext(shape([[-1.24, 1.64], [-1.06, 1.82], [-.3, 1.9], [.3, 1.8], [.4, 1.68]]), 1.5, .08), cream, 0, .02, 0, body);
  for (const x of [-1, 1]) {
    const px = x * .745; for (const [y, z, h, r] of [[1.42, -.36, .62, 0], [1.4, .56, .7, -.62], [1.4, -1.33, .56, .2]]) mesh(box(.07, h, .1, .02), paint, px, y, z, body).rotation.x = r;
    mesh(box(.035, .06, 2.9, .015), chrome, x * .87, .82, -.02, body); mesh(box(.05, .045, .2, .02), chrome, x * .875, .97, -.12, body);
    mesh(box(.2, .15, .1, .04), paint, x * .98, 1.2, .5, body);
    const l = mesh(new THREE.SphereGeometry(.185, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.9) }), x * .57, .83, 1.72, body); l.scale.z = .45; mesh(new THREE.TorusGeometry(.195, .035, 10, 28), chrome, x * .57, .83, 1.74, body);
    mesh(box(.2, .3, .06, .03), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, .1, .06) }), x * .64, .82, -1.79, body);
    for (const z of [1.12, -1.1]) { const a = mesh(new THREE.TorusGeometry(.47, .055, 8, 24, Math.PI), cream, x * .86, .44, z, body); a.rotation.y = Math.PI / 2; }
  }
  mesh(box(1.76, .15, .14, .06), chrome, 0, .5, 1.82, body); mesh(box(1.76, .15, .14, .06), chrome, 0, .5, -1.8, body); mesh(box(.72, .2, .06, .03), black, 0, .8, 1.79, body); for (let i = 0; i < 4; i++) mesh(box(.68, .018, .04, .008), chrome, 0, .73 + i * .047, 1.82, body);
  const plaque = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b4fc4'; c.fillRect(0, 0, 26, h); c.fillRect(w - 26, 0, 26, h); c.fillStyle = '#14141f'; c.font = '700 44px "Space Grotesk", sans-serif'; c.textAlign = 'center'; c.fillText('SF·013·OM', w / 2, 48); });
  const pq = [std({ map: plaque })][0]; mesh(new THREE.PlaneGeometry(.6, .15), pq, 0, .5, -1.88, body).rotation.y = Math.PI; mesh(new THREE.PlaneGeometry(.6, .15), pq, 0, .5, 1.9, body);
  // Galerie : planche de surf et sac
  const rack = []; for (const z of [-1, -.35, .25]) { const g = new THREE.CylinderGeometry(.025, .025, 1.4, 8); g.rotateZ(Math.PI / 2); g.translate(0, 2.02, z); rack.push(g); } for (const x of [-.66, .66]) { const g = new THREE.CylinderGeometry(.025, .025, 1.5, 8); g.rotateX(Math.PI / 2); g.translate(x, 2.02, -.37); rack.push(g); } mesh(mergeGeometries(rack), chrome, 0, 0, 0, body);
  const surf = mesh(new THREE.SphereGeometry(1, 32, 12), std({ color: '#fff4dc', roughness: .25 }), -.3, 2.1, -.25, body); surf.scale.set(.27, .05, 1.35); const band = mesh(new THREE.SphereGeometry(1, 32, 12), std({ color: '#ff6a3d', roughness: .25 }), -.3, 2.106, -.25, body); band.scale.set(.07, .05, 1.33);
  mesh(box(.5, .3, .8, .12), std({ color: '#a8653a' }), .36, 2.17, -.45, body); mesh(box(.52, .06, .1, .02), std({ color: '#5a3422' }), .36, 2.3, -.45, body);
  // Roues
  const tyre = new THREE.LatheGeometry([[.2, -.12], [.33, -.13], [.39, -.09], [.4, 0], [.39, .09], [.33, .13], [.2, .12]].map(p => new THREE.Vector2(...p)), 28); tyre.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [x, z] of [[-.84, 1.12], [.84, 1.12], [-.84, -1.1], [.84, -1.1]]) { const w = new THREE.Group(), r = new THREE.Group(); w.position.set(x, .4, z); w.add(r); car.add(w); mesh(tyre, black, 0, 0, 0, r); const h = mesh(new THREE.CylinderGeometry(.23, .23, .2, 24), cream, 0, 0, 0, r); h.rotation.z = Math.PI / 2; const c = mesh(new THREE.SphereGeometry(.11, 16, 10), chrome, Math.sign(x) * .09, 0, 0, r); c.scale.x = .5; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; mesh(new THREE.SphereGeometry(.028, 6, 5), black, Math.sign(x) * .105, Math.cos(a) * .16, Math.sin(a) * .16, r); } wheels.push([w, r, x, z]); }
  const spot = new THREE.SpotLight('#ffdca0', 90, 26, .5, .8, 1.6); spot.position.set(0, .9, 1.7); spot.target.position.set(0, 0, 9); body.add(spot, spot.target);
  return { car, body, wheels };
}

export class Conduite {
  constructor(model, world) { this.m = model; this.w = world; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.steer = 0; this.air = false; this.slip = 0; this.up = new THREE.Vector3(0, 1, 0); this.roll = this.pitch = this.spin = this.bounce = this.bv = 0; }
  place(x, z, yaw) { this.pos.set(x, this.w.ground(x, z), z); this.vel.set(0, 0, 0); this.yaw = yaw; this.steer = 0; this.air = false; this.lift = 0; }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  step(dt, input) {
    const { pos, vel, w } = this, sx = Math.sin(this.yaw), cz = Math.cos(this.yaw);
    let f = vel.x * sx + vel.z * cz, l = vel.x * cz - vel.z * sx; const f0 = f;
    this.steer += (input.turn - this.steer) * Math.min(1, dt * 8);
    const water = pos.y < -.25;
    if (!this.air) {
      const max = (input.boost ? 27 : 18) * (w.offroad(pos.x, pos.z) ? .8 : 1) * (water ? .3 : 1);
      if (input.gas > 0) f += input.gas * (input.boost ? 24 : 15) * dt * clamp(1 - f / max, -1, 1);
      else if (input.gas < 0) f += input.gas * (f > .5 ? 30 : 12 * clamp(1 + f / 8)) * dt;
      else f -= Math.sign(f) * Math.min(Math.abs(f), 4.5 * dt);
      if (f > max) f -= (f - max) * 2 * dt;
      if (input.brake) f *= Math.exp(-1.1 * dt);
      const k = clamp(f / 6, -1, 1); this.yaw += this.steer * k * (input.brake ? 3 : 2.25) * (1 - .3 * clamp(Math.abs(f) / 27)) * dt;
      // Dérapage : la vitesse latérale s'efface vite, sauf au frein à main
      l *= Math.exp(-(input.brake ? 1.5 : 6.5) * dt);
      const n = w.normal(pos.x, pos.z); vel.y = 0; f += (n.x * sx + n.z * cz) * 9 * dt;
      vel.x = sx * f + cz * l; vel.z = cz * f - sx * l;
    } else this.yaw += this.steer * .8 * dt;
    this.slip = Math.abs(l);
    const ox = pos.x, oz = pos.z, g0 = w.ground(ox, oz);
    pos.x += vel.x * dt; pos.z += vel.z * dt;
    let hit = w.push(pos, vel, 1.05);
    let g = w.ground(pos.x, pos.z);
    if (g - Math.max(g0, pos.y) > .55 || (w.normal(pos.x, pos.z).y < .74 && g > g0)) { pos.x = ox; pos.z = oz; hit = Math.max(hit, this.speed); vel.x *= -.35; vel.z *= -.35; const n = w.normal(ox, oz); if (n.y < .9) { pos.x += n.x * 3 * dt; pos.z += n.z * 3 * dt; } g = w.ground(pos.x, pos.z); }
    if (this.air) { this.vy -= 24 * dt; pos.y += this.vy * dt; if (pos.y <= g) { pos.y = g; this.air = false; this.lift = 0; this.bv = Math.min(0, this.vy) * .16; if (this.vy < -5) this.landed = -this.vy; } }
    else { const rise = clamp((g - pos.y) / dt, -30, 12); if (pos.y - g > .28 || (this.lift > 3 && rise < this.lift - 5)) { this.air = true; this.vy = Math.max(0, this.lift); } else { this.lift = rise; pos.y = g; } }
    if (hit > 3) { this.hit = hit; this.bv += hit * .04; }
    // Assiette : quatre points de contact, puis le ressort de caisse
    const q = (a, b) => w.ground(pos.x + sx * a + Math.cos(this.yaw) * b, pos.z + cz * a - Math.sin(this.yaw) * b), sl = Math.min(1, dt * (this.air ? 1 : 12));
    const pit = this.air ? -this.vy * .02 : Math.atan2(q(-1.1, 0) - q(1.1, 0), 2.2), rol = this.air ? 0 : Math.atan2(q(0, .75) - q(0, -.75), 1.5);
    this.gp = mix(this.gp || 0, clamp(pit, -.6, .6), sl); this.gr = mix(this.gr || 0, clamp(rol, -.5, .5), sl);
    const acc = clamp((f - f0) / dt, -30, 30);
    this.pitch = mix(this.pitch, -acc * .0032, Math.min(1, dt * 7)); this.roll = mix(this.roll, this.steer * clamp(f / 16, -1, 1) * -.11, Math.min(1, dt * 7));
    this.bv += (-this.bounce * 130 - this.bv * 9) * dt; this.bounce = clamp(this.bounce + this.bv * dt, -.2, .2);
    this.spin += f * dt / .4;
    const { car, body, wheels } = this.m; car.position.copy(pos); car.rotation.set(this.gp, this.yaw, this.gr, 'YXZ');
    body.rotation.set(this.pitch, 0, this.roll); body.position.y = this.bounce + (Math.abs(f) > 1 ? Math.sin(this.spin * 2.3) * .006 : 0);
    for (const [grp, r, , z] of wheels) { r.rotation.x = this.spin; if (z > 0) grp.rotation.y = this.steer * .5; }
    this.f = f; this.water = water;
  }
}
