import * as THREE from 'three';
import type { ModelStore } from './models';
import { Actors } from './actors';
import { Atlas, Quads } from './quads';
import { World } from './world';
import { env } from './toon';

export interface Insets { l: number; r: number; t: number; b: number }
/** 렌더러와 카메라. 화면 비율과 HUD가 가리는 자리를 보고 전장이 늘 다 보이도록 카메라 자리를 스스로 잡는다. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  readonly actors: Actors; readonly world: World; readonly atlas = new Atlas(); readonly ground: Quads; readonly fx: Quads; readonly top: Quads;
  private trauma = 0; private t = 0; private punch = 0; private base = new THREE.Vector3(); private look = new THREE.Vector3(); private ray = new THREE.Raycaster(); w = 1; h = 1; insets: Insets = { l: 0, r: 0, t: 0, b: 0 }; shakeScale = 1; quality = 1;
  /** 메뉴 화면에서 쓰는 다른 구도. 있으면 전장 맞춤 대신 이 자리에서 본다. */
  shot: { pos: [number, number, number]; look: [number, number, number]; fov: number } | null = null; private cur = { pos: new THREE.Vector3(0, 9, 9), look: new THREE.Vector3(0, 0, -4), fov: 30 }; private snap = true;
  constructor(canvas: HTMLCanvasElement, readonly store: ModelStore) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.setClearColor(0x2b2033);
    this.actors = new Actors(store); this.world = new World(store); this.ground = new Quads(this.atlas, 1, true); this.fx = new Quads(this.atlas, 6, true); this.top = new Quads(this.atlas, 9, false);
    this.scene.add(this.world.group, this.actors.group, this.ground.mesh, this.fx.mesh, this.top.mesh);
  }
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(dpr, 2) * this.quality); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; env.px.value.set(1 / w, 1 / h); env.outline.value = Math.max(1.1, Math.min(2.6, h / 520)); this.snap = true; }
  shake(n: number): void { this.trauma = Math.min(1, this.trauma + n); }
  zoom(n: number): void { this.punch = Math.max(this.punch, n); }
  private fit(): void {
    const tall = this.h > this.w * 1.05, pitch = (tall ? 53 : 43) * (Math.PI / 180), fov = tall ? 34 : 30, tan = Math.tan((fov * Math.PI) / 360), asp = this.w / this.h;
    const lo = -1 + (2 * this.insets.b) / this.h, hi = 1 - (2 * this.insets.t) / this.h, cx = (this.insets.l - this.insets.r) / this.w, half = 1 - (this.insets.l + this.insets.r) / this.w;
    const sy = (z: number, y: number, D: number, tz: number): [number, number] => { const cy = Math.sin(pitch) * D, cz = tz + Math.cos(pitch) * D, dy = y - cy, dz = z - cz, f = -dy * Math.sin(pitch) - dz * Math.cos(pitch), u = dy * Math.cos(pitch) - dz * Math.sin(pitch); return [u / f / tan, f]; };
    let D = 10, tz = 0;
    for (D = 9; D < 60; D += 0.25) { let a = -30, b = 30; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (sy(0.72, 0, D, m)[0] > lo) b = m; else a = m; } tz = (a + b) / 2; const far = sy(tall ? -12.4 : -11.6, 0.6, D, tz)[0], near = sy(0.6, 0, D, tz)[1]; if (far <= hi && 4.45 / (near * tan * asp) <= half) break; }
    const depth = sy(-4, 0, D, tz)[1], ox = -cx * depth * tan * asp;
    this.base.set(ox, Math.sin(pitch) * D, tz + Math.cos(pitch) * D); this.look.set(ox, 0, tz); this.cur.fov = fov;
  }
  update(dt: number): void {
    this.t += dt; env.time.value = this.t % 1000; let pos: THREE.Vector3, look: THREE.Vector3, fov: number;
    if (this.shot) { pos = new THREE.Vector3(...this.shot.pos); look = new THREE.Vector3(...this.shot.look); fov = this.shot.fov * (this.cam.aspect < 1 ? 1.75 : this.cam.aspect < 1.5 ? 1.2 : 1); } else { this.fit(); pos = this.base; look = this.look; fov = this.cur.fov; }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 5); this.snap = false; this.cur.pos.lerp(pos, k); this.cur.look.lerp(look, k); this.cam.fov += (fov - this.cam.fov) * k;
    this.trauma = Math.max(0, this.trauma - dt * 1.7); this.punch = Math.max(0, this.punch - dt * 0.45); const s = this.trauma * this.trauma * this.shakeScale, T = this.t * 30;
    this.cam.position.copy(this.cur.pos).addScaledVector(this.cur.look.clone().sub(this.cur.pos).normalize(), this.punch * 6 * this.shakeScale); this.cam.lookAt(this.cur.look);
    this.cam.position.x += Math.sin(T * 1.7) * s * 0.3; this.cam.position.y += Math.sin(T * 2.3) * s * 0.24; this.cam.rotation.z += Math.sin(T * 1.1) * s * 0.02; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  cut(): void { this.snap = true; }
  begin(): void { this.actors.begin(); this.ground.begin(); this.fx.begin(); this.top.begin(); }
  render(): void { this.actors.end(); this.ground.end(); this.fx.end(); this.top.end(); this.renderer.render(this.scene, this.cam); }
  /** 화면 좌표를 바닥(높이 y) 위의 점으로 */
  pick(px: number, py: number, y = 0): { x: number; z: number } { this.ray.setFromCamera(new THREE.Vector2((px / this.w) * 2 - 1, 1 - (py / this.h) * 2), this.cam); const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (y - o.y) / Math.min(-1e-4, d.y); return { x: o.x + d.x * t, z: o.z + d.z * t }; }
  project(x: number, y: number, z: number): { x: number; y: number } { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h }; }
}
