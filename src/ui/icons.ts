// Icons: live portraits rendered from the Kenney models, plus simple inline SVG marks for sections and resources.
import * as THREE from 'three';
import type { Section, StatusId } from '../sim/types';
import { Actor } from '../view/actor';
import { MAT, bounds, geo } from '../view/pack';
import { h } from './dom';
let ren: THREE.WebGLRenderer; const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), done = new Map<string, HTMLCanvasElement>(), wait = new Map<string, HTMLCanvasElement[]>(), SIZE = 144;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8f9fb5, 2.2)); { const d = new THREE.DirectionalLight(0xfff2dc, 2.3); d.position.set(-3, 6, 5); scene.add(d); }
export const initIcons = (r: THREE.WebGLRenderer) => { ren = r; };
const box = new THREE.Box3(), v3 = new THREE.Vector3();
function draw(key: string): HTMLCanvasElement {
  const [kind, id, evo] = key.split('|'), g = new THREE.Group(); let actor: Actor | null = null;
  if (kind === 'u') { actor = new Actor(id, +evo || 0); actor.root.rotation.y = 0.5; actor.update(0.3); g.add(actor.root); } else { const m = new THREE.Mesh(geo(id), MAT), b = bounds(id), k = 1.5 / Math.max(...b.size); m.scale.setScalar(k); m.position.set(-(b.lo[0] + b.hi[0]) / 2 * k, -(b.lo[1] + b.hi[1]) / 2 * k, -(b.lo[2] + b.hi[2]) / 2 * k); g.add(m); g.rotation.y = 0.6; }
  scene.add(g); g.updateMatrixWorld(true); box.setFromObject(g, true); const c = box.getCenter(new THREE.Vector3()), s = box.getSize(v3); let r = Math.max(s.x, s.y, s.z * 0.8) * 0.58; if (actor && !actor.look.props?.length) r = Math.max(s.x, s.y) * 0.56; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.updateProjectionMatrix(); cam.position.set(c.x, c.y + 3.2, c.z + 10); cam.lookAt(c);
  const pr = ren.getPixelRatio(), old = ren.getSize(new THREE.Vector2()); ren.setPixelRatio(1); ren.setViewport(0, old.y - SIZE, SIZE, SIZE); ren.setScissor(0, old.y - SIZE, SIZE, SIZE); void pr;
  ren.setPixelRatio(pr); const px = SIZE / pr; ren.setViewport(0, old.y - px, px, px); ren.setScissor(0, old.y - px, px, px); ren.setScissorTest(true); const ca = ren.getClearAlpha(); ren.setClearAlpha(0); ren.clear(); const sh = ren.shadowMap.enabled; ren.shadowMap.enabled = false; ren.render(scene, cam); ren.shadowMap.enabled = sh; const out = document.createElement('canvas'); out.width = out.height = SIZE; out.getContext('2d')!.drawImage(ren.domElement, 0, 0, SIZE, SIZE, 0, 0, SIZE, SIZE); ren.setScissorTest(false); ren.setViewport(0, 0, old.x, old.y); ren.setClearAlpha(ca); scene.remove(g); actor?.dispose(); return out;
}
/** Must run right before the frame's main render; draws a few queued portraits per frame. */
export function pumpIcons(ms = 7) { if (!wait.size) return; const t0 = performance.now(); for (const [k, list] of wait) { let c: HTMLCanvasElement; try { c = draw(k); } catch (e) { console.error('icon', k, e); wait.delete(k); continue; } done.set(k, c); wait.delete(k); for (const o of list) o.getContext('2d')!.drawImage(c, 0, 0); if (performance.now() - t0 > ms) break; } }
function icon(key: string, cls: string) { const c = document.createElement('canvas'); c.width = c.height = SIZE; c.className = 'icon ' + cls; const d = done.get(key); if (d) c.getContext('2d')!.drawImage(d, 0, 0); else (wait.get(key) ?? wait.set(key, []).get(key)!).push(c); return c; }
export const portrait = (id: string, evo = 0, cls = '') => icon(`u|${id}|${evo}`, cls);
export const model = (id: string, cls = '') => icon(`m|${id}`, cls);

