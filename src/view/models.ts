import * as THREE from 'three';

type Span = [number, number];
interface Entry {
  n: number; pos: Span; nor: Span; mat: Span; col: Span; idx: Span; i32: number; rig?: string; s: number; h: number; w: number; lay?: Span; uv?: Span; tex?: string;
  ji?: Span; jw?: Span; bones?: number; frames?: number; anim?: Span; clips?: Record<string, [number, number, number]>;
  min: number[]; max: number[];
}
export interface Model {
  id: string; geo: THREE.BufferGeometry; tex: THREE.Texture | null; bones: THREE.DataTexture | null;
  clips: Record<string, [number, number, number]>; min: number[]; max: number[]; s: number; h: number; w: number; lay: boolean;
}

/** 구운 모델 묶음. 파일 하나에서 필요한 모델만 GPU로 올린다. */
export class ModelStore {
  private cache = new Map<string, Model>();
  private constructor(private index: Record<string, Entry>, private bin: ArrayBuffer, private base: string, private maxAniso: number) {}
  static async load(base: string, onProgress?: (p: number) => void): Promise<ModelStore> {
    const index = await (await fetch(`${base}models.json`)).json();
    const res = await fetch(`${base}models.bin`);
    if (!res.ok || !res.body) throw new Error(`models.bin ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 21.4e6;
    const parts: Uint8Array[] = []; let got = 0;
    for (const r = res.body.getReader(); ;) {
      const { done, value } = await r.read(); if (done) break;
      parts.push(value); got += value.length; onProgress?.(Math.min(1, got / total));
    }
    const bin = new Uint8Array(got); let o = 0;
    for (const p of parts) { bin.set(p, o); o += p.length; }
    return new ModelStore(index, bin.buffer, base, 4);
  }
  has(id: string): boolean { return id in this.index; }
  names(): string[] { return Object.keys(this.index).filter((k) => k[0] !== '@'); }
  get(id: string): Model {
    const hit = this.cache.get(id); if (hit) return hit;
    const e = this.index[id]; if (!e) throw new Error(`모델 없음: ${id}`);
    const b = this.bin, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float16BufferAttribute(new Uint16Array(b, e.pos[0], e.pos[1]), 4));
    g.setAttribute('normal', new THREE.Int8BufferAttribute(new Int8Array(b, e.nor[0], e.nor[1]), 4, true));
    g.setAttribute('mat', new THREE.Uint8BufferAttribute(new Uint8Array(b, e.mat[0], e.mat[1]), 4, true));
    g.setAttribute('color', new THREE.Uint8BufferAttribute(new Uint8Array(b, e.col[0], e.col[1]), 4, true));
    if (e.uv) g.setAttribute('uv', new THREE.Float16BufferAttribute(new Uint16Array(b, e.uv[0], e.uv[1]), 2));
    if (e.lay) g.setAttribute('lay', new THREE.Uint8BufferAttribute(new Uint8Array(b, e.lay[0], e.lay[1]), 1, false));
    if (e.ji && e.jw) {
      g.setAttribute('ji', new THREE.Uint8BufferAttribute(new Uint8Array(b, e.ji[0], e.ji[1]), 4));
      g.setAttribute('jw', new THREE.Uint8BufferAttribute(new Uint8Array(b, e.jw[0], e.jw[1]), 4, true));
    }
    g.setIndex(new THREE.BufferAttribute(e.i32 ? new Uint32Array(b, e.idx[0], e.idx[1]) : new Uint16Array(b, e.idx[0], e.idx[1]), 1));
    const r = e.rig ? this.index[e.rig] : e, bones = this.bones(e.rig ?? id, r);
    let tex: THREE.Texture | null = null;
    if (e.tex) {
      tex = new THREE.TextureLoader().load(this.base + e.tex);
      tex.flipY = false; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = this.maxAniso; tex.colorSpace = THREE.NoColorSpace;
    }
    const m: Model = { id, geo: g, tex, bones, clips: r.clips ?? {}, min: e.min, max: e.max, s: e.s ?? 1, h: e.h, w: e.w, lay: !!e.lay };
    this.cache.set(id, m); return m;
  }
  private rigs = new Map<string, THREE.DataTexture | null>();
  /** 사람 모양은 모두 동작표 한 장을 함께 쓴다. */
  private bones(key: string, e: Entry): THREE.DataTexture | null {
    const hit = this.rigs.get(key); if (hit !== undefined) return hit; let t: THREE.DataTexture | null = null;
    if (e.anim && e.bones && e.frames) { t = new THREE.DataTexture(new Uint16Array(this.bin, e.anim[0], e.anim[1]), e.bones * 3, e.frames, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; }
    this.rigs.set(key, t); return t;
  }
  /** 그림이 필요한 모델들의 텍스처가 다 올라올 때까지 기다린다. */
  async ready(ids: string[]): Promise<void> {
    await Promise.all(ids.map((id) => {
      const t = this.get(id).tex; if (!t || t.image) return undefined;
      return new Promise<void>((ok) => { const f = () => (t.image ? ok() : setTimeout(f, 30)); f(); });
    }));
  }
}
