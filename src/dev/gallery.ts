import * as THREE from 'three';
import { FOE_LIST } from '../data/foes';
import { PET_LIST } from '../data/pets';
import { Actor } from '../view/actor';
import { loadPack, mesh, bounds } from '../view/pack';
import { LOOK_IDS } from '../view/visual';
const q = new URLSearchParams(location.search), mode = q.get('m') ?? 'pets';
await loadPack('/pack/'); const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); const s = new THREE.Scene(); s.background = new THREE.Color(0x9fd8ee);
s.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.1)); const d = new THREE.DirectionalLight(0xfff1d8, 2.2); d.position.set(-5, 10, 8); s.add(d);
const items: { o: THREE.Object3D; w: number }[] = [], acts: Actor[] = [];
if (mode === 'pets') for (const p of PET_LIST) for (const e of [0, 1, 2]) { const a = new Actor(p.id, e); acts.push(a); items.push({ o: a.root, w: 2 }); }
else if (mode === 'foes') for (const id of [...LOOK_IDS, 'h_lion', 'h_bee']) { const a = new Actor(id); acts.push(a); const h = a.look.h; a.root.scale.setScalar(h > 1.7 ? 1.7 / h : 1); items.push({ o: a.root, w: 2 }); }
else for (const id of (q.get('ids') ?? '').split(',')) { const b = bounds(id), m = mesh(id), k = 1.5 / Math.max(...b.size); m.scale.setScalar(k); m.position.set(-(b.lo[0] + b.hi[0]) / 2 * k, -b.lo[1] * k, -(b.lo[2] + b.hi[2]) / 2 * k); const g = new THREE.Group(); g.add(m); items.push({ o: g, w: 2 }); }
const cols = +(q.get('c') ?? 12), rows = Math.ceil(items.length / cols); items.forEach(({ o }, i) => { o.position.set((i % cols - (cols - 1) / 2) * 2, ((rows - 1) / 2 - Math.floor(i / cols)) * 2.5 - 0.8, 0); o.rotation.y = -0.6; s.add(o); });
const w = cols * 2 + 1, h = rows * 2.5 + 0.5, asp = innerWidth / innerHeight, hh = Math.max(h / 2, w / 2 / asp), cam = new THREE.OrthographicCamera(-hh * asp, hh * asp, hh, -hh, 0.1, 100); cam.position.set(0, 6, 20); cam.lookAt(0, 0, 0);
for (const a of acts) { if (q.get('walk')) a.walk(); for (let i = 0; i < 12; i++) a.update(1 / 30); } r.render(s, cam); document.title = 'ready'; void FOE_LIST;