const SVG: Record<string, string> = {
  drum: '<ellipse cx="12" cy="8" rx="9" ry="4"/><path d="M3 8v8c0 2.2 4 4 9 4s9-1.800 9-4V8c0 2.200-4 4-9 4S3 10.200 3 8z" opacity=".75"/>',
  string: '<path d="M14.500 3.500l3-1.500 3 3-1.500 3-2.200.3-3 3c1.200 2-.2 3-1 4.700-.9 2-3.300 5-6.300 4.500S1.800 16.700 3 13.700c1-2.300 3.300-2 4.400-2.900 1.200-1 2-2.300 3.900-1.300l3-3z"/>',
  wind: '<path d="M2 10h9c3 0 5-1.500 8-5h2v14h-2c-3-3.500-5-5-8-5H9v3a2 2 0 0 1-4 0v-3H2z"/>',
  key: '<path d="M2 4h20v16H2z"/><path d="M8 4v9M16 4v9M12 4v16" stroke="var(--kc,#14304a)" stroke-width="2.600" fill="none"/>',
  vocal: '<path d="M12 2a5 5 0 0 1 5 5v4a5 5 0 0 1-10 0V7a5 5 0 0 1 5-5z"/><path d="M4 11h2.500a5.500 5.500 0 0 0 11 0H20a8 8 0 0 1-6.700 7.900V22h-2.600v-3.100A8 8 0 0 1 4 11z"/>',
  groove: '<path d="M9 3l11-2v14.500a3.500 3 0 1 1-3-3V7L12 8v10.500a3.500 3 0 1 1-3-3z"/>',
  coin: '<circle cx="12" cy="12" r="10"/><path d="M10 7l5-1v8a2.200 1.900 0 1 1-1.800-1.900V8.600l-1.700.3" fill="var(--kc,#8a5a00)"/>',
  score: '<path d="M4 2h12l4 4v16H4z"/><path d="M7 9h10M7 13h10M7 17h6" stroke="var(--kc,#14304a)" stroke-width="1.800"/>',
  note: '<path d="M12 1l2.700 7.300L22 9l-5.600 4.800L18 22l-6-4.200L6 22l1.600-8.200L2 9l7.300-.7z"/>',
  baton: '<path d="M3 21L17 5l2-3 3 3-3 2L5 21.500z"/><circle cx="5" cy="19" r="3"/>',
  star: '<path d="M12 1.500l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18.100l-6.500 3.500 1.300-7.300L1.500 9.200l7.300-1z"/>',
  lock: '<path d="M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z"/>', heart: '<path d="M12 21C4 15 2 11 2 7.500A5 5 0 0 1 12 6a5 5 0 0 1 10 1.500C22 11 20 15 12 21z"/>', sword: '<path d="M21 2l-1 5L10 17l2 2-2 2-3-3-3.500 3.500L2 20l3.500-3.500-3-3 2-2 2 2L16.500 3.500z"/>', speed: '<path d="M3 5l8 7-8 7zM12 5l8 7-8 7z"/>', pause: '<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>', gear: '<path d="M10 1h4l.6 3 2.200 1 2.700-1.600 2.400 3-1.700 2.500.5 2.300 2.800 1.300-.8 3.800-3 .1-1.400 1.900.9 3-3.500 1.700-2-2.300h-2.400l-2 2.300-3.500-1.700.9-3-1.400-1.900-3-.1L.5 12.500l2.800-1.300.5-2.300L2 6.400l2.400-3L7.200 5l2.200-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" fill-rule="evenodd"/>', back: '<path d="M14 3L4 12l10 9v-6h7V9h-7z"/>', check: '<path d="M2 13l4-4 4 4 9-9 3 3-12 13z"/>', home: '<path d="M12 2l11 10h-3v10h-6v-6h-4v6H4V12H1z"/>', skull: '<path d="M12 2c6 0 9 4 9 9 0 3-1.500 5-4 6v5H7v-5c-2.500-1-4-3-4-6 0-5 3-9 9-9zM8 9a2.300 2.300 0 1 0 0 4.600A2.300 2.300 0 0 0 8 9zm8 0a2.300 2.300 0 1 0 0 4.600A2.300 2.300 0 0 0 16 9z" fill-rule="evenodd"/>', bag: '<path d="M8 7V5a4 4 0 0 1 8 0v2h4l1 15H3L4 7zm2.500 0h3V5a1.500 1.500 0 0 0-3 0z"/>', sun: '<circle cx="12" cy="12" r="5"/><path d="M11 0h2v5h-2zM11 19h2v5h-2zM0 11h5v2H0zM19 11h5v2h-5z"/>', bang: '<path d="M10 2h4l-1 13h-2zM10 18h4v4h-4z"/>', infinity: '<path d="M7 7c4 0 6 10 10 10a5 5 0 0 0 0-10c-4 0-6 10-10 10A5 5 0 0 1 7 7z" fill="none" stroke="currentColor" stroke-width="3"/>', spark: '<path d="M12 0l2.500 9.500L24 12l-9.500 2.500L12 24l-2.500-9.500L0 12l9.500-2.500z"/>', flip: '<path d="M8 2l6 6h-4v14H6V8H2zM16 22l-6-6h4V2h4v14h4z" opacity=".9"/>', cards: '<path d="M3 6l9-3 5 15-9 3z" opacity=".7"/><path d="M11 5h10v16H11z"/>', tower: '<path d="M7 2h10v6H7zM5 9h14v6H5zM3 16h18v6H3z"/>', moon: '<path d="M15 2a10 10 0 1 0 7 15A9 9 0 0 1 15 2z"/>', tempo: '<path d="M9 2h6l5 20H4zm3 4L9 18h6z" fill-rule="evenodd"/>', light: '<path d="M8 2h8l2 6-3 2H9L6 8zM8 12h8l5 10H3z"/>', hour: '<path d="M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7z"/>', crown: '<path d="M2 6l5 5 5-8 5 8 5-5-2 14H4z"/>', fly: '<path d="M12 9c3-6 8-7 11-6-1 6-5 9-9 9l3 5-5-2-5 2 3-5c-4 0-8-3-9-9 3-1 8 0 11 6z"/>', arrow: '<path d="M10 3l10 9-10 9v-6H3V9h7z"/>', clock: '<path d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm1.500 5v5.500l4 2.500-1.500 2.400L10.500 13V6z" fill-rule="evenodd"/>',
};
export const svg = (n: string, cls = '') => { const s = h('span', { class: 'sv sv-' + n + ' ' + cls }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${SVG[n] ?? SVG.star}</svg>`; return s; };
export const sectIcon = (s: Section, cls = '') => svg(s, 'sect s-' + s + ' ' + cls);
export const statusName: Partial<Record<StatusId, string>> = {};
