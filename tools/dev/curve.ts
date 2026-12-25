/** 웨이브 증가율을 바꿔 가며, 자동 플레이어가 반쯤 이기는 체력에서 '어디서 죽는지'와 '얼마나 아슬아슬한지'를 본다.
 *  npx tsx tools/dev/curve.ts 증가율 뒤쪽증가율 전장,전장 [판수] */
import { Battle, CURVE } from '../../src/sim/battle';
import { STAGE, STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected, human } from '../balance';
const [g = '1.55', l = '1.32', ids = '1-5,2-5', n = '16'] = process.argv.slice(2); CURVE.grow = +g; CURVE.late = +l; const N = +n;
interface R { win: boolean; wave: number; near: number[]; wall: number[]; units: number[]; star: number[]; time: number }
const run = (id: string, hp: number, s: number): R => {
  const i = STAGES.indexOf(STAGE[id]), b = new Battle({ ...expected(i, new Rng(s * 77 + 5)), seed: s + 1, stage: { ...STAGES[i], hp }, rules: STAGES[i].rules }), bot = human(), near: number[] = [], wall: number[] = [], units: number[] = [], star: number[] = [];
  while (!b.over && b.time < 1200) { bot.think(b); b.step(); b.ev.length = 0; const w = b.wave; if (w >= 0) { near[w] = Math.min(near[w] ?? 99, b.enemies.reduce((m, e) => Math.min(m, e.z), 99)); wall[w] = b.wall / b.wallMax; units[w] = b.units.length; star[w] = Math.max(...b.units.map((u) => u.star), 0); } }
  return { win: b.over === 'win', wave: b.wave + 1, near, wall, units, star, time: b.time };
};
const avg = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
for (const id of ids.split(',')) {
  let lo = 0.05, hi = 60; for (let k = 0; k < 6; k++) { const m = Math.sqrt(lo * hi); let w = 0; for (let s = 0; s < 8; s++) if (run(id, m, s).win) w++; if (w >= 4) lo = m; else hi = m; } const hp = Math.sqrt(lo * hi), W = STAGE[id].waves;
  const show = (h: number): string => { const rs = Array.from({ length: N }, (_, s) => run(id, h, s + 50)), dead = rs.filter((r) => !r.win).map((r) => r.wave).sort((a, b) => a - b), col = (f: (r: R) => number[]): string => Array.from({ length: W }, (_, w) => { const v = rs.flatMap((r) => (f(r)[w] === undefined ? [] : [f(r)[w]])); return v.length ? avg(v).toFixed(f === W2 ? 2 : 1) : '-'; }).join(' '); return `이김 ${rs.filter((r) => r.win).length}/${N} 진 웨이브 ${dead.join(',')} 시간 ${avg(rs.map((r) => r.time)).toFixed(0)}\n     가까움 ${col((r) => r.near)}\n     성벽 ${col(W2)}\n     용병 ${col((r) => r.units)} 별 ${col((r) => r.star)}`; };
  const W2 = (r: R): number[] => r.wall; console.log(`증가 ${g}/${l} ${id} 반반 체력=${hp.toFixed(2)} | ${show(hp)}\n   ×0.6 | ${show(hp * 0.6)}`);
}
