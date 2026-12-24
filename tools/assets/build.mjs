// Bakes selected Kenney GLBs into one compact pack: palette textures become vertex colours and each
// model becomes a single mesh with rigid bone indices, so every unit is one draw call at runtime.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const root = new URL('../../', import.meta.url).pathname;
const SRC = root + 'assets-src/', OUT = root + 'public/pack/';
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const CHAR_CLIPS = new Set(['idle', 'walk', 'sprint', 'jump', 'fall', 'crouch', 'die', 'pick-up', 'emote-yes', 'emote-no', 'sit',
  'holding-right', 'holding-both', 'holding-right-shoot', 'holding-both-shoot', 'attack-melee-right', 'attack-melee-left', 'attack-kick-right', 'interact-right', 'run']);
const any = /./;
const KITS = [
  ['pet', 'cube-pets', any],
  ['mc', 'mini-characters', /^(character-(alien|knight|raider|robot|soldier|worker|zombie|male-d|male-c)|weapon|shield)/],
  ['md', 'mini-dungeon', any], ['ma', 'mini-arena', any], ['mf', 'mini-forest', any],
  ['td', 'tower-defense-kit', any], ['ca', 'castle-kit', any], ['gy', 'graveyard-kit', any], ['pi', 'pirate-kit', any],
  ['ho', 'holiday-kit', /^(?!cabin-(corner|overhang)|hanukkah|kwanzaa|festivus|trainset)/],
  ['su', 'survival-kit', /^(barrel|bedroll|box|campfire|chest|fence|signpost|structure|tent|tool|workbench|bucket|resource)/],
  ['na', 'nature-kit', /^(bridge_(stone|wood)$|campfire|cactus|crops_(wheat|corn|bamboo)|crop_|fence_(simple|planks|gate)$|flower|grass|lily|log|mushroom|plant|rock_(large|small|tall)[A-F]$|stone_(large|small|tall)[A-F]$|statue|stump|tree|cliff_(block|large|top|half)_(rock|stone)$|sign|path_stone)/],
  ['fo', 'food-kit', /^(bottle|can|apple|avocado|bacon|banana|barrel|bread|broccoli|burger|cabbage|cake|candy|carrot|cheese|cherries|chocolate|cocktail|coconut|cookie|corn|croissant|cup|donut|egg|eggplant|fries|frappe|ginger|grapes|honey|hot-dog|ice-cream|lemon|lollypop|muffin|mushroom|orange|pancakes|pear|pie|pineapple|pizza|popsicle|pudding|pumpkin|rolling|sandwich|soda|strawberry|sundae|taco|tomato|waffle|watermelon|whipped|whisk|turkey|loaf|utensil|frying|pot|plate|chopstick|sushi|pepper)/],
  ['sp', 'space-kit-remade', /^(alien|astronaut|barrel|bones|craft|crater|hangar|machine|meteor|rock|rover|satellite|structure|supports|turret|weapon|pipe_(ring|straight|corner|support)|rocket|gate|chimney|platform_(large|small|center))/],
];

// Kenney's shared palette is a 16x4 grid of vertical gradients, so a cell swap recolours a model cleanly.
const G = (a, b) => [a, b];
const VARIANTS = [
  ['pet/donkey', 'pet/animal-bunny', { '3,2': G('#8f8aa3', '#6b6680'), '1,3': G('#f0d9c4', '#d9b79c') }],
  ['pet/fox', 'pet/animal-cat', { '11,3': G('#ff8f4a', '#e0662c'), '13,2': G('#7be0a4', '#3fb87a') }],
  ['pet/penguin', 'pet/animal-chick', { '13,2': G('#4f5b86', '#363f66'), '7,3': G('#ffb347', '#ef8a2c') }],
  ['pet/wolf', 'pet/animal-dog', { '3,2': G('#7f92ad', '#566783'), '1,3': G('#c7d3e6', '#9fb0c9') }],
  ['pet/panda', 'pet/animal-monkey', { '5,3': G('#ffffff', '#dfe3ee'), '3,2': G('#50546a', '#363a4d'), '1,3': G('#f5a8bd', '#e085a5') }],
  ['pet/crow', 'pet/animal-parrot', { '1,1': G('#5a4b8a', '#3a2f60'), '3,3': G('#7d5bd0', '#4d3a94'), '13,2': G('#3f3a5c', '#2c2843') }],
  ['pet/bee', 'pet/animal-caterpillar', { '11,2': G('#ffd04a', '#f2a51f'), '13,2': G('#4a4350', '#322d39') }],
  ['pet/snowtiger', 'pet/animal-tiger', { '7,3': G('#e9f1fb', '#b9cbe4'), '5,3': G('#ffffff', '#dfe9f6'), '13,3': G('#5c7199', '#3f5178') }],
  ['pet/unicorn', 'pet/animal-cow', { '1,2': G('#ffffff', '#ead9ff'), '3,2': G('#ffc861', '#f09a3e'), '13,3': G('#b98cff', '#8b5fe0'), '5,3': G('#ffc3dd', '#f59cc4') }],
];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const xf = (m, v, w) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * w);
const texCache = new Map();
async function pixels(tex) {
  const img = tex.getImage(); const key = Buffer.from(img).toString('base64').slice(-400) + img.length;
  if (!texCache.has(key)) { const { data, info } = await sharp(Buffer.from(img)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); texCache.set(key, { data, w: info.width, h: info.height }); }
  return texCache.get(key);
}

const chunks = []; let offset = 0;
function push(typed) { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength); const at = offset; chunks.push(b); offset += b.length; const pad = (4 - offset % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; } return at; }

