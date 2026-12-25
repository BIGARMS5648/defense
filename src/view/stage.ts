import * as THREE from 'three';
import type { ModelStore } from './models';
import { Actors } from './actors';
import { Atlas, Quads } from './quads';
import { World, type Light } from './world';
import { NL, Pipeline, env } from './gfx';
import { SPAWN } from '../sim/field';

export interface Insets { l: number; r: number; t: number; b: number }
const RAD = Math.PI / 180;
/** 렌더러와 카메라. 가로 화면은 전장을 옆에서, 세로 화면은 뒤에서 본다. 전장이 늘 다 보이도록 거리를 스스로 잡고, 확대와 이동을 더한다. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly over = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(24, 1, 1, 140); readonly pipe: Pipeline;
  readonly actors: Actors; readonly world: World; readonly atlas = new Atlas(); readonly ground: Quads; readonly fx: Quads; readonly top: Quads;
  private trauma = 0; private t = 0; private punch = 0; private ray = new THREE.Raycaster(); w = 1; h = 1; insets: Insets = { l: 0, r: 0, t: 0, b: 0 }; shakeScale = 1; quality = 1; tall = false;
  /** 메뉴 화면에서 쓰는 다른 구도 */ shot: { pos: [number, number, number]; look: [number, number, number]; fov: number } | null = null;
  private base = new THREE.Vector3(); private look = new THREE.Vector3(); private cur = { pos: new THREE.Vector3(9, 9, 0), look: new THREE.Vector3(0, 0, -7), fov: 24 }; private snap = true; private dist = 40;
  /** 사람이 정한 확대와 이동(바닥 좌표) */ zoomK = 1; pan = { x: 0, z: 0 }; lights: Light[] = [];
  constructor(canvas: HTMLCanvasElement, readonly store: ModelStore) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setClearColor(0x050507); this.pipe = new Pipeline(this.renderer);
    this.actors = new Actors(store); this.world = new World(store); this.ground = new Quads(this.atlas, 1, true, true); this.fx = new Quads(this.atlas, 6, true, true); this.top = new Quads(this.atlas, 9, false, false);
    this.scene.add(this.world.group, this.actors.group, this.ground.mesh, this.fx.mesh); this.over.add(this.top.mesh);
  }
  region(r: number): void { this.world.set(r, this.tall); }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; this.tall = h > w * 1.05; this.renderer.setPixelRatio(Math.min(dpr, 2) * this.quality); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; if (this.world.region >= 0) this.world.set(this.world.region, this.tall); this.snap = true; }
  shake(n: number): void { this.trauma = Math.min(1, this.trauma + n); }
  zoom(n: number): void { this.punch = Math.max(this.punch, n); }
  /** 한 화면 점 (px)을 가운데로 두고 확대한다. */
  zoomAt(k: number, px: number, py: number): void { const p = this.pick(px, py), z = Math.max(1, Math.min(2.6, this.zoomK * k)), q = 1 - this.zoomK / z; this.pan.x += (p.x - this.look.x) * q; this.pan.z += (p.z - this.look.z) * q; this.zoomK = z; this.clampPan(); }
  panBy(dx: number, dy: number): void { const a = this.pick(this.w / 2, this.h / 2), b = this.pick(this.w / 2 - dx, this.h / 2 - dy); this.pan.x += b.x - a.x; this.pan.z += b.z - a.z; this.clampPan(); }
  private clampPan(): void { const f = 1 - 1 / this.zoomK, X = this.tall ? 5 : 6, Z = 10; this.pan.x = Math.max(-X * f, Math.min(X * f, this.pan.x)); this.pan.z = Math.max(-Z * f, Math.min(Z * f, this.pan.z)); if (this.zoomK <= 1.001) this.pan.x = this.pan.z = 0; }
  private fit(): void {
    const tall = this.tall, pitch = (tall ? 58 : 50) * RAD, fov = tall ? 30 : 24, tan = Math.tan((fov * RAD) / 2), asp = this.w / this.h, dir = tall ? new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)) : new THREE.Vector3(Math.cos(pitch), Math.sin(pitch), 0), rt = tall ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1), up = new THREE.Vector3().crossVectors(dir, rt);
    // 꼭 보여야 하는 점들: 진지 뒤쪽, 문, 양옆
    const pts = tall ? [[-4.7, 0, 0.8], [4.7, 0, 0.8], [-4.4, 0, -SPAWN + 0.6], [4.4, 1.2, -SPAWN + 0.6]] : [[4.9, 0, 0.9], [4.9, 0, -SPAWN], [-4.7, 1.3, 0.9], [-4.7, 1.3, -SPAWN]];
    const lo = -1 + (2 * this.insets.b) / this.h, hi = 1 - (2 * this.insets.t) / this.h, le = -1 + (2 * this.insets.l) / this.w, ri = 1 - (2 * this.insets.r) / this.w; let c = new THREE.Vector3(0, 0, -8), D = 40;
    for (let it = 0; it < 14; it++) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const q = new THREE.Vector3(...(p as [number, number, number])).sub(c), f = D - q.dot(dir), x = q.dot(rt) / f / tan / asp, y = q.dot(up) / f / tan; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      D *= Math.max((x1 - x0) / (ri - le), (y1 - y0) / (hi - lo)); const mx = ((x0 + x1) / 2 - (le + ri) / 2) * D * tan * asp, my = ((y0 + y1) / 2 - (lo + hi) / 2) * D * tan, m = rt.clone().multiplyScalar(mx).addScaledVector(up, my); m.addScaledVector(dir, -m.y / dir.y); c.add(m);
    }
    this.dist = D / this.zoomK; c = c.clone(); c.x += this.pan.x; c.z += this.pan.z; this.look.copy(c); this.base.copy(c).addScaledVector(dir, this.dist); this.cur.fov = fov;
  }
  /** 전장 바닥 1칸이 화면에서 몇 점인지 */
  get unit(): number { return this.h / (2 * Math.tan((this.cam.fov * RAD) / 2) * this.dist); }
  /** 땅에 까는 글자와 그림이 화면에서 바로 서도록 돌리는 각 */
  get flat(): number { return this.tall ? 0 : Math.PI / 2; }
  update(dt: number): void {
    this.t += dt; env.time.value = this.t % 1000; let pos: THREE.Vector3, look: THREE.Vector3, fov: number;
    if (this.shot) { pos = new THREE.Vector3(...this.shot.pos); look = new THREE.Vector3(...this.shot.look); fov = this.shot.fov * (this.cam.aspect < 1 ? 1.75 : this.cam.aspect < 1.5 ? 1.2 : 1); this.dist = pos.distanceTo(look); } else { this.fit(); pos = this.base; look = this.look; fov = this.cur.fov; }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 9); if (this.snap) this.cam.fov = fov; this.snap = false; this.cur.pos.lerp(pos, k); this.cur.look.lerp(look, k); this.cam.fov += (fov - this.cam.fov) * k;
    this.trauma = Math.max(0, this.trauma - dt * 1.8); this.punch = Math.max(0, this.punch - dt * 0.45); const s = this.trauma * this.trauma * this.shakeScale, T = this.t * 30;
    this.cam.position.copy(this.cur.pos).addScaledVector(this.cur.look.clone().sub(this.cur.pos).normalize(), this.punch * 9 * this.shakeScale); this.cam.lookAt(this.cur.look);
    this.cam.position.x += Math.sin(T * 1.7) * s * 0.34; this.cam.position.y += Math.sin(T * 2.3) * s * 0.28; this.cam.rotation.z += Math.sin(T * 1.1) * s * 0.012; this.cam.near = Math.max(0.3, this.dist * 0.25); this.cam.far = this.dist * 2.4 + 20; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    const P = this.pipe.post, L = this.world.look; P.expo = L.expo; P.sat = L.sat; P.bloom = L.bloom; P.lift.setRGB(...L.lift); P.gain.setRGB(...L.gain); if (this.shot) this.pipe.focus = { x: this.shot.look[0], z: this.shot.look[2], r: 9 }; else this.pipe.focus = { x: this.tall ? 0 : -1.5, z: -SPAWN / 2 + 0.6, r: 12.6 };
  }
  cut(): void { this.snap = true; }
  begin(): void { this.actors.begin(); this.ground.begin(); this.fx.begin(); this.top.begin(); this.lights = []; }
  light(x: number, y: number, z: number, r: number, c: [number, number, number], k = 1): void { this.lights.push({ x, y, z, r, c, k }); }
  render(): void {
    this.actors.end(); this.ground.end(); this.fx.end(); this.top.end(); const t = this.t, all = [...this.world.lights.map((l, i) => ({ ...l, k: l.flick ? 0.82 + 0.1 * Math.sin(t * 9 + i * 2.1) + 0.08 * Math.sin(t * 23 + i) : 1, p: 1 })), ...this.lights.map((l) => ({ ...l, k: l.k ?? 1, p: 2 + (l.k ?? 1) }))].sort((a, b) => b.p - a.p);
    for (let i = 0; i < NL; i++) { const l = all[i]; if (l) { env.lp.value[i].set(l.x, l.y, l.z, l.r); env.lc.value[i].setRGB(l.c[0] * l.k, l.c[1] * l.k, l.c[2] * l.k); } else { env.lp.value[i].set(0, -99, 0, 1); env.lc.value[i].setRGB(0, 0, 0); } }
    this.pipe.render(this.scene, this.cam, this.over);
  }
  /** 화면 좌표를 바닥(높이 y) 위의 점으로 */
  pick(px: number, py: number, y = 0): { x: number; z: number } { this.ray.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.cam); const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (y - o.y) / Math.min(-1e-4, d.y); return { x: o.x + d.x * t, z: o.z + d.z * t }; }
  project(x: number, y: number, z: number): { x: number; y: number } { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h }; }
}
