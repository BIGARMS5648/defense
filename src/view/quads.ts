import * as THREE from 'three';

import type { Atlas, Tile } from './atlas';
export { Atlas, type Tile } from './atlas';

const VS = /* glsl */ `
attribute vec4 a; attribute vec4 b; attribute vec4 c; attribute vec4 d; attribute vec4 e;
varying vec2 vUv; varying vec4 vCol; varying float vAdd;
void main(){ vec2 q=position.xy; vUv=vec2(mix(c.x,c.z,q.x+.5),mix(c.w,c.y,q.y+.5)); vCol=d; vAdd=b.w; vec3 p=a.xyz; float cs=cos(b.z), sn=sin(b.z);
  vec2 s=q*b.xy; s=vec2(cs*s.x-sn*s.y, sn*s.x+cs*s.y); vec4 v;
  if(a.w<.5){ v=viewMatrix*vec4(p,1.); v.xy+=s; }
  else if(a.w<1.5){ p.x+=s.x; p.z-=s.y; v=viewMatrix*vec4(p,1.); }
  else if(a.w<2.5){ vec4 v0=viewMatrix*vec4(p,1.), v1=viewMatrix*vec4(e.xyz,1.); vec2 dir=v1.xy-v0.xy; float L=length(dir); dir=L>1e-4?dir/L:vec2(0.,1.); v=mix(v0,v1,.5-q.y); v.xy+=vec2(-dir.y,dir.x)*q.x*b.x; }
  else { v=viewMatrix*vec4(p,1.); v.x+=s.x; vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; v.xyz+=up*s.y; }
  gl_Position=projectionMatrix*v; }`;
const FS = /* glsl */ `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; varying float vAdd;
void main(){ vec4 t=texture2D(map,vUv); float al=t.a*vCol.a; if(al<.004) discard; vec3 rgb=t.rgb*vCol.rgb*vCol.a;
  #ifdef HDR
  vec3 c=t.rgb/max(t.a,.004)*vCol.rgb; rgb=c*c*al*(1.+vAdd*2.6);
  #endif
  gl_FragColor=vec4(rgb,al*(1.-vAdd)); }`;

export interface QuadOpts { rot?: number; add?: number; r?: number; g?: number; b?: number; a?: number; mode?: 0 | 1 | 2 | 3; x2?: number; y2?: number; z2?: number }
/** 매 프레임 다시 쌓는 평면 묶음. mode 0 카메라를 보는 판, 1 바닥에 깐 판, 2 두 점을 잇는 줄, 3 세로로 선 판 */
export class Quads {
  readonly mesh: THREE.Mesh; count = 0; private cap = 0; private arrs: Float32Array[] = []; private attrs: THREE.InstancedBufferAttribute[] = []; private geo = new THREE.InstancedBufferGeometry();
  constructor(readonly atlas: Atlas, order: number, depth: boolean, hdr: boolean) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]); this.grow(512);
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: hdr ? { HDR: '' } : {}, uniforms: { map: { value: atlas.tex } }, transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  private grow(cap: number): void { const old = this.arrs; this.cap = cap; this.arrs = [0, 1, 2, 3, 4].map((i) => { const a = new Float32Array(cap * 4); if (old[i]) a.set(old[i]); return a; }); this.attrs = this.arrs.map((a, i) => { const t = new THREE.InstancedBufferAttribute(a, 4); t.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('abcde'[i], t); return t; }); }
  begin(): void { this.count = 0; }
  push(t: Tile, x: number, y: number, z: number, w: number, h: number, o: QuadOpts = {}): void {
    if (this.count >= this.cap) this.grow(this.cap * 2); const i = this.count++ * 4, [a, b, c, d, e] = this.arrs;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = o.mode ?? 0; b[i] = w; b[i + 1] = h; b[i + 2] = o.rot ?? 0; b[i + 3] = o.add ?? 0; c[i] = t.u0; c[i + 1] = t.v0; c[i + 2] = t.u1; c[i + 3] = t.v1; d[i] = o.r ?? 1; d[i + 1] = o.g ?? 1; d[i + 2] = o.b ?? 1; d[i + 3] = o.a ?? 1; e[i] = o.x2 ?? 0; e[i + 1] = o.y2 ?? 0; e[i + 2] = o.z2 ?? 0;
  }
  end(): void { this.geo.instanceCount = this.count; this.mesh.visible = this.count > 0; if (this.count) for (const t of this.attrs) { t.clearUpdateRanges(); t.addUpdateRange(0, this.count * 4); t.needsUpdate = true; } }
}
export const rgb = (hex: string): { r: number; g: number; b: number } => { const n = parseInt(hex.slice(1), 16); return { r: (n >> 16) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }; };
