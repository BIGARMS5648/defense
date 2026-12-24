/** 웨이브 증가율을 바꿔 가며, 자동 플레이어가 반쯤 이기는 체력에서 '어디서 죽는지'와 '이긴 판이 얼마나 아슬아슬했는지'를 본다.
 *  npx tsx tools/dev/curve.ts 증가율 단계,단계 [판수] */
import { Battle, CURVE } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGE, STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';
const [g = '1.36', ids = '1-3,2-3', n = '20'] = process.argv.slice(2); CURVE.grow = +g; const N = +n;
const run = (id: string, hp: number, s: number): { win: boolean; wave: number; load: number[]; wall: number[] } => {
  const i = STAGES.indexOf(STAGE[id]), b = new Battle({ ...expected(i, new Rng(s * 77 + 5)), seed: s + 1, stage: { ...STAGES[i], hp }, hard: 0 }), bot = new Bot(1); const load: number[] = [], wall: number[] = [];
  while (!b.over && b.time < 900) { bot.think(b); b.step(); b.ev.length = 0; const w = b.wave; if (w >= 0) { const near = b.enemies.reduce((m, e) => Math.min(m, e.z), 99); load[w] = Math.min(load[w] ?? 99, near); wall[w] = b.wall / b.wallMax; } }
  return { win: b.over === 'win', wave: b.wave + 1, load, wall };
};
for (const id of ids.split(',')) {
  let lo = 0.05, hi = 20; for (let k = 0; k < 6; k++) { const m = Math.sqrt(lo * hi); let w = 0; for (let s = 0; s < 10; s++) if (run(id, m, s).win) w++; if (w >= 5) lo = m; else hi = m; } const hp = Math.sqrt(lo * hi);
  const show = (h: number): string => { const rs = Array.from({ length: N }, (_, s) => run(id, h, s + 50)), dead = rs.filter((r) => !r.win).map((r) => r.wave).sort((a, b) => a - b), W = STAGE[id].waves; const touch = Array.from({ length: W }, (_, w) => { const v = rs.filter((r) => r.load[w] !== undefined); return v.length ? Math.round((v.filter((r) => r.load[w] < 0.9).length / v.length) * 9.9) : 0; }).join(''); const wl = rs.filter((r) => r.win).map((r) => r.wall.at(-1) ?? 0); return `이김 ${rs.length - dead.length}/${N} 죽은 웨이브 ${dead.join(',') || '-'} 성벽까지 온 웨이브(0~9) ${touch} 남은 성벽 ${wl.length ? Math.round((wl.reduce((a, b) => a + b, 0) / wl.length) * 100) : '-'}%`; };
  console.log(`증가 ${g} ${id} hp50=${hp.toFixed(2)} | ${show(hp)}\n   ×0.6 | ${show(hp * 0.6)}`);
}
