import * as THREE from 'three';
import type { Model, ModelStore } from './models';
import { actorMaterials } from './gfx';

export interface Pose {
  x: number; y: number; z: number; rot: number; s: number; sx?: number; sy?: number; sz?: number;
  clip: string; t: number; loop?: boolean; from?: { clip: string; t: number; k: number };
  flash?: number; fade?: number; glow?: number; lean?: number; tilt?: number; tint?: [number, number, number, number]; /** 어두운 땅 위에서도 윤곽이 읽히도록 더하는 빛 */ lit?: number;
}
const F = 20;

class Batch {
  count = 0; cap = 0;
  private arrs: Float32Array[] = []; private attrs: THREE.InstancedBufferAttribute[] = [];
  private geo = new THREE.InstancedBufferGeometry();
  readonly group = new THREE.Group();
  constructor(readonly model: Model, shadow: boolean) {
    const g = model.geo; this.geo.index = g.index; for (const k of Object.keys(g.attributes)) this.geo.setAttribute(k, g.attributes[k]);
    this.grow(16);
    const m = actorMaterials({ bones: model.bones, map: model.tex, lay: model.lay }), add = (mat: THREE.Material, layer: number): void => { const o = new THREE.Mesh(this.geo, mat); o.frustumCulled = false; o.layers.set(layer); this.group.add(o); };
    add(m.main, 0); if (shadow) add(m.shadow, 1);
  }
  private grow(cap: number): void {
    const names = ['iPos', 'iScl', 'iAnim', 'iTint', 'iFx'], old = this.arrs; this.cap = cap;
    this.arrs = names.map((_, i) => { const a = new Float32Array(cap * 4); if (old[i]) a.set(old[i]); return a; });
    this.attrs = this.arrs.map((a, i) => { const t = new THREE.InstancedBufferAttribute(a, 4); t.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(names[i], t); return t; });
  }
  push(p: Pose): void {
    if (this.count >= this.cap) this.grow(this.cap * 2);
    const i = this.count++ * 4, [a, b, c, d, e] = this.arrs;
    a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.rot;
    const S = p.s * this.model.s; b[i] = S * (p.sx ?? 1); b[i + 1] = S * (p.sy ?? 1); b[i + 2] = S * (p.sz ?? p.sx ?? 1); b[i + 3] = p.flash ?? 0;
    const f = this.frame(p.clip, p.t, p.loop !== false);
    c[i] = f[0]; c[i + 1] = f[1]; c[i + 2] = f[2];
    if (p.from && p.from.k < 1) { const g = this.frame(p.from.clip, p.from.t, true); c[i] = g[2] > 0.5 ? g[1] : g[0]; c[i + 1] = f[2] > 0.5 ? f[1] : f[0]; c[i + 2] = p.from.k; }
    c[i + 3] = p.fade ?? 0;
    const t = p.tint; d[i] = t ? t[0] : 1; d[i + 1] = t ? t[1] : 1; d[i + 2] = t ? t[2] : 1; d[i + 3] = t ? t[3] : 0;
    e[i] = p.glow ?? 0; e[i + 1] = p.lean ?? 0; e[i + 2] = p.tilt ?? 0; e[i + 3] = p.lit ?? 0;
  }
  private frame(clip: string, t: number, loop: boolean): [number, number, number] {
    const m = this.model.clips, c = m[clip] ?? m.idle ?? m.walk; if (!c) return [0, 0, 0];
    const [st, n, dur] = c; if (n < 2) return [st, st, 0]; let f = (t / dur) * (n - 1);
    if (loop) { f = (t / dur) * (n - 1); f = ((f % (n - 1)) + (n - 1)) % (n - 1); const i = Math.floor(f); return [st + i, st + i + 1, f - i]; }
    f = Math.min(Math.max(f, 0), n - 1); const i = Math.floor(f); return [st + i, st + Math.min(i + 1, n - 1), f - i];
  }
  commit(): void {
    this.geo.instanceCount = this.count; this.group.visible = this.count > 0;
    if (this.count) for (const t of this.attrs) { t.clearUpdateRanges(); t.addUpdateRange(0, this.count * 4); t.needsUpdate = true; }
  }
}

/** 매 프레임 "이 모델을 여기 이 자세로"라고 말하면 모델별로 한 번에 그린다. */
export class Actors {
  readonly group = new THREE.Group();
  private batches = new Map<string, Batch>();
  constructor(private store: ModelStore, private shadow = true) {}
  begin(): void { for (const b of this.batches.values()) b.count = 0; }
  push(model: string, p: Pose): void {
    let b = this.batches.get(model);
    if (!b) { b = new Batch(this.store.get(model), this.shadow); this.batches.set(model, b); this.group.add(b.group); }
    b.push(p);
  }
  end(): void { for (const b of this.batches.values()) b.commit(); }
  clipLen(model: string, clip: string): number { return this.store.get(model).clips[clip]?.[2] ?? 0; }
  height(model: string): number { const m = this.store.get(model); return m.h * m.s; }
  hasClip(model: string, clip: string): boolean { return clip in this.store.get(model).clips; }
}
export const CLIP_FPS = F;
