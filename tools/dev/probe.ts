/** 자동 플레이어로 한 단계를 여러 판 돌려 본 결과를 표로 보여 준다: npx tsx tools/dev/probe.ts 1-1,3-4 [판수] [체력배율] [실력] */
import { Battle } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGE, STAGES } from '../../src/data/stages';
import { ROSTER } from '../../src/data/mercs';
import { PALJAS } from '../../src/data/palja';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';

const [ids = '1-1', n = '6', k = '0', skill = '1'] = process.argv.slice(2);
for (const id of ids === 'all' ? STAGES.map((s) => s.id) : ids.split(',')) {
  let win = 0, wall = 0, time = 0, sum = 0, star = 0, gold = 0, fused = 0, merges = 0, bonds = 0, jack = 0, charms = 0, wv = 0; const N = +n, die: number[] = [], dealt: Record<string, number> = {};
  for (let s = 0; s < N; s++) {
    const st = { ...STAGE[id] }; if (+k) st.hp = +k; const b = new Battle({ ...expected(STAGES.indexOf(STAGE[id]), new Rng(s * 77 + 5)), seed: s + 1, stage: st, hard: 0 }), bot = new Bot(+skill);
    while (!b.over && b.time < 1200) { bot.think(b); b.step(); b.ev.length = 0; }
    if (b.over === 'win') { win++; wall += b.wall / b.wallMax; } else die.push(b.wave + 1); time += b.time; sum += b.count.summons; star += b.count.topStar; gold += b.count.earned; fused += b.count.fused; merges += b.count.merges; bonds += b.count.maxBonds; jack += b.count.jackpots; charms += b.charms; wv += b.wave + 1;
    for (const [m, d] of Object.entries(b.dealt)) dealt[m] = (dealt[m] ?? 0) + d;
  }
  const f = (x: number): string => (x / N).toFixed(1); const top = Object.entries(dealt).sort((a, b) => b[1] - a[1]), tot = top.reduce((a, b) => a + b[1], 0);
  console.log(`${id} hp ${(+k || STAGE[id].hp).toFixed(2)} win ${win}/${N} wall ${win ? ((wall / win) * 100).toFixed(0) : '-'}% time ${f(time)}s summons ${f(sum)} merges ${f(merges)} top★ ${f(star)} gold ${f(gold)} fused ${f(fused)} jackpots ${f(jack)} charms ${f(charms)} bonds ${f(bonds)} died@${die.join('/')} | ${top.slice(0, 5).map(([m, d]) => `${m} ${((d / tot) * 100).toFixed(0)}%`).join(' ')}`);
}
void ROSTER; void PALJAS;
