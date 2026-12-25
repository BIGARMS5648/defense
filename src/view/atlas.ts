import * as THREE from 'three';
import { ICONS } from '../data/icons.gen';

export interface Tile { u0: number; v0: number; u1: number; v1: number; w: number; h: number }
const SIZE = 2048;
export const DISPLAY = '"Hahmlet", "Pretendard Variable", serif';
type Draw = (c: CanvasRenderingContext2D) => void;

/** 화면에 뿌리는 모든 평면 그림(숫자, 문양, 불길, 연기)을 한 장에 모은다. 처음 쓰는 것은 그때 그려 넣는다. */
export class Atlas {
  readonly canvas = document.createElement('canvas'); readonly tex: THREE.CanvasTexture; private c: CanvasRenderingContext2D;
  private map = new Map<string, Tile>(); private x = 2; private y = 2; private rowH = 0;
  constructor() {
    this.canvas.width = this.canvas.height = SIZE; this.c = this.canvas.getContext('2d', { willReadFrequently: false })!; this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.NoColorSpace; this.tex.flipY = false; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.premultiplyAlpha = true; this.tex.anisotropy = 4;
  }
  private alloc(key: string, w: number, h: number, draw: Draw): Tile {
    if (this.x + w + 4 > SIZE) { this.x = 2; this.y += this.rowH + 4; this.rowH = 0; }
    if (this.y + h > SIZE) { this.map.clear(); this.c.clearRect(0, 0, SIZE, SIZE); this.x = this.y = 2; this.rowH = 0; }
    const c = this.c; c.save(); c.translate(this.x, this.y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.lineJoin = c.lineCap = 'round'; draw(c); c.restore();
    const t = { u0: this.x / SIZE, v0: this.y / SIZE, u1: (this.x + w) / SIZE, v1: (this.y + h) / SIZE, w, h }; this.x += w + 4; this.rowH = Math.max(this.rowH, h); this.map.set(key, t); this.tex.needsUpdate = true; return t;
  }
  text(s: string, px = 48, fill = '#fff', ink = '#0a0807', weight = 900): Tile {
    const k = `t${px}${fill}${ink}${weight}${s}`, hit = this.map.get(k); if (hit) return hit; const c = this.c, font = `${weight} ${px}px ${DISPLAY}`; c.font = font; const w = Math.ceil(c.measureText(s).width + px * 0.36), h = Math.ceil(px * 1.3);
    return this.alloc(k, w, h, (g) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * 0.17; g.strokeStyle = ink; g.strokeText(s, w / 2, h / 2); g.fillStyle = fill; g.fillText(s, w / 2, h / 2); });
  }
  /** 문양 하나. bg가 seal이면 어두운 원판 위에 얹는다. */
  icon(name: string, o: { fill?: string; bg?: 'seal' | 'none'; size?: number; rim?: string } = {}): Tile {
    const { fill = '#e8dcc2', bg = 'none', size = 72, rim = '#6b5a3e' } = o, k = `i${name}${fill}${bg}${size}${rim}`, hit = this.map.get(k); if (hit) return hit; const p = new Path2D(ICONS[name] ?? ICONS['crowned-skull'] ?? '');
    return this.alloc(k, size, size, (g) => {
      const s = size; if (bg === 'seal') { g.fillStyle = '#0b0908'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.49, 0, 7); g.fill(); g.strokeStyle = rim; g.lineWidth = s * 0.05; g.beginPath(); g.arc(s / 2, s / 2, s * 0.44, 0, 7); g.stroke(); }
      const q = bg === 'none' ? 0.88 : 0.62; g.translate((s * (1 - q)) / 2, (s * (1 - q)) / 2); g.scale((s * q) / 512, (s * q) / 512); if (bg === 'none') { g.strokeStyle = '#0a0807'; g.lineWidth = 64; g.stroke(p); } g.fillStyle = fill; g.fill(p);
    });
  }
  shape(name: string): Tile { const hit = this.map.get(name); if (hit) return hit; const [w, h, d] = SHAPES[name]; return this.alloc(name, w, h, d); }
  /** 싸움이 시작되기 전에 무거운 그림을 미리 그려 둔다. */
  warm(): void { for (const k of Object.keys(SHAPES)) this.shape(k); }
}

