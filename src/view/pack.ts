// Runtime side of the baked Kenney model pack: lazy geometry decode, static meshes and rigid-bone rigs.
import * as THREE from 'three';
type BoneRow = [string, number, number, number, number, number, number, number, number, number, number, number];
type Track = [number, 't' | 'r' | 's', number, number, number];
interface Entry { n: number; k: number; lo: number[]; hi: number[]; e: number; p: number; q: number; c: number; i: number; b?: number; bones?: BoneRow[]; clips?: Record<string, { d: number; t: Track[] }> }
let bin: ArrayBuffer, dir: Record<string, Entry> = {};
const geoCache = new Map<string, THREE.BufferGeometry>(), invCache = new Map<string, THREE.Matrix4[]>();
export async function loadPack(base = './pack/', onProgress?: (p: number) => void) {
  const [j, b] = await Promise.all([fetch(base + 'models.json').then(r => { if (!r.ok) throw new Error('models.json ' + r.status); return r.json(); }), fetch(base + 'models.bin').then(async r => {
    if (!r.ok || !r.body) throw new Error('models.bin ' + r.status); const total = +(r.headers.get('content-length') ?? 7.4e6), rd = r.body.getReader(), parts: Uint8Array[] = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(1, got / total)); }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
  })]);
  dir = j.models ?? j; bin = b;
}
export const has = (id: string) => !!dir[id];
export const modelIds = () => Object.keys(dir);
export function bounds(id: string) { const e = dir[id]; if (!e) throw new Error('model ' + id); return { lo: e.lo, hi: e.hi, size: e.hi.map((h, i) => h - e.lo[i]) }; }
export const isRigged = (id: string) => !!dir[id]?.bones;
const LIN = new Uint16Array(256); for (let i = 0; i < 256; i++) { const s = i / 255; LIN[i] = Math.round((s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)) * 65535); }
export function geo(id: string): THREE.BufferGeometry {
  const hit = geoCache.get(id); if (hit) return hit; const e = dir[id]; if (!e) throw new Error('missing model ' + id);
  const g = new THREE.BufferGeometry(), P = new Uint16Array(bin, e.p, e.n * 3), pos = new Float32Array(e.n * 3), C = new Uint8Array(bin, e.c, e.n * 3), col = new Uint16Array(e.n * 3);
  for (let i = 0; i < e.n * 3; i++) { pos[i] = P[i] / 65535 * e.e + e.lo[i % 3]; col[i] = LIN[C[i]]; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, e.q, e.n * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setIndex(new THREE.BufferAttribute(e.n > 65535 ? new Uint32Array(bin, e.i, e.k) : new Uint16Array(bin, e.i, e.k), 1));
  if (e.b !== undefined) { const B = new Uint8Array(bin, e.b, e.n), si = new Uint8Array(e.n * 4), sw = new Uint8Array(e.n * 4); for (let i = 0; i < e.n; i++) { si[i * 4] = B[i]; sw[i * 4] = 255; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); }
  g.computeBoundingSphere(); g.userData.shared = true; geoCache.set(id, g); return g;
}
/** Shared scenery material. Units clone it so that each can flash and tint on its own. */
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const mesh = (id: string, mat: THREE.Material = MAT) => new THREE.Mesh(geo(id), mat);

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
export class Rig {
  readonly group = new THREE.Group(); readonly mesh: THREE.SkinnedMesh; readonly bones: THREE.Bone[] = []; readonly byName: Record<string, THREE.Bone> = {};
  private e: Entry; private clip = ''; private t = 0; private loop = true; private speed = 1; private fade = 1; private snap: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }[] = []; private next = ''; done = false;
  constructor(public id: string, mat: THREE.Material) {
    const e = this.e = dir[id]; for (const [name, parent, tx, ty, tz, x, y, z, w, sx, sy, sz] of e.bones!) { const b = new THREE.Bone(); b.name = name; b.position.set(tx, ty, tz); b.quaternion.set(x, y, z, w); b.scale.set(sx, sy, sz); this.bones.push(b); this.byName[name] = b; if (parent >= 0) this.bones[parent].add(b); else this.group.add(b); }
    this.group.updateMatrixWorld(true); let inv = invCache.get(id); if (!inv) { inv = this.bones.map(b => b.matrixWorld.clone().invert()); invCache.set(id, inv); }
    this.mesh = new THREE.SkinnedMesh(geo(id), mat); this.mesh.frustumCulled = false; this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); this.group.add(this.mesh);
    this.snap = this.bones.map(b => ({ p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));
  }
  has(c: string) { return !!this.e.clips?.[c]; }
  play(c: string, loop = true, speed = 1, then = '') { this.speed = speed; if (this.clip === c && loop && this.loop) return; if (!this.has(c)) { if (this.clip) this.stop(); return; } this.bones.forEach((b, i) => { this.snap[i].p.copy(b.position); this.snap[i].q.copy(b.quaternion); this.snap[i].s.copy(b.scale); }); this.clip = c; this.t = 0; this.loop = loop; this.fade = 0; this.next = then; this.done = false; }
  stop() { this.clip = ''; for (let i = 0; i < this.bones.length; i++) { const r = this.e.bones![i]; this.bones[i].position.set(r[2], r[3], r[4]); this.bones[i].quaternion.set(r[5], r[6], r[7], r[8]); this.bones[i].scale.set(r[9], r[10], r[11]); } }
  get playing() { return this.clip; }
  update(dt: number) {
    if (!this.clip) return; const c = this.e.clips![this.clip]; this.t += dt * this.speed; let t = this.t; if (this.loop) t %= c.d || 1; else if (t >= c.d) { t = c.d; if (this.next) { const n = this.next; this.next = ''; this.play(n); return; } this.done = true; }
    this.fade = Math.min(1, this.fade + dt * 8);
    for (const [bi, kind, n, to, vo] of c.t) {
      const T = new Float32Array(bin, to, n), w = kind === 'r' ? 4 : 3, V = new Float32Array(bin, vo, n * w), b = this.bones[bi], sn = this.snap[bi]; let i = 0; while (i < n - 1 && T[i + 1] <= t) i++; const j = Math.min(n - 1, i + 1), f = j > i ? Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i]))) : 0;
      if (kind === 'r') { qa.fromArray(V as unknown as number[], i * 4); qb.fromArray(V as unknown as number[], j * 4); qa.slerp(qb, f); if (this.fade < 1) b.quaternion.copy(sn.q).slerp(qa, this.fade); else b.quaternion.copy(qa); }
      else { const o = kind === 't' ? b.position : b.scale, s = kind === 't' ? sn.p : sn.s, x = V[i * 3] + (V[j * 3] - V[i * 3]) * f, y = V[i * 3 + 1] + (V[j * 3 + 1] - V[i * 3 + 1]) * f, z = V[i * 3 + 2] + (V[j * 3 + 2] - V[i * 3 + 2]) * f; o.set(x, y, z); if (this.fade < 1) o.lerpVectors(s, o.clone(), this.fade); }
    }
  }
  dispose() { this.mesh.skeleton.dispose(); }
}
