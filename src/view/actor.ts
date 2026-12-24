// One visible unit: model + props + code-driven motion (hop, roll, lunge, squash) on top of the baked clips.
import * as THREE from 'three';
import { MAT, Rig, bounds, geo, isRigged } from './pack';
import { lookOf, type Look, type Prop } from './visual';
const grey = (m: THREE.MeshLambertMaterial, v: number) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= mix(vColor.rgb, vec3(pow(dot(vColor.rgb, vec3(.3,.59,.11)), .8)), ${v.toFixed(2)});`); }; m.customProgramCacheKey = () => 'grey' + v; };
export function unitMaterial(l: Look) { const m = MAT.clone(); if (l.tint !== undefined) m.color.setHex(l.tint); if (l.mono) grey(m, l.mono); return m; }
const tinted = new Map<string, THREE.MeshLambertMaterial>();
const propMat = (t?: number) => { if (t === undefined) return MAT; const k = String(t); let m = tinted.get(k); if (!m) { m = MAT.clone(); m.color.setHex(t); grey(m, 0.85); m.color.multiplyScalar(1.35); tinted.set(k, m); } return m; };
/** Props are normalised so that `s` is the size of the longest side and `at` is the prop's centre (or its base for hats). */
function propMesh(p: Prop, own?: THREE.Material) {
  const g = new THREE.Group(), b = bounds(p.m), big = Math.max(...b.size), k = p.s / big, m = new THREE.Mesh(geo(p.m), own ?? propMat(p.tint)); m.scale.setScalar(k);
  m.position.set(-(b.lo[0] + b.hi[0]) / 2 * k, (p.hat ? -b.lo[1] : -(b.lo[1] + b.hi[1]) / 2) * k, -(b.lo[2] + b.hi[2]) / 2 * k); m.castShadow = true; g.add(m); g.position.set(...p.at); if (p.r) g.rotation.set(...p.r); return g;
}
export class Actor {
  readonly root = new THREE.Group(); private body = new THREE.Group(); readonly look: Look; readonly mat: THREE.MeshLambertMaterial; rig?: Rig; private hats: THREE.Object3D[] = []; readonly baseColor: THREE.Color; private spin?: THREE.Group;
  t = Math.random() * 9; private atk = -1; private atkDur = 0.3; private squash = 0; private flash = 0; moving = false; private swing = 0; height: number;
  constructor(id: string, evo = 0) {
    const l = this.look = lookOf(id, evo); this.mat = unitMaterial(l); this.baseColor = this.mat.color.clone(); const b = bounds(l.m), k = l.scale ?? l.h / b.size[1]; this.height = l.stand;
    const holder = new THREE.Group(); holder.scale.setScalar(k); holder.rotation.y = l.yaw ?? 0; this.body.add(holder); this.root.add(this.body);
    if (isRigged(l.m)) { this.rig = new Rig(l.m, this.mat); this.rig.mesh.castShadow = true; this.rig.mesh.receiveShadow = false; holder.add(this.rig.group); }
    else { const m = new THREE.Mesh(geo(l.m), this.mat); m.castShadow = true; m.position.set(-(b.lo[0] + b.hi[0]) / 2, -b.lo[1], -(b.lo[2] + b.hi[2]) / 2); if (l.move === 'roll') { const s = this.spin = new THREE.Group(), cy = b.size[1] / 2; m.position.y = -(b.lo[1] + b.hi[1]) / 2; if (l.m.includes('donut')) { m.rotation.z = Math.PI / 2; const r = Math.max(b.size[0], b.size[2]) / 2; m.position.set(0, 0, 0); s.position.y = r; } else s.position.y = cy; if (l.m === 'pi/barrel') { m.rotation.z = Math.PI / 2; m.position.set(-(b.lo[1] + b.hi[1]) / 2 * -1, 0, 0); s.position.y = b.size[0] / 2; } s.add(m); holder.add(s); } else holder.add(m); }
    for (const pr of l.props ?? []) {
      if (isRigged(pr.m)) { const r = new Rig(pr.m, MAT); r.group.position.set(...pr.at); r.group.scale.setScalar(pr.s); r.play('sit'); r.update(0.3); holder.add(r.group); continue; }
      const o = propMesh(pr), bone = pr.bone ? this.rig?.byName[pr.bone] : this.rig?.byName['body']; if (pr.hat) this.hats.push(o);
      if (bone && pr.bone?.startsWith('arm')) { o.position.set(pr.bone === 'arm-right' ? -0.2 : 0.2, 0, 0.06); bone.add(o); }
      else if (bone) { this.rig!.group.updateMatrixWorld(true); const w = bone.matrixWorld.clone().premultiply(this.rig!.group.matrixWorld.clone().invert()).invert(); o.applyMatrix4(w); bone.add(o); } else holder.add(o);
    }
    this.idle();
  }
  setTop(top: boolean) { for (const h of this.hats) h.visible = top; }
  idle() { this.moving = false; if (this.rig?.has('idle')) this.rig.play('idle'); else this.rig?.stop(); }
  walk(speed = 1) { this.moving = true; this.rig?.play('walk', true, speed); }
  attack(dur = 0.34) { this.atk = 0; this.atkDur = dur; if (this.rig?.has('attack-melee-right')) this.rig.play('attack-melee-right', false, 1.3, this.moving ? 'walk' : 'idle'); }
  hit() { this.flash = 1; this.squash = Math.max(this.squash, 0.6); }
  land(v = 1) { this.squash = v; }
  pose(c: string) { this.rig?.play(c, false); }
  update(dt: number, dir = 1) {
    this.t += dt; this.rig?.update(dt); const l = this.look; let y = 0, rx = 0, sy = 1, z = 0;
    if (l.move === 'hop' && this.moving) { const h = Math.abs(Math.sin(this.t * 7)); y = h * 0.28 * Math.min(1.4, l.h); sy = 0.92 + h * 0.12; rx = Math.sin(this.t * 7) * 0.05; }
    if (!this.moving && l.move !== 'glide') sy *= 1 + Math.sin(this.t * 3.2) * 0.022; if (l.move === 'glide') { y += Math.sin(this.t * 2.2) * 0.06; rx += Math.sin(this.t * 1.7) * 0.03; }
    if (l.fly) y += Math.sin(this.t * 3) * 0.12; if (this.spin && this.moving) this.spin.rotation.x += dt * 7;
    if (this.atk >= 0) { this.atk += dt / this.atkDur; const a = Math.min(1, this.atk), w = a < 0.35 ? -Math.sin(a / 0.35 * Math.PI / 2) * 0.35 : a < 0.6 ? -0.35 + (a - 0.35) / 0.25 * 1.35 : 1 - (a - 0.6) / 0.4; z = w * 0.34; rx += w * (l.move === 'rig' && this.rig?.has('attack-melee-right') ? 0.1 : 0.34); if (this.atk >= 1) this.atk = -1; }
    if (this.squash > 0.001) { sy *= 1 - Math.sin(this.squash * Math.PI) * 0.26; this.squash = Math.max(0, this.squash - dt * 4.5); }
    this.swing += (0 - this.swing) * Math.min(1, dt * 8); const sx = 1 / Math.sqrt(sy); this.body.scale.set(sx, sy, sx); this.body.position.set(0, y, z); this.body.rotation.x = rx; void dir;
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 7); this.mat.emissive.setRGB(this.flash * 0.75, this.flash * 0.7, this.flash * 0.6); }
  }
  dispose() { this.mat.dispose(); this.rig?.dispose(); }
}
