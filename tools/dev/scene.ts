// 원하는 시점까지 빨리 돌려 그 장면을 보여 주는 창: /tools/dev/scene.html?stage=1-4&t=60&seed=1&live=0.6
import '../../src/fonts.css';
import { ModelStore } from '../../src/view/models';
import { loadTextures } from '../../src/view/gfx';
import { Stage } from '../../src/view/stage';
import { BattleView } from '../../src/view/battleview';
import { Battle, DT } from '../../src/sim/battle';
import { STAGE, STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected, human } from '../balance';
const q = new URLSearchParams(location.search), num = (k: string, d: number): number => Number(q.get(k) ?? d), id = q.get('stage') ?? '1-4', W = window as unknown as Record<string, unknown>;
await Promise.all(['700', '900'].map((w) => document.fonts.load(`${w} 40px Hahmlet`, '0123456789.만억KIV격상')));
const [store] = await Promise.all([ModelStore.load('/assets/models/'), loadTextures('/assets/tex/')]), g = new Stage(document.querySelector('#c')!, store); g.insets = { l: num('l', 0), r: num('r', 0), t: num('top', 0), b: num('b', 0) }; g.resize(innerWidth, innerHeight, devicePixelRatio);
const i0 = STAGES.findIndex((s) => s.id === id), st = STAGE[id], b = new Battle({ ...expected(i0, new Rng(3)), seed: num('seed', 1), stage: st, diff: 0 }), bot = human(), v = new BattleView(g, b); g.region(st.region); if (q.has('z')) { g.zoomK = num('z', 1); g.pan = { x: num('px', 0), z: num('pz', 0) }; }
const T = num('t', 60); while ((q.has('boss') ? !b.enemies.some((e) => e.boss && e.z < num('boss', 12)) : b.time < T) && !b.over) { bot.think(b); b.step(); b.ev.length = 0; } g.cut(); v.reset(b); if (q.has('sel') && b.units[0]) v.selected = b.units[num('sel', 0)].uid;
const names = [...new Set([...b.conf.deck.map((d) => d.id), ...b.units.map((u) => u.id), ...b.enemies.map((e) => e.def.model), 'skeleton'])]; await store.ready(names);
let acc = 0; const tick = (dt: number): void => { acc += dt; while (acc >= DT) { acc -= DT; v.pre(); if (!q.has('hold')) bot.think(b); v.drain(); b.step(); v.drain(); } g.update(dt); g.begin(); v.frame(dt, dt, acc / DT); };
const N = Math.round(num('live', 0.8) * 60); for (let i = 0; i < N; i++) tick(1 / 60); g.render(); g.render(); Object.assign(W, { b, g, v, step: (n: number) => { for (let i = 0; i < n; i++) tick(1 / 60); g.render(); } }); document.title = 'ready';