const models = {};
async function bake(id, file, recolor) {
  const doc = await io.read(file), r = doc.getRoot();
  const nodes = r.listNodes(), idx = new Map(nodes.map((n, i) => [n, i])), parent = nodes.map(() => -1);
  nodes.forEach((n, i) => n.listChildren().forEach(c => { parent[idx.get(c)] = i; }));
  const clips = {}; let animated = false;
  for (const a of r.listAnimations()) {
    if (!CHAR_CLIPS.has(a.getName())) continue;
    const tracks = []; let dur = 0;
    for (const ch of a.listChannels()) {
      const s = ch.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), path = ch.getTargetPath();
      const stride = path === 'rotation' ? 4 : 3; dur = Math.max(dur, t[t.length - 1]);
      let still = true; for (let i = stride; i < v.length && still; i++) if (Math.abs(v[i] - v[i % stride]) > 1e-5) still = false;
      const n = still ? 1 : t.length;
      tracks.push([idx.get(ch.getTargetNode()), path[0], n, push(Float32Array.from(t.slice(0, n))), push(Float32Array.from(v.slice(0, n * stride)))]);
    }
    if (tracks.length) { clips[a.getName()] = { d: +dur.toFixed(4), t: tracks }; animated = true; }
  }
  const P = [], N = [], C = [], B = [], I = [], seen = new Map();
  for (const [ni, node] of nodes.entries()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const skin = node.getSkin(), joints = skin?.listJoints(), wm = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), mat = p.getMaterial();
      const tex = mat?.getBaseColorTexture(), px = tex ? await pixels(tex) : null, f = mat?.getBaseColorFactor() ?? [1, 1, 1, 1];
      const lin = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
      const J = skin && p.getAttribute('JOINTS_0'), W = skin && p.getAttribute('WEIGHTS_0'); const remap = [];
      for (let i = 0; i < pos.getCount(); i++) {
        const v = pos.getElement(i, []), n = nor ? nor.getElement(i, []) : [0, 1, 0]; let bone = ni, m = wm;
        if (J) { const j = J.getElement(i, []), w = W.getElement(i, []); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; const jn = joints[j[b]]; bone = idx.get(jn); m = mul(jn.getWorldMatrix(), skin.getInverseBindMatrices().getElement(j[b], [])); }
        const q = xf(m, v, 1), k = xf(m, n, 0), l = Math.hypot(...k) || 1;
        let c;
        if (px && uv) {
          const [u0, v0] = uv.getElement(i, []), u = ((u0 % 1) + 1) % 1, w = ((v0 % 1) + 1) % 1;
          const cell = Math.floor(u * 16) + ',' + Math.floor(w * 4), g = recolor?.[cell];
          if (g) { const t = w * 4 % 1, a = hex(g[0]), b = hex(g[1]); c = a.map((x, z) => Math.round(x + (b[z] - x) * t)); }
          else { const o = (Math.min(px.h - 1, Math.floor(w * px.h)) * px.w + Math.min(px.w - 1, Math.floor(u * px.w))) * 4; c = [px.data[o], px.data[o + 1], px.data[o + 2]]; }
        } else c = [lin(f[0]), lin(f[1]), lin(f[2])];
        const key = q.map(x => x.toFixed(4)) + '|' + k.map(x => (x / l).toFixed(2)) + '|' + c + '|' + bone;
        let at = seen.get(key); if (at === undefined) { at = P.length / 3; seen.set(key, at); P.push(...q); N.push(...k.map(x => Math.round(x / l * 127))); C.push(...c); B.push(bone); }
        remap.push(at);
      }
      const ix = p.getIndices(); const cnt = ix ? ix.getCount() : pos.getCount();
      for (let i = 0; i < cnt; i += 3) { const [a, b, c] = [0, 1, 2].map(k => remap[ix ? ix.getScalar(i + k) : i + k]); if (a !== b && b !== c && a !== c) I.push(a, b, c); }
    }
  }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const ext = Math.max(...hi.map((h, i) => h - lo[i]), 1e-6);
  const Q = Uint16Array.from(P, (v, i) => Math.round((v - lo[i % 3]) / ext * 65535)), vc = P.length / 3;
  models[id] = { n: vc, k: I.length, lo: lo.map(v => +v.toFixed(5)), e: ext, hi: hi.map(v => +v.toFixed(4)), p: push(Q), q: push(Int8Array.from(N)), c: push(Uint8Array.from(C)),
    i: push(vc > 65535 ? Uint32Array.from(I) : Uint16Array.from(I)),
    ...(animated ? { b: push(Uint8Array.from(B)), bones: nodes.map((n, i) => [n.getName(), parent[i], ...n.getTranslation(), ...n.getRotation(), ...n.getScale()].map(v => typeof v === 'number' ? +v.toFixed(6) : v)), clips } : {}) };
}

const files = {};
for (const [pre, dir, re] of KITS) {
  const list = execFileSync('find', [SRC + dir, '-iname', '*.glb']).toString().trim().split('\n').sort();
  for (const f of list) { const n = f.split('/').pop().replace(/\.glb$/, ''); if (re.test(n)) files[`${pre}/${n}`] = f; }
}
for (const [id, f] of Object.entries(files)) await bake(id, f);
for (const [id, base, map] of VARIANTS) await bake(id, files[base], map);
writeFileSync(OUT + 'models.bin', Buffer.concat(chunks)); writeFileSync(OUT + 'models.json', JSON.stringify(models));
console.log(Object.keys(models).length, 'models', (offset / 1e6).toFixed(2), 'MB bin', (statSync(OUT + 'models.json').size / 1e3).toFixed(0), 'KB json');
console.log('biggest', Object.entries(models).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([k, v]) => k + ':' + v.n).join(' '));
