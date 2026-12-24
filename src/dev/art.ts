// Key art for the store page and the app icon, rendered from the game's own scene. Used by tools/play/art.mjs.
import '@fontsource/jua/korean.css'; import '@fontsource/jua/latin.css'; import '../ui/style.css';
import * as THREE from 'three';
import { STAGE, stageConfig } from '../data/stages';
import { setLang } from '../ui/dom';
import { logo } from '../ui/screens/flow';
import { Actor } from '../view/actor';
import { buildDiorama, lights } from '../view/diorama';
import { loadPack } from '../view/pack';
import { Sprites, T } from '../view/sprites';
const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d), W = innerWidth, H = innerHeight, kind = q.get('kind') ?? 'wide', lang = q.get('logo');
await Promise.all([loadPack('/pack/'), document.fonts.load('40px Jua', '와르르브레멘ABC')]);
if (kind === 'logo') { document.body.style.background = 'transparent'; } else {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.prepend(r.domElement);
  const s = new THREE.Scene(), fx = new Sprites(400), icon = kind === 'icon', cam = new THREE.PerspectiveCamera(num('fov', 30), W / H, 0.1, 300), acts: Actor[] = [];
  const put = (id: string, evo: number, x: number, y: number, z: number, ry: number, k = 1, walk = false, rz = 0) => { const a = new Actor(id, evo); a.root.position.set(x, y, z); a.root.rotation.set(0, ry, rz); a.root.scale.setScalar(k); if (walk) a.walk(); for (let i = 0; i < 9 + acts.length * 3; i++) a.update(1 / 30); s.add(a.root); acts.push(a); return a; };
  const tower = (list: [string, number][], x: number, z: number, ry: number, lean = 0) => { let y = 0, dx = 0; for (const [id, evo] of list) { const a = put(id, evo, x + dx, y, z, ry, 1, false, -lean); a.setTop(id === list[list.length - 1][0]); y += a.height; dx += lean * 1.2; } return y; };
  if (icon) { s.add(new THREE.HemisphereLight(0xffffff, 0x9fb6c8, 2.2)); const d = new THREE.DirectionalLight(0xfff1d8, 2.4); d.position.set(-4, 8, 8); s.add(d); }
  else { const cfg = { ...stageConfig(STAGE[q.get('stage') ?? '1-1'], false), deck: [], maestro: [], mods: [] }, d = buildDiorama({ ...cfg, len: 30, flags: [], gim: [] }, 2); s.add(d.root, d.sky); s.fog = new THREE.Fog(d.theme.fog, 40, 95); lights(s, d.theme, 26, true); }
  const cx = 10; tower(icon ? [['dog', 0], ['cat', 0], ['chick', 0]] : [['donkey', 1], ['dog', 0], ['cat', 1], ['chick', 0]], cx, 0, icon ? 0.3 : 0.62, num('lean', 0.045));
  if (icon) { cam.position.set(cx + 0.4, 2.5, 11.2); cam.lookAt(cx + 0.06, 2.06, 0); }
  else {
    put('orc', 0, cx + 4.6, 0, 0.7, -0.9, 1.25, true); put('archer', 0, cx + 6.4, 0, -0.9, -0.9, 1.2, true); put('worker', 0, cx + 7.4, 0, 0.9, -0.85, 1.3, true); put('orc', 0, cx + 8.9, 0, -0.3, -0.8, 1.2, true); put('B_orc', 0, cx + 9.8, 0, -1.2, -0.7, 1.1, true);
    tower([['pig', 0], ['tiger', 0]], cx - 3.2, 0.9, 0.7); tower([['elephant', 0], ['fox', 1], ['bee', 0]], cx - 5.9, -0.8, 0.75);
    const V: Record<string, number[]> = { wide: [cx + 2, 2.6, 12.3, cx + 2.1, 2.75], tall: [cx + 0.9, 2.5, 14.8, cx + 0.95, 4.05], hero: [cx + 1, 2.4, 12.5, cx + 1.4, 2.5], main: [cx + 1.7, 2.6, 14.2, cx + 2, 3.55] }, v = V[kind] ?? V.wide; cam.position.set(num('x', v[0]), num('y', v[1]), num('z', v[2])); cam.lookAt(num('lx', v[3]), num('ly', v[4]), 0);
    s.add(fx.mesh); fx.begin(); const col = [0xffc233, 0xef5b45, 0x5b86e8, 0xe86fa9, 0x38b48b, 0xffffff]; for (let i = 0; i < 22; i++) { const a = 0.35 + (i / 21) * 2.5, rr = 2.2 + (i % 4) * 0.6; fx.emit({ x: cx + 0.4 + Math.cos(a) * rr * 1.5, y: 4.3 + Math.sin(a) * rr * 0.75, z: -1.2, tile: [T.note, T.note2, T.star][i % 3], c: col[i % 6], s: 0.4 + (i % 4) * 0.1, d: 9 }); } fx.end(1 / 60);
  }
  r.render(s, cam);
}
if (lang) { setLang(lang === 'en' ? 'en' : 'ko'); const e = logo(), box = document.createElement('div'); e.style.fontSize = '16px'; box.style.cssText = `position:absolute;left:${num('ox', 50)}%;top:${num('oy', 6)}%;transform:translateX(-50%) scale(${num('os', 1)});transform-origin:top center`; box.append(e); document.documentElement.style.fontSize = '16px'; e.querySelectorAll('b').forEach(b => (b as HTMLElement).style.animation = 'none'); document.getElementById('ui')!.append(box); }
await new Promise(r => setTimeout(r, 120)); document.title = 'ready';
