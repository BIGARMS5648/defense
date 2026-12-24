import * as THREE from 'three';
import { ModelStore } from '../../src/view/models';
import { Actors, type Pose } from '../../src/view/actors';
import { env } from '../../src/view/toon';
import { MERCS, MODEL } from '../../src/data/mercs';
import { BOSSES, ENEMIES } from '../../src/data/enemies';
/** 얼굴 그림을 한 장에 모아 굽는다(npm run portraits). */
const C = 192, N = 8, list: { id: string; model: string; tint?: Pose['tint'] }[] = [...MERCS.map((m) => ({ id: m.id, model: MODEL[m.id] ?? m.id })), { id: 'king', model: 'king' }, { id: 'fortune', model: 'fortune' }, ...ENEMIES.map((e) => ({ id: e.id, model: e.model, tint: e.tint })), ...BOSSES.map((b) => ({ id: b.id, model: b.model, tint: b.tint }))].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
const store = await ModelStore.load('/assets/models/'), rows = Math.ceil(list.length / N), out = document.querySelector<HTMLCanvasElement>('#o')!; out.width = N * C; out.height = rows * C; const g = out.getContext('2d')!;
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(C * 2, C * 2); r.setClearColor(0, 0);
env.sunCol.value.setRGB(1.12, 1.08, 1); env.shade.value.setRGB(0.66, 0.66, 0.84); env.fog.value.set(900, 1000); env.px.value.set(1 / (C * 2), 1 / (C * 2)); env.outline.value = 4;
await store.ready(list.map((x) => x.model));
const BUST = new Set(MERCS.filter((m) => !m.blob).map((m) => m.id).concat('king', 'fortune'));
const TWEAK: Record<string, [number, number]> = { b_dragon: [1.55, 0.16] };
for (const [i, x] of list.entries()) {
  const m = store.get(x.model), s = new THREE.Scene(), a = new Actors(store, 0, false); s.add(a.group); const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 50), h = m.max[1] - m.min[1], w = Math.max(m.max[0] - m.min[0], (m.max[2] - m.min[2]) * 0.8), bust = BUST.has(x.id);
  const [zoom, up] = TWEAK[x.id] ?? [1, 0]; const size = (bust ? 0.86 : Math.max(h, Math.min(w, h * 1.5)) * 1.12) / zoom, cy = (bust ? m.min[1] + Math.min(h, 1.05) * 0.68 : m.min[1] + h * 0.5) + up, D = size / 2 / Math.tan((11 * Math.PI) / 180);
  cam.position.set(D * 0.05, cy + D * 0.16, D); cam.lookAt(0, cy, 0); cam.updateMatrixWorld(); a.begin(); a.push(x.model, { x: 0, y: 0, z: 0, rot: bust ? 0.32 : 0.38, s: 1, clip: a.hasClip(x.model, 'idle') ? 'idle' : 'walk', t: 0.3, tint: x.tint }); a.end(); r.render(s, cam);
  g.drawImage(r.domElement, (i % N) * C, Math.floor(i / N) * C, C, C);
}
(window as any).index = Object.fromEntries(list.map((x, i) => [x.id, i])); (window as any).data = () => out.toDataURL('image/webp', 0.9); document.title = 'ready';
