/** 판단 하나를 끄거나 켜면 승률이 얼마나 바뀌는지 본다: npx tsx tools/dev/ablate.ts 갈래 판수 체력배수 파일 / report 파일들 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Battle } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';
const V: [string, number, Partial<Bot['o']>][] = [['기본', 1, {}], ['서툼', 0, {}], ['일찍 부르기 끔', 1, { call: false }], ['배치 끔', 1, { arrange: false }], ['팔자 물려주기 안 봄', 1, { inherit: false }], ['소원 끔', 1, { wish: false }], ['팔자 아무거나', 1, { palja: false }], ['왕 기술 끔', 1, { kings: false }], ['느린 손', 1, { quick: false }], ['고수', 2, {}], ['고수, 인연 안 봄', 2, { bonds: false }], ['고수, 칸 안 봄', 2, { tiles: false }], ['고수, 소원 끔', 2, { wish: false }]];
const [m, n = '30', k = '1.7', file = '', only = ''] = process.argv.slice(2);
if (m !== 'report') {
  const out: Record<string, number[]> = {}; const si = [9, 15, 20, 26, 28, 33];
  V.filter((v) => !only || only.split(',').includes(v[0])).forEach(([name, sk, o]) => { const r: number[] = []; for (const i of si) for (let s = 0; s < +n; s++) { const seed = +m * 1000 + s; const b = new Battle({ ...expected(i, new Rng(seed * 91 + 11)), seed: seed + 9000, stage: { ...STAGES[i], hp: STAGES[i].hp * +k }, hard: 0 }), bot = new Bot(sk, o); while (!b.over && b.time < 900) { bot.think(b); b.step(); b.ev.length = 0; } r.push(b.over === 'win' ? 1 : 0); } out[name] = r; }); writeFileSync(file, JSON.stringify(out));
} else { const all: Record<string, number[]> = {}; for (const f of process.argv.slice(3)) for (const [q, v] of Object.entries(JSON.parse(readFileSync(f, 'utf8')) as Record<string, number[]>)) (all[q] ??= []).push(...v); const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length; const b = mean(all['기본']); for (const [q, v] of Object.entries(all)) console.log(`${q.padEnd(16)} ${(mean(v) * 100).toFixed(0)}%  (${((mean(v) - b) * 100).toFixed(0)}p, ±${(100 * Math.sqrt(0.5 / v.length)).toFixed(0)})  ${v.length}판`); }
