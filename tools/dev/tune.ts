/** 단계별 체력 배율을 정한다. 자동 플레이어로 여러 체력에서 싸워 보고 승률 곡선(로지스틱)을 맞춘 뒤, 목표 승률이 나오는 체력을 고른다.
 *  npx tsx tools/dev/tune.ts 판수 갈래 파일 */
import { writeFileSync } from 'node:fs';
import { Battle } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGES } from '../../src/data/stages';
import { Rng } from '../../src/core/rng';
import { expected } from '../balance';
const N = +(process.argv[2] ?? 90), part = +(process.argv[3] ?? -1), parts = 4;
/** 처음 도착한 보통 플레이어가 이길 확률. 지역이 갈수록, 지역 안에서는 대장 단계에 가까울수록 낮아진다. */
export const target = (i: number): number => 0.965 - 0.05 * Math.floor(i / 6) - [0, 0.005, 0.01, 0.02, 0.025, 0.07][i % 6];
const play = (i: number, hp: number, s: number): number => { const b = new Battle({ ...expected(i, new Rng(s * 77 + 5)), seed: s + 1, stage: { ...STAGES[i], hp }, hard: 0 }), bot = new Bot(1); while (!b.over && b.time < 900) { bot.think(b); b.step(); b.ev.length = 0; } return b.over === 'win' ? 1 : 0; };
/** P(이김) = 1/(1+exp(-(a - k·x))), x = ln 체력. 기울기는 있을 법한 값(2.4) 쪽으로 약하게 당긴다. */
function fit(xs: number[], ys: number[]): { a: number; k: number } { let a = 1, k = 2.4; for (let it = 0; it < 60; it++) { let ga = 0, gk = 0, haa = 1e-6, hak = 0, hkk = 1e-6; xs.forEach((x, i) => { const p = 1 / (1 + Math.exp(-(a - k * x))), d = ys[i] - p, w = p * (1 - p); ga += d; gk -= d * x; haa += w; hak -= w * x; hkk += w * x * x; }); gk -= (k - 2.4) * 8; hkk += 8; const det = haa * hkk - hak * hak; if (det < 1e-9) break; a += Math.max(-1, Math.min(1, (hkk * ga - hak * gk) / det)); k += Math.max(-0.5, Math.min(0.5, (haa * gk - hak * ga) / det)); k = Math.max(0.6, k); } return { a, k }; }
const out: Record<string, [number, number]> = {};
STAGES.forEach((st, i) => {
  if (part >= 0 && i % parts !== part) return; const xs: number[] = [], ys: number[] = []; const r = new Rng(i + 1); let s = 0; const T = target(i), lt = Math.log(T / (1 - T));
  for (let n = 0; n < N; n++) { let x: number; if (n < 20) x = Math.log(0.08) + (n / 19) * Math.log(6 / 0.08); else { const f = fit(xs, ys), at = (f.a - lt) / f.k, mid = f.a / f.k; x = (at * 0.6 + mid * 0.4) + (r.next() - 0.5) * 1.6; } xs.push(x); ys.push(play(i, Math.exp(x), s++)); }
  const f = fit(xs, ys); out[st.id] = [+Math.exp((f.a - lt) / f.k).toFixed(3), +f.k.toFixed(2)];
});
writeFileSync(process.argv[4] ?? '/dev/stdout', JSON.stringify(out));
