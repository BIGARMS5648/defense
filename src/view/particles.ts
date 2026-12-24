import { Rng } from '../core/rng';
import type { Quads, Tile } from './quads';
export interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; t: number; life: number; s0: number; s1: number; w: number; rot: number; vr: number; tile: () => Tile; r: number; gg: number; b: number; a: number; add: number; mode: 0 | 1 | 2 | 3; x2: number; y2: number; z2: number; fade: number; floor: boolean; top: boolean; delay: number }
/** 불꽃, 연기, 고리, 번쩍임. 화면 연출일 뿐이라 규칙과 난수를 나누어 쓴다. */
export class Particles {
  list: P[] = []; readonly r = new Rng(99); density = 1;
  add(tile: () => Tile, x: number, y: number, z: number, o: Partial<Omit<P, 'tile'>> = {}): void { if (this.list.length > 1400) this.list.shift(); this.list.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, t: 0, life: 0.5, s0: 1, s1: 1, w: 1, rot: 0, vr: 0, tile, r: 1, gg: 1, b: 1, a: 1, add: 0, mode: 0, x2: 0, y2: 0, z2: 0, fade: 0.5, floor: false, top: false, delay: 0, ...o }); }
  burst(n: number, f: (r: Rng, i: number) => void): void { const k = Math.max(1, Math.round(n * this.density)); for (let i = 0; i < k; i++) f(this.r, i); }
  update(dt: number): void {
    for (const p of this.list) { if (p.delay > 0) { p.delay -= dt; continue; } p.t += dt; p.vy -= p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.floor && p.y < 0.05) { p.y = 0.05; p.vy *= -0.4; p.vx *= 0.6; p.vz *= 0.6; } }
    this.list = this.list.filter((p) => p.t < p.life);
  }
  draw(fx: Quads, ground: Quads, top: Quads): void {
    for (const p of this.list) { if (p.delay > 0) continue; const k = p.t / p.life, e = 1 - (1 - k) * (1 - k), s = p.s0 + (p.s1 - p.s0) * e, a = p.a * (k < p.fade ? 1 : 1 - (k - p.fade) / (1 - p.fade)); const t = p.tile(), q = p.mode === 1 ? ground : p.top ? top : fx; q.push(t, p.x, p.y, p.z, s * p.w, p.mode === 2 ? 1 : s * (p.w === 1 ? t.h / t.w : 1), { mode: p.mode, rot: p.rot, r: p.r, g: p.gg, b: p.b, a, add: p.add, x2: p.x2, y2: p.y2, z2: p.z2 }); }
  }
}
