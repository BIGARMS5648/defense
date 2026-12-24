/** 단계별 체력 배율을 정한다. 자동 플레이어가 반쯤 이기는 한계를 찾은 뒤 단계 순서에 맞춰 낮춘다. */
import { writeFileSync } from 'node:fs';
import { Battle } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';

const N = +(process.argv[2] ?? 14), part = +(process.argv[3] ?? -1), parts = 4;
export const factor = (i: number): number => { const k = i % 6; return (0.4 + 0.3 * Math.min(1, i / 22)) * [0.92, 0.96, 1, 1, 1.03, 1.08][k]; };
function rate(i: number, hp: number): number {
  let w = 0; for (let s = 0; s < N; s++) { const b = new Battle({ ...expected(i, new Rng(s * 77 + 5)), seed: s + 1, stage: { ...STAGES[i], hp }, hard: 0 }), bot = new Bot(1); while (!b.over && b.time < 900) { bot.think(b); b.step(); b.ev.length = 0; } if (b.over === 'win') w++; } return w / N;
}
const out: Record<string, number> = {};
STAGES.forEach((s, i) => { if (part >= 0 && i % parts !== part) return; let lo = 0.2, hi = 12; for (let k = 0; k < 6; k++) { const m = Math.sqrt(lo * hi); if (rate(i, m) >= 0.5) lo = m; else hi = m; } out[s.id] = +(Math.sqrt(lo * hi) * factor(i)).toFixed(3); });
writeFileSync(process.argv[4] ?? '/dev/stdout', JSON.stringify(out));
