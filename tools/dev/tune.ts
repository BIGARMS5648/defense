/** 전장별 체력 배율을 정한다. 자동 플레이어로 여러 체력에서 싸워 보고 승률 곡선(로지스틱)을 맞춘 뒤, 목표 승률이 나오는 체력을 고른다.
 *  npx tsx tools/dev/tune.ts 판수 갈래 갈래수 파일 */
import { writeFileSync } from 'node:fs';
import { STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected, play } from '../balance';
const N = +(process.argv[2] ?? 20), part = +(process.argv[3] ?? 0), parts = +(process.argv[4] ?? 4);
/** 처음 도착한 보통 플레이어가 이길 확률. 지역이 갈수록 낮아지고, 부관과 군주에서 한 번 더 꺾인다. */
export const target = (i: number): number => 0.96 - 0.04 * Math.floor(i / 8) - [0, 0.005, 0.01, 0.045, 0.015, 0.02, 0.025, 0.09][i % 8];
const once = (i: number, hp: number, s: number): number => (play({ ...expected(i, new Rng(s * 77 + 5)), seed: s + 1, stage: { ...STAGES[i], hp }, rules: STAGES[i].rules }).over === 'win' ? 1 : 0);
/** P(이김) = 1/(1+exp(-(a - k·x))), x = ln 체력. 기울기는 있을 법한 값(2.2) 쪽으로, 가운데는 처음 짐작 쪽으로 약하게 당긴다. */
function fit(xs: number[], ys: number[], m0: number): { m: number; k: number } { let best = { m: m0, k: 2.2 }, bv = -1e9; for (let m = m0 - 2.5; m <= m0 + 2.5; m += 0.05) for (let k = 1.2; k <= 4; k += 0.4) { let v = -0.25 * ((m - m0) / 0.9) ** 2 - 0.5 * ((k - 2.2) / 0.7) ** 2; xs.forEach((x, i) => { const z = k * (m - x), p = 1 / (1 + Math.exp(-z)); v += Math.log(Math.max(1e-6, ys[i] ? p : 1 - p)); }); if (v > bv) { bv = v; best = { m, k }; } } return best; }
const out: Record<string, [number, number]> = {}; let guess = Math.log(4.5);
STAGES.forEach((st, i) => {
  if (i % parts !== part) return; const xs: number[] = [], ys: number[] = [], r = new Rng(i + 1), T = target(i), lt = Math.log(T / (1 - T)); let f = { m: guess, k: 2.2 };
  for (let n = 0; n < N; n++) { const x = n < 5 ? guess + [0, 0.9, -0.9, 0.45, -0.45][n] : f.m - (lt / f.k) * r.next() * 0.9 + (r.next() - 0.5) * 0.8; xs.push(x); ys.push(once(i, Math.exp(x), n + i * 100)); if (n > 3) f = fit(xs, ys, guess); }
  out[st.id] = [+f.m.toFixed(3), +f.k.toFixed(2)]; guess = f.m; writeFileSync(process.argv[5] ?? '/dev/stdout', JSON.stringify(out));
});
