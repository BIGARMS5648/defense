import '../../src/fonts.css';
import { ModelStore } from '../../src/view/models';
import { Stage } from '../../src/view/stage';
import { BattleView } from '../../src/view/battleview';
import { Battle, DT } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGE, STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';
import { MODEL } from '../../src/data/mercs';
/** 원하는 시점까지 빨리 돌려 그 장면을 보여 준다: ?stage=1-4&t=60&seed=1&live=0.6 */
const q = new URLSearchParams(location.search), id = q.get('stage') ?? '1-4', T = Number(q.get('t') ?? 60), live = Number(q.get('live') ?? 0.7);
await Promise.all([document.fonts.load('40px "Bagel Fat One"', '0123456789.만억K대박!압류')]);
const store = await ModelStore.load('/assets/models/'), g = new Stage(document.querySelector('#c')!, store);
g.insets = { l: Number(q.get('l') ?? 0), r: Number(q.get('r') ?? 0), t: Number(q.get('top') ?? 70), b: Number(q.get('b') ?? 150) }; g.resize(innerWidth, innerHeight, 1);
const st = STAGE[id], b = new Battle({ ...expected(STAGES.indexOf(st), new Rng(3)), seed: Number(q.get('seed') ?? 1), stage: st, hard: 0 }), bot = new Bot(1), v = new BattleView(g, b); g.world.set(st.region);
await store.ready([...g.world.models(st.region), ...b.conf.deck.map((d) => MODEL[d.id] ?? d.id), 'king']);
while (b.time < T && !b.over) { bot.think(b); b.step(); b.ev.length = 0; } g.cut();
const N = Math.round(live * 60); let acc = 0; for (let i = 0; i < N; i++) { acc += 1 / 60; while (acc >= DT) { acc -= DT; v.pre(); bot.think(b); v.drain(); b.step(); v.drain(); } g.update(1 / 60); g.begin(); v.frame(1 / 60, 1 / 60, acc / DT); if (i >= N - 2) g.render(); }
(window as any).b = b; document.title = 'ready';
