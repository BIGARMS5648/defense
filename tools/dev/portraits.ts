// 얼굴 그림을 한 장에 모아 굽는다(npm run portraits). 어두운 방에서 옆빛 하나와 등 뒤 불빛으로 찍는다.
import { ModelStore } from '../../src/view/models';
import type { Pose } from '../../src/view/actors';
import { loadTextures, env } from '../../src/view/gfx';
import { Stage } from '../../src/view/stage';
import { stance } from '../../src/view/anim';
import { LOOKS } from '../../src/view/world';
import { MERCS } from '../../src/data/mercs';
import { BOSSES, ENEMIES } from '../../src/data/enemies';
import { COMMANDERS } from '../../src/data/command';
const q = new URLSearchParams(location.search), C = 192, N = 10, only = q.get('only')?.split(','), W = window as unknown as Record<string, unknown>;
interface P { id: string; model: string; tint?: Pose['tint']; c: string }
const list: P[] = [...MERCS.map((m) => ({ id: m.id, model: m.id, c: m.color })), ...COMMANDERS.map((c) => ({ id: c.id, model: c.model, c: '#8a5a2c' })), ...ENEMIES.map((e) => ({ id: e.id, model: e.model, tint: e.tint, c: '#6d2a1c' })), ...BOSSES.map((b) => ({ id: b.id, model: b.model, tint: (b as { tint?: Pose['tint'] }).tint, c: '#8a1f12' }))].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i).filter((x) => !only || only.includes(x.id));
const cv = document.querySelector<HTMLCanvasElement>('#v')!, out = document.querySelector<HTMLCanvasElement>('#o')!, rows = Math.ceil(list.length / N), ctx = out.getContext('2d')!; out.width = N * C; out.height = rows * C;
const [store] = await Promise.all([ModelStore.load('/assets/models/'), loadTextures('/assets/tex/')]), g = new Stage(cv, store); LOOKS[0] = { ...LOOKS[0], sun: [1.9, 1.55, 1.2], dir: [-0.75, 0.42, 0.5], sky: [0.2, 0.24, 0.32], gnd: [0.1, 0.07, 0.05], rim: [0.8, 0.6, 0.45], fogP: [0, 0, 0, 0], expo: 1, sat: 0.86, bloom: 0.35 }; g.resize(C * 2, C * 2, 1); g.region(0); g.world.group.visible = false;
await store.ready(list.map((x) => x.model)); void env;
/** [확대, 위로, 돌림, 머리까지의 거리, 내려다보는 정도] */
const TWEAK: Record<string, [number, number, number, number?, number?]> = { eye: [1.05, -0.05, 0.3, 0, 0.75], dragonred: [1.5, 0.1, 0.55, 3.3, 0.12], dragon: [1.5, 0.1, 0.55, 3.3, 0.12], squid: [1.2, 0, 0.4, 0, 0.3], worm: [0.9, 0, 0.6], magmahound: [0.95, 0, 0.9, 0.35], werewolf: [1.1, 0.04, 0.8], spider: [1.1, 0, 0.6, 0, 0.35], insect: [1.15, -0.16, 0.7, 0, 0.2] };
/** 투구 장식을 뺀 머리끝 높이. 적지 않으면 1.8 */
const HEAD: Record<string, number> = { plaguebearer: 1.62, necrolord: 1.86, archbishop: 1.98 };
const hex = (c: string): [number, number, number] => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number];
for (const [i, x] of list.entries()) {
  const st = stance(x.model), sc = st ? 1 / store.get(x.model).s : 1, h = g.actors.height(x.model), A = g.actors, [zoom, up, rot, fwd = 0, pitch = -0.03] = TWEAK[x.model] ?? [1, 0, 0.42], mw = store.get(x.model), tall = HEAD[x.model] ?? 1.8, k = st ? 0.88 * (tall / 1.8) : (x.model.startsWith('dragon') ? h * 1.1 : Math.max(h * 0.98, mw.w * mw.s * 0.9)) / zoom, cy = st ? tall - 0.36 * (tall / 1.8) : h * (h > 1.4 ? 0.62 : 0.5) + up * h, clip = st ? st.idle : A.hasClip(x.model, 'idle') ? 'idle' : 'walk', c = hex(x.c);
  const D = k / 2 / Math.tan((9 * Math.PI) / 180); g.shot = { pos: [D * 0.06, cy + D * pitch, D], look: [0, cy, 0], fov: 18 / 1.2 }; g.cut();
  for (let n = 0; n < 2; n++) { g.update(0.001); g.begin(); g.fx.push(g.atlas.shape('glow'), k * 0.12, cy + k * 0.05, -k * 0.9 - 6, k * 2.6 + 3, k * 2.6 + 3, { r: 0.05 + c[0] * 0.5, g: 0.045 + c[1] * 0.42, b: 0.05 + c[2] * 0.42, a: 0.95, add: 0.4 }); g.light(k * 0.9, cy + k * 0.35, -k * 0.55, k * 2.4, [5, 2.6, 1.1], 0.9); g.light(k * 0.7, cy - k * 0.1, k * 0.9, k * 2, [0.5, 0.62, 0.85], 0.8); A.push(x.model, { x: -Math.sin(rot) * fwd, y: 0, z: -Math.cos(rot) * fwd, rot, s: sc, clip, t: 0.5, tint: x.id === 'l_jarl' ? [0.28, 0.4, 0.5, 0.55] : x.tint }); g.render(); }
  ctx.drawImage(cv, (i % N) * C, Math.floor(i / N) * C, C, C);
}
W.index = Object.fromEntries(list.map((x, i) => [x.id, i])); W.data = () => out.toDataURL('image/webp', 0.86); document.title = 'ready';
