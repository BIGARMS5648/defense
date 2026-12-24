// Self-improvement loop: measure with bot leagues → adjust tuning.json → measure again until it converges.
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { STAGES, type StageDef } from '../../src/data/stages';
const F = 'src/data/tuning.json', T = JSON.parse(readFileSync(F, 'utf8')), mode = process.argv[2] ?? 'stage', W = Math.min(4, cpus().length);
const pool = <R,>(jobs: object[]) => new Promise<R[]>(res => { const out: R[] = []; let i = 0, live = 0; for (let k = 0; k < Math.min(W, jobs.length); k++) { const c = fork('tools/balance/worker.ts', { execArgv: ['--import', 'tsx'] }); live++; const next = () => { if (i < jobs.length) c.send(jobs[i++]); else { c.kill(); if (--live === 0) res(out); } }; c.on('message', m => { out.push(m as R); next(); }); next(); } });
type SR = { id: string; hard: boolean; p: number; bm: number; win: number; t: number };
async function stages(hard: boolean, n: number) {
  const a3 = process.argv[3] ?? 'all', sel = STAGES.filter(s => a3 === 'all' || a3 === 'r' + s.region || a3.split(',').includes(s.id));
  // Difficulty targets: chance that the bots win at the level a player normally arrives with.
  const goal = (s: StageDef) => hard ? (s.boss ? 0.55 : 0.65) : s.region === 1 ? (s.n < 4 ? 0.98 : s.boss ? 0.9 : 0.95) : (s.region === 2 ? 0.92 : 0.87) - (s.boss ? 0.1 : 0);
  const r = await pool<SR>(sel.map(s => ({ k: 'stage', id: s.id, hard, off: n * 1000, p0: (hard ? T.hard : T.stage)[s.id] ?? 2, bm0: (hard ? T.hardBase : T.base)[s.id] ?? 1, target: goal(s) })));
  if (!hard) for (const x of r) if (x.t) (T.time ??= {})[x.id] = Math.round(x.t / 5) * 5;
  for (const x of r) { (hard ? T.hard : T.stage)[x.id] = x.p; (hard ? T.hardBase : T.base)[x.id] = x.bm; }
  const by = (a: SR, b: SR) => STAGES.findIndex(s => s.id === a.id) - STAGES.findIndex(s => s.id === b.id); r.sort(by);
  console.log((hard ? 'HARD ' : 'STAGE ') + r.map(x => `${x.id} p${x.p.toFixed(2)} b${x.bm.toFixed(1)} w${Math.round(x.win * 100)} t${Math.round(x.t)}`).join(' | '));
}
async function league(rounds: number) {
  const mult: Record<string, number> = {}, evo: Record<string, number> = {}, picks = STAGES.filter(s => s.region >= 3 && s.goal.k !== 'escort' && T.stage[s.id]).filter((_, i) => i % 3 === 0).map(s => [s.id, T.stage[s.id] * 1.6]);
  for (let r = 0; r < rounds; r++) {
    const res = await pool<{ wins: number; n: number; acc: Record<string, [number, number]> }>([...Array(16).keys()].map(k => ({ k: 'league', seed: 1000 * r + k + 1, n: 170, mult, evo, stages: picks, level: 28 })));
    const acc: Record<string, [number, number]> = {}; let w = 0, n = 0; for (const x of res) { w += x.wins; n += x.n; for (const [k, [a, b]] of Object.entries(x.acc)) { const e = acc[k] ??= [0, 0]; e[0] += a; e[1] += b; } }
    const lift = (k: string) => { const [a, b] = acc[k] ?? [1, 0]; return b / a - (w - b) / Math.max(1, n - a); }, pets = Object.keys(acc).filter(k => k[0] === 'p').sort((a, b) => lift(b) - lift(a)), spread = lift(pets[0]) - lift(pets[pets.length - 1]);
    const line = `league round ${r + 1}: win ${(w / n * 100).toFixed(1)}% spread ${(spread * 100).toFixed(1)}pt | ` + pets.map(k => `${k.slice(2)} ${(lift(k) * 100).toFixed(0)}`).join(', '); console.log(line); appendFileSync('docs/balance-log.md', '- ' + line + '\n');
    const gap = (id: string) => { const a = acc[`e:${id}:1`], b = acc[`e:${id}:2`]; return a[1] / a[0] - b[1] / b[0]; };
    if (r === rounds - 1) { console.log('evo gaps', pets.map(k => { const id = k.slice(2), a = acc[`e:${id}:1`], b = acc[`e:${id}:2`]; return `${id} ${((a[1] / a[0] - b[1] / b[0]) * 100).toFixed(0)}`; }).join(', ')); console.log('recipes', Object.keys(acc).filter(k => k[0] === 'r').map(k => `${k.slice(2)} n${acc[k][0]} ${(lift(k) * 100).toFixed(0)}`).join(', ')); }
    else for (const k of pets) { const id = k.slice(2), g = gap(id) * 0.35; evo[id + 1] = (evo[id + 1] ?? 1) * Math.exp(-g); evo[id + 2] = (evo[id + 2] ?? 1) * Math.exp(g); mult[id] = Math.min(1.6, Math.max(0.65, (mult[id] ?? 1) * Math.exp(-lift(k) * 0.9))); }
  }
  for (const [id, m] of Object.entries(mult)) T.pet[id] = +Math.min(1.9, Math.max(0.55, (T.pet[id] ?? 1) * m)).toFixed(3);
  T.evo ??= {}; for (const [id, m] of Object.entries(evo)) T.evo[id] = +Math.min(1.35, Math.max(0.75, (T.evo[id] ?? 1) * m)).toFixed(3);
}
const t0 = Date.now(); if (mode === 'stage') await stages(false, +(process.argv[4] ?? 1)); if (mode === 'hard') await stages(true, +(process.argv[4] ?? 1)); if (mode === 'league') await league(+(process.argv[3] ?? 4));
writeFileSync(F, JSON.stringify(T, null, 1)); console.log('sec', ((Date.now() - t0) / 1000).toFixed(1));