// ── 잡음으로 만드는 그림
const hash = (x: number, y: number): number => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const fbm = (x: number, y: number, n = 4): number => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += vn(x, y) * a; t += a; a *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; } return s / t; };
const ss = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 점마다 [빨강, 초록, 파랑, 진하기]를 셈해 그린다. u, v는 -1부터 1까지, v는 위가 양수다. */
const paint = (w: number, h: number, f: (u: number, v: number) => [number, number, number, number]): Draw => (g) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, d = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = f(((i + 0.5) / w) * 2 - 1, 1 - ((j + 0.5) / h) * 2), k = (j * w + i) * 4; for (let n = 0; n < 4; n++) d.data[k + n] = Math.max(0, Math.min(255, q[n] * 255)); }
  x.putImageData(d, 0, 0); g.drawImage(c, 0, 0);
};
const mono = (w: number, h: number, f: (u: number, v: number) => number): Draw => paint(w, h, (u, v) => { const a = f(u, v); return [1, 1, 1, a]; });
const flame = (i: number, u: number, v: number): number => {
  const y = (v + 1) / 2, bend = (vn(y * 2.4 - i * 0.5, 3.7) - 0.5) * 0.9 * y, x = u - bend, tongues = fbm(x * 2.6 + 7, y * 1.3 - i * 0.55, 3), fine = fbm(x * 5.2 + 3, y * 3.4 - i * 1.1, 3), w = 0.86 * Math.pow(Math.max(0, 1 - y), 0.55) * ss(-0.03, 0.2, y) + 0.02;
  return Math.max(0, Math.min(1, (1 - Math.abs(x) / w) * 0.95 + (tongues - 0.5) * (1.1 + 2.6 * y) + (fine - 0.5) * (0.5 + 1.3 * y) - y * y * 0.62)) * ss(1, 0.78, y) * ss(0, 0.07, y);
};
const line = (c: CanvasRenderingContext2D, p: [number, number][], w: number, s: string): void => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); };
const bolt = (seed: number): Draw => (c) => {
  const p: [number, number][] = [], r = (i: number): number => hash(seed, i) - 0.5; for (let i = 0; i <= 11; i++) p.push([48 + (i === 0 || i === 11 ? 0 : r(i) * 46), (i / 11) * 256]);
  const br: [number, number][][] = [3, 6, 8].map((k) => { const [x, y] = p[k], d = Math.sign(r(k + 40)) || 1; return [[x, y], [x + d * 14, y + 16], [x + d * (20 + r(k) * 10), y + 34], [x + d * 34, y + 50]]; });
  for (const [w, s] of [[22, 'rgba(255,255,255,.10)'], [10, 'rgba(255,255,255,.28)'], [3.6, '#fff']] as [number, string][]) { line(c, p, w, s); for (const b of br) line(c, b, w * 0.5, s); }
};
const splat = (seed: number): Draw => { const bl = Array.from({ length: 15 }, (_, i) => { const a = hash(seed, i) * 6.28, d = i < 5 ? hash(seed + 1, i) * 0.26 : 0.3 + hash(seed + 2, i) * 0.6; return [Math.cos(a) * d, Math.sin(a) * d, i < 5 ? 0.2 + hash(seed + 3, i) * 0.2 : 0.03 + hash(seed + 4, i) * 0.09 * (1.2 - d)]; }); return mono(128, 128, (u, v) => { let f = 0; for (const [x, y, r] of bl) f += (r * r) / ((u - x) ** 2 + (v - y) ** 2 + 1e-4); return ss(0.75, 1.15, f + (fbm(u * 6 + seed, v * 6) - 0.5) * 0.5); }); };
const SHAPES: Record<string, [number, number, Draw]> = {
  px: [8, 8, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 8, 8); }],
  dot: [96, 96, mono(96, 96, (u, v) => Math.pow(Math.max(0, 1 - Math.hypot(u, v)), 2))],
  glow: [128, 128, mono(128, 128, (u, v) => { const d = Math.hypot(u, v); return Math.pow(Math.max(0, 1 - d), 1.6) * 0.9; })],
  ring: [256, 256, mono(256, 256, (u, v) => { const d = Math.hypot(u, v), n = fbm(Math.atan2(v, u) * 3 + 9, d * 3, 3); return ss(0.99, 0.93, d) * (ss(0.86, 0.95, d) + ss(0.45, 0.93, d) * 0.28 * n); })],
  disc: [256, 256, mono(256, 256, (u, v) => { const d = Math.hypot(u, v); return ss(1, 0.95, d) * (0.24 + 0.2 * d * d + 0.62 * ss(0.92, 0.965, d)); })],
  thin: [256, 256, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.stroke(); c.globalAlpha = 0.5; c.lineWidth = 1.4; c.beginPath(); c.arc(128, 128, 117, 0, 7); c.stroke(); c.globalAlpha = 1; for (let i = 0; i < 48; i++) { const a = (i * Math.PI) / 24, q = i % 4 ? 120 : 112; c.beginPath(); c.moveTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); c.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); c.stroke(); } }],
  rune: [256, 256, (c) => {
    c.strokeStyle = c.fillStyle = '#fff'; c.translate(128, 128); for (const [r, w] of [[122, 3], [96, 2], [52, 2]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } c.lineWidth = 2; for (const o of [0, Math.PI / 7]) { c.beginPath(); for (let i = 0; i <= 7; i++) { const a = o + ((i * 3) % 7) * ((Math.PI * 2) / 7) - Math.PI / 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 94, Math.sin(a) * 94); } c.globalAlpha = o ? 0.3 : 0.8; c.stroke(); } c.globalAlpha = 1; c.lineWidth = 2.6;
    for (let i = 0; i < 21; i++) { c.save(); c.rotate((i * Math.PI * 2) / 21); c.translate(0, -109); c.beginPath(); const q = (n: number): number => hash(i, n) * 14 - 7; c.moveTo(-3, -7); c.lineTo(-3, 7); c.moveTo(-3, q(1)); c.lineTo(4, q(2)); if (i % 2) { c.lineTo(-3, q(3)); } if (i % 3 === 0) { c.moveTo(4, -6); c.lineTo(4, 6); } c.stroke(); c.restore(); }
  }],
  slash: [256, 256, mono(256, 256, (u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u) / Math.PI; if (a < 0.02 || a > 0.98) return 0; const t = 1 - a, w = 0.05 + 0.23 * Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.86), 1.3), o = 0.97, n = fbm(a * 9, d * 14, 3); return ss(o + 0.02, o - 0.015, d) * ss(o - w, o - w * 0.12, d) * ss(0.02, 0.45, t) * ss(1, 0.93, t) * (0.6 + 0.55 * n); })],
  swirl: [256, 256, mono(256, 256, (u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u); let s = 0; for (let i = 0; i < 3; i++) { let t = (a / 6.283 + i / 3 + 1 - d * 0.12) % 1; t = t < 0 ? t + 1 : t; s = Math.max(s, ss(0, 0.34, t) * (t < 0.36 ? 1 : 0) * ss(0.97, 0.92, d) * ss(0.94 - 0.36 * t, 0.93, d)); } return s * (0.55 + 0.6 * fbm(a * 5, d * 12, 3)); })],
  bolt0: [96, 256, bolt(1)], bolt1: [96, 256, bolt(2)], bolt2: [96, 256, bolt(7)],
  beam: [64, 32, mono(64, 32, (u) => Math.pow(1 - Math.abs(u), 2.2) * 0.8 + ss(0.22, 0.05, Math.abs(u)))],
  streak: [32, 96, mono(32, 96, (u, v) => ss(1, 0, Math.abs(u) / (0.12 + 0.88 * ((v + 1) / 2))) * Math.pow((v + 1) / 2, 1.6) * ss(1, 0.86, v))],
  shaft: [24, 192, (c) => { line(c, [[12, 26], [12, 186]], 6, '#17120d'); line(c, [[12, 26], [12, 186]], 3, '#a08a68'); c.fillStyle = '#17120d'; c.beginPath(); c.moveTo(12, 0); c.lineTo(22, 34); c.lineTo(2, 34); c.fill(); c.fillStyle = '#cfd6da'; c.beginPath(); c.moveTo(12, 6); c.lineTo(18, 30); c.lineTo(6, 30); c.fill(); c.fillStyle = '#6d6455'; for (const y of [156, 166, 176]) { c.beginPath(); c.moveTo(12, y - 6); c.lineTo(22, y + 8); c.lineTo(12, y + 4); c.lineTo(2, y + 8); c.fill(); } }],
  knife: [32, 96, (c) => { c.fillStyle = '#14100c'; c.beginPath(); c.moveTo(16, 0); c.lineTo(28, 60); c.lineTo(4, 60); c.fill(); c.fillRect(11, 58, 10, 36); c.fillStyle = '#c3ccd2'; c.beginPath(); c.moveTo(16, 8); c.lineTo(23, 56); c.lineTo(9, 56); c.fill(); c.fillStyle = '#5d4a34'; c.fillRect(13, 62, 6, 28); }],
  chainl: [32, 64, (c) => { for (const [y, w] of [[2, 20], [34, 8]]) { c.lineWidth = 9; c.strokeStyle = '#0b0908'; c.beginPath(); c.roundRect(16 - w / 2, y + 3, w, 30, 9); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#8b8a85'; c.stroke(); } }],
  shard: [48, 96, (c) => { const g = c.createLinearGradient(0, 0, 48, 96); g.addColorStop(0, '#fff'); g.addColorStop(1, '#8c98a5'); c.fillStyle = g; c.beginPath(); c.moveTo(26, 2); c.lineTo(44, 58); c.lineTo(26, 94); c.lineTo(6, 48); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(26, 2); c.lineTo(26, 94); c.lineTo(6, 48); c.fill(); }],
  chip: [32, 32, (c) => { c.fillStyle = '#8a8178'; c.beginPath(); c.moveTo(6, 10); c.lineTo(20, 3); c.lineTo(29, 15); c.lineTo(22, 28); c.lineTo(8, 25); c.fill(); c.fillStyle = '#bdb4a8'; c.beginPath(); c.moveTo(6, 10); c.lineTo(20, 3); c.lineTo(17, 14); c.fill(); }],
  coin: [32, 32, (c) => { c.fillStyle = '#2a1c08'; c.beginPath(); c.arc(16, 16, 15, 0, 7); c.fill(); c.fillStyle = '#b98a2e'; c.beginPath(); c.arc(16, 16, 12, 0, 7); c.fill(); c.fillStyle = '#f0cf7a'; c.beginPath(); c.arc(14, 13, 7, 0, 7); c.fill(); }],
  crack: [256, 256, (c) => { c.translate(128, 128); for (let i = 0; i < 11; i++) { let a = (i * Math.PI * 2) / 11 + hash(i, 1) * 0.4, x = 0, y = 0; const L = 5 + Math.floor(hash(i, 2) * 4); const p: [number, number][] = [[0, 0]]; for (let k = 0; k < L; k++) { a += (hash(i * 9 + k, 3) - 0.5) * 1.1; x += Math.cos(a) * 17; y += Math.sin(a) * 17; p.push([x, y]); } line(c, p, 6 - i * 0.2, 'rgba(255,255,255,.9)'); if (p[3]) line(c, [p[3], [p[3][0] + Math.cos(a + 1) * 26, p[3][1] + Math.sin(a + 1) * 26]], 2.4, 'rgba(255,255,255,.8)'); } }],
  scorch: [192, 192, mono(192, 192, (u, v) => { const d = Math.hypot(u, v), n = fbm(u * 3 + 4, v * 3 + 2), a = Math.atan2(v, u); return ss(1, 0.2, d + (n - 0.5) * 0.7 + (vn(a * 5 + 20, 1) - 0.5) * 0.3) * (0.65 + 0.35 * n); })],
  frost: [192, 192, mono(192, 192, (u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u), sp = Math.pow(Math.abs(Math.sin(a * 6 + fbm(u * 3, v * 3) * 3)), 6), n = 1 - Math.abs(fbm(u * 5, v * 5) - 0.5) * 5; return ss(1, 0.35, d + (1 - sp) * 0.22) * (0.32 + 0.45 * Math.max(0, n) + 0.3 * sp); })],
  blood0: [128, 128, splat(3)], blood1: [128, 128, splat(11)], blood2: [128, 128, splat(24)],
  web: [128, 128, (c) => { c.translate(64, 64); c.strokeStyle = '#fff'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 60, Math.sin(a) * 60); c.stroke(); for (let k = 1; k < 5; k++) { const r = k * 13, b = a + Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.quadraticCurveTo(Math.cos(a + Math.PI / 8) * r * 0.8, Math.sin(a + Math.PI / 8) * r * 0.8, Math.cos(b) * r, Math.sin(b) * r); c.stroke(); } } }],
  cone: [128, 256, mono(128, 256, (u, v) => { const y = (v + 1) / 2, w = 0.42 + 0.5 * y; return Math.pow(Math.max(0, 1 - Math.abs(u) / w), 0.9) * Math.pow(1 - y, 1.25) * (0.55 + 0.6 * fbm(u * 5, v * 1.2 + 3, 3)); })],
  veil: [128, 128, mono(128, 128, (u, v) => { const n = 1 - Math.abs(fbm(u * 3, v * 3 + 5) - 0.5) * 4; return (0.22 + 0.4 * Math.max(0, n) + 0.5 * ss(0.86, 1, v)) * ss(-1, -0.7, v); })],
  /** 칸: 닳은 돌 테두리 */
  cell: [128, 128, mono(128, 128, (u, v) => { const d = Math.max(Math.abs(u), Math.abs(v)), n = fbm(u * 5 + 3, v * 5 + 8); return (ss(0.97, 0.94, d) * ss(0.86, 0.9, d) * (0.45 + 0.8 * n)) + (Math.abs(u) > 0.62 && Math.abs(v) > 0.62 ? ss(0.97, 0.93, d) * ss(0.76, 0.84, d) * 0.6 : 0); })],
  slab: [128, 128, mono(128, 128, (u, v) => ss(0.98, 0.86, Math.max(Math.abs(u), Math.abs(v))) * (0.62 + 0.5 * (fbm(u * 3 + 1, v * 3) - 0.3)))],
  pip: [48, 48, (c) => { c.translate(24, 24); c.rotate(Math.PI / 4); c.fillStyle = '#0b0908'; c.fillRect(-15, -15, 30, 30); c.fillStyle = '#fff'; c.fillRect(-10, -10, 20, 20); }],
  plate: [128, 48, (c) => { c.fillStyle = 'rgba(8,6,5,.82)'; c.beginPath(); c.moveTo(14, 2); c.lineTo(114, 2); c.lineTo(126, 24); c.lineTo(114, 46); c.lineTo(14, 46); c.lineTo(2, 24); c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.stroke(); }],
  up: [48, 48, (c) => { for (const y of [14, 27]) { line(c, [[8, y + 13], [24, y], [40, y + 13]], 12, '#0b0908'); } for (const y of [14, 27]) line(c, [[8, y + 13], [24, y], [40, y + 13]], 5.5, '#fff'); }],
};
for (let i = 0; i < 4; i++) SHAPES[`smoke${i}`] = [128, 128, paint(128, 128, (u, v) => { const n = fbm(u * 2 + i * 7.7, v * 2 + i * 3.1, 5), d = Math.hypot(u, v), k = 0.5 + 0.5 * n + v * 0.14; return [k, k, k, ss(0.98, 0.1, d + (n - 0.5) * 1.15) * (0.4 + 0.6 * n)]; })];
for (let i = 0; i < 8; i++) {
  SHAPES[`fire${i}`] = [64, 96, paint(64, 96, (u, v) => { const f = flame(i, u, v); return [1, 0.2 + 0.62 * f ** 1.6, 0.05 + 0.42 * f ** 4, ss(0.02, 0.55, f)]; })];
  SHAPES[`wisp${i}`] = [64, 96, paint(64, 96, (u, v) => { const f = flame(i + 3, u, v), k = 0.45 + 0.55 * f; return [k, k, k, ss(0.02, 0.55, f)]; })];
}
