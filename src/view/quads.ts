import * as THREE from 'three';
import { ICONS } from '../data/icons.gen';

export interface Tile { u0: number; v0: number; u1: number; v1: number; w: number; h: number }
const SIZE = 2048;
const FONT = '"Bagel Fat One", "Pretendard Variable", sans-serif';

/** 화면에 뿌리는 모든 평면 그림(숫자, 별, 불꽃, 부적)을 한 장에 모은다. 처음 쓰는 글자는 그때 그려 넣는다. */
export class Atlas {
  readonly canvas = document.createElement('canvas'); readonly tex: THREE.CanvasTexture; private c: CanvasRenderingContext2D;
  private map = new Map<string, Tile>(); private x = 2; private y = 2; private rowH = 0;
  constructor() {
    this.canvas.width = this.canvas.height = SIZE; this.c = this.canvas.getContext('2d')!; this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace; this.tex.flipY = false; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.premultiplyAlpha = true; this.tex.anisotropy = 4;
  }
  private alloc(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Tile {
    if (this.x + w + 4 > SIZE) { this.x = 2; this.y += this.rowH + 4; this.rowH = 0; }
    if (this.y + h > SIZE) { this.map.clear(); this.c.clearRect(0, 0, SIZE, SIZE); this.x = this.y = 2; this.rowH = 0; }
    const c = this.c; c.save(); c.translate(this.x, this.y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.lineJoin = c.lineCap = 'round'; draw(c); c.restore();
    const t = { u0: this.x / SIZE, v0: this.y / SIZE, u1: (this.x + w) / SIZE, v1: (this.y + h) / SIZE, w, h }; this.x += w + 4; this.rowH = Math.max(this.rowH, h); this.map.set(key, t); this.tex.needsUpdate = true; return t;
  }
  text(s: string, px = 64, fill = '#fff', ink = '#2b2033'): Tile {
    const k = `t${px}${fill}${ink}${s}`, hit = this.map.get(k); if (hit) return hit; const c = this.c; c.font = `${px}px ${FONT}`; const w = Math.ceil(c.measureText(s).width + px * 0.4), h = Math.ceil(px * 1.35);
    return this.alloc(k, w, h, (g) => { g.font = `${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.24; g.strokeStyle = ink; g.strokeText(s, w / 2, h / 2); g.fillStyle = fill; g.fillText(s, w / 2, h / 2); });
  }
  icon(name: string, o: { fill?: string; bg?: 'paper' | 'gold' | 'none' | 'round'; size?: number; back?: string } = {}): Tile {
    const { fill = '#2b2033', bg = 'none', size = 96, back = '#fff1c9' } = o, k = `i${name}${fill}${bg}${size}${back}`, hit = this.map.get(k); if (hit) return hit; const p = new Path2D(ICONS[name] ?? ICONS['perspective-dice-six-faces-random'] ?? '');
    return this.alloc(k, size, size, (g) => {
      const s = size; if (bg === 'paper' || bg === 'gold') { g.fillStyle = '#2b2033'; g.beginPath(); g.roundRect(s * 0.14, s * 0.02, s * 0.72, s * 0.96, s * 0.08); g.fill(); g.fillStyle = bg === 'gold' ? '#ffcf3f' : '#ffe9a6'; g.beginPath(); g.roundRect(s * 0.2, s * 0.08, s * 0.6, s * 0.84, s * 0.04); g.fill(); g.fillStyle = '#d23b2a'; g.fillRect(s * 0.2, s * 0.08, s * 0.6, s * 0.09); g.fillRect(s * 0.2, s * 0.83, s * 0.6, s * 0.09); }
      if (bg === 'round') { g.fillStyle = '#2b2033'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.49, 0, 7); g.fill(); g.fillStyle = back; g.beginPath(); g.arc(s / 2, s / 2, s * 0.42, 0, 7); g.fill(); }
      const q = bg === 'none' ? 0.92 : bg === 'round' ? 0.58 : 0.52; g.translate((s * (1 - q)) / 2, (s * (1 - q)) / 2); g.scale((s * q) / 512, (s * q) / 512); if (bg === 'none') { g.strokeStyle = '#2b2033'; g.lineWidth = 60; g.stroke(p); } g.fillStyle = fill; g.fill(p);
    });
  }
  shape(name: string): Tile { const hit = this.map.get(name); if (hit) return hit; const [w, h, d] = SHAPES[name]; return this.alloc(name, w, h, d); }
}
const INK = '#2b2033';
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, n = 5, k = 0.52): void { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
type Draw = (c: CanvasRenderingContext2D) => void;
const radial = (stops: [number, string][]): Draw => (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 63); for (const [o, k] of stops) g.addColorStop(o, k); c.fillStyle = g; c.fillRect(0, 0, 128, 128); };
const SHAPES: Record<string, [number, number, Draw]> = {
  dot: [128, 128, radial([[0, '#fff'], [0.35, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']])],
  px: [8, 8, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 8, 8); }],
  puff: [128, 128, (c) => { c.fillStyle = 'rgba(70,56,86,.55)'; for (const [x, y, r] of [[48, 70, 34], [82, 66, 32], [64, 46, 32]]) { c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.fill(); } c.fillStyle = '#fff'; for (const [x, y, r] of [[48, 70, 32], [82, 66, 30], [64, 46, 30]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }],
  spark: [96, 96, (c) => { c.fillStyle = '#fff'; star(c, 48, 48, 46, 4, 0.2); c.fill(); }],
  star: [128, 128, (c) => { c.lineWidth = 18; c.strokeStyle = INK; star(c, 64, 70, 50); c.stroke(); c.fillStyle = '#fff'; c.fill(); }],
  ring: [256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 16; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke(); c.globalAlpha = 0.22; c.lineWidth = 40; c.beginPath(); c.arc(128, 128, 100, 0, 7); c.stroke(); }],
  thin: [256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.setLineDash([22, 14]); c.beginPath(); c.arc(128, 128, 122, 0, 7); c.stroke(); c.globalAlpha = 0.12; c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fill(); }],
  disc: [256, 256, (c) => { c.fillStyle = '#fff'; c.globalAlpha = 0.55; c.beginPath(); c.arc(128, 128, 122, 0, 7); c.fill(); c.globalAlpha = 1; c.lineWidth = 12; c.strokeStyle = '#fff'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.stroke(); }],
  slash: [256, 256, (c) => { const g = c.createLinearGradient(20, 0, 236, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, '#fff'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 120, Math.PI * 1.02, Math.PI * 1.98); c.arc(128, 158, 104, Math.PI * 1.92, Math.PI * 1.08, true); c.closePath(); c.fill(); }],
  swirl: [256, 256, (c) => { c.strokeStyle = '#fff'; for (let i = 0; i < 3; i++) { for (let k = 0; k < 14; k++) { c.globalAlpha = k / 14; c.lineWidth = 6 + k; const a = (i * Math.PI * 2) / 3 + k * 0.1; c.beginPath(); c.arc(128, 128, 104, a, a + 0.14); c.stroke(); } } }],
  flame: [96, 128, (c) => { c.fillStyle = '#ff7a2a'; c.beginPath(); c.moveTo(48, 4); c.bezierCurveTo(60, 40, 92, 58, 84, 92); c.bezierCurveTo(78, 122, 20, 124, 12, 92); c.bezierCurveTo(6, 66, 34, 56, 48, 4); c.fill(); c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(50, 48); c.bezierCurveTo(56, 72, 72, 78, 66, 98); c.bezierCurveTo(60, 116, 34, 114, 30, 98); c.bezierCurveTo(26, 82, 44, 74, 50, 48); c.fill(); }],
  flake: [96, 96, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.translate(48, 48); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -40); c.moveTo(-11, -34); c.lineTo(0, -22); c.lineTo(11, -34); c.stroke(); } }],
  shard: [64, 96, (c) => { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(32, 6); c.lineTo(56, 44); c.lineTo(36, 90); c.lineTo(8, 40); c.closePath(); c.stroke(); c.fill(); }],
  bolt: [64, 256, (c) => { const p: [number, number][] = [[32, 0], [46, 40], [18, 78], [48, 120], [14, 164], [44, 206], [32, 256]]; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 26; c.beginPath(); for (const q of p) c.lineTo(...q); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 11; c.stroke(); }],
  beam: [32, 32, (c) => { const g = c.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, '#fff'); g.addColorStop(0.65, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }],
  arrow: [48, 192, (c) => { c.strokeStyle = INK; c.lineWidth = 16; c.beginPath(); c.moveTo(24, 30); c.lineTo(24, 180); c.stroke(); c.strokeStyle = '#e8b878'; c.lineWidth = 8; c.stroke(); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(24, 4); c.lineTo(44, 44); c.lineTo(24, 36); c.lineTo(4, 44); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#ff5a4a'; for (const y of [150, 166]) { c.beginPath(); c.moveTo(24, y); c.lineTo(44, y + 18); c.lineTo(24, y + 12); c.lineTo(4, y + 18); c.closePath(); c.fill(); } }],
  dart: [48, 128, (c) => { c.fillStyle = INK; c.beginPath(); c.moveTo(24, 0); c.lineTo(44, 118); c.lineTo(4, 118); c.fill(); c.fillStyle = '#b8f04a'; c.beginPath(); c.moveTo(24, 16); c.lineTo(36, 110); c.lineTo(12, 110); c.fill(); }],
  orb: [128, 128, (c) => { c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(58, 58, 28, 0, 7); c.fill(); }],
  coin: [96, 96, (c) => { c.fillStyle = INK; c.beginPath(); c.arc(48, 48, 46, 0, 7); c.fill(); c.fillStyle = '#f5b52e'; c.beginPath(); c.arc(48, 48, 38, 0, 7); c.fill(); c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(44, 44, 28, 0, 7); c.fill(); c.fillStyle = '#c98412'; c.fillRect(38, 36, 14, 20); }],
  heart: [96, 96, (c) => { c.beginPath(); c.moveTo(48, 86); c.bezierCurveTo(-20, 40, 22, -8, 48, 26); c.bezierCurveTo(74, -8, 116, 40, 48, 86); c.closePath(); c.strokeStyle = INK; c.lineWidth = 12; c.stroke(); c.fillStyle = '#fff'; c.fill(); }],
  paper: [64, 96, (c) => { c.fillStyle = INK; c.fillRect(4, 4, 56, 88); c.fillStyle = '#ffe28a'; c.fillRect(10, 10, 44, 76); c.fillStyle = '#d23b2a'; c.fillRect(16, 18, 32, 6); c.fillRect(28, 24, 8, 42); c.fillRect(18, 40, 28, 6); c.fillRect(16, 72, 32, 6); }],
  tag: [128, 160, (c) => { c.translate(64, 80); c.rotate(-0.12); c.fillStyle = '#8e1a12'; c.fillRect(-50, -66, 100, 132); c.fillStyle = '#e5392a'; c.fillRect(-45, -61, 90, 122); c.fillStyle = '#ffe9c9'; c.font = `52px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('압', 0, -27); c.fillText('류', 0, 29); }],
  zzz: [128, 128, (c) => { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 12; c.font = `62px ${FONT}`; for (const [x, y] of [[14, 118], [66, 66]]) { c.strokeText('Z', x, y); c.fillText('Z', x, y); } }],
  pad: [256, 256, (c) => { c.fillStyle = '#fff'; c.globalAlpha = 0.9; c.beginPath(); c.roundRect(10, 10, 236, 236, 40); c.fill(); }],
  padline: [256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.roundRect(14, 14, 228, 228, 38); c.stroke(); }],
  cone: [256, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); c.fillStyle = g; c.beginPath(); c.moveTo(30, 0); c.lineTo(226, 0); c.lineTo(196, 256); c.lineTo(60, 256); c.fill(); }],
  bar: [64, 16, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, 64, 16, 7); c.fill(); }],
  eye: [128, 96, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, 48); c.quadraticCurveTo(64, -16, 124, 48); c.quadraticCurveTo(64, 112, 4, 48); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(64, 48, 22, 0, 7); c.fill(); }],
};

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
