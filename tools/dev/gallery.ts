import * as THREE from 'three';
import { ModelStore } from '../../src/view/models';
import { Actors } from '../../src/view/actors';
import { env, toonMaterials } from '../../src/view/toon';
const q = new URLSearchParams(location.search), kind = q.get('k') ?? 'actors', clip = q.get('c') ?? 'idle', T = Number(q.get('t') ?? 0.4);
const store = await ModelStore.load('/assets/models/');
const r = new THREE.WebGLRenderer({ antialias: true, stencil: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.setClearColor(0x9fd0ea);
env.px.value.set(1 / innerWidth, 1 / innerHeight); env.fog.value.set(100, 200);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, innerWidth / innerHeight, 1, 200);
const only = q.get('n')?.split(',');
const names = only ?? store.names().filter((n) => (kind === 'actors' ? !n.startsWith('p_') : n.startsWith('p_' + (q.get('p') ?? ''))));
const cols = Number(q.get('cols') ?? 10), gap = kind === 'actors' ? 1.5 : Number(q.get('gap') ?? 3), rows = Math.ceil(names.length / cols);
const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb9e08a })); scene.add(g);
if (kind === 'actors') {
  const a = new Actors(store); scene.add(a.group); await store.ready(names); a.begin();
  names.forEach((n, i) => a.push(n, { x: ((i % cols) - (cols - 1) / 2) * gap, y: 0, z: (Math.floor(i / cols) - (rows - 1) / 2) * gap * 1.25, rot: Number(q.get('r') ?? 0.3), s: 1, clip, t: T, loop: clip === 'idle' || clip === 'walk' })); a.end();
} else names.forEach((n, i) => {
  const m = store.get(n), t = toonMaterials({}); const s = Math.min(1, (gap * 0.8) / Math.max(m.max[0] - m.min[0], m.max[1], m.max[2] - m.min[2]));
  for (const mat of [t.shadow, t.main, t.outline]) { const o = new THREE.Mesh(m.geo, mat); o.frustumCulled = false; o.scale.setScalar(s); o.position.set(((i % cols) - (cols - 1) / 2) * gap, 0, (Math.floor(i / cols) - (rows - 1) / 2) * gap * 1.2); if (mat === t.shadow) o.renderOrder = 2; scene.add(o); }
});
const H = rows * gap * 1.25 + 1, D = Math.max(H * 0.9, (cols * gap) / cam.aspect) / (2 * Math.tan((10 * Math.PI) / 180)) + 3;
cam.position.set(0, D * 0.62, D * 0.78); cam.lookAt(0, 0.3, 0); r.render(scene, cam);
(window as any).names = names; document.title = 'ready';
