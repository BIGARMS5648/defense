import { PETS } from '../../src/data/pets';
import { STAGE, stageIndex, expectedLevel, stageConfig } from '../../src/data/stages';
import { hash, Rng } from '../../src/sim/rng';
import type { CardSpec } from '../../src/sim/types';
import { play, playerMods, policyFor, setup } from './lab';
export type Job = { k: 'stage'; id: string; hard: boolean; target: number; p0: number; bm0: number; off: number } | { k: 'league'; seed: number; n: number; mult: Record<string, number>; evo: Record<string, number>; stages: [string, number][]; level: number };
const raw = Object.fromEntries(Object.values(PETS).map(p => [p.id, [p.hp, p.atk, p.evos.map(e => [e.hp ?? 0, e.atk ?? 0])]])) as Record<string, [number, number, number[][]]>;
process.on('message', (j: Job) => {
  if (j.k === 'stage') {
    // Every battle fought feeds one logistic fit of win chance against log power. A bisection on small win rates would chase noise.
    const s = STAGE[j.id], data: [number, number][] = []; let mu = Math.log(j.p0), bm = j.bm0, seed = 0, times: number[] = []; const goalT = s.region === 1 ? 85 + s.n * 3 : 128;
    const fight = (x: number) => { const k = seed++, p = Math.exp(x), c = setup(s, k + j.off, p, j.hard); c.enemyHp = Math.round(c.enemyHp * bm); return play(c, policyFor(s, k)); };
    const fit = () => { let a = 0, c = 5; for (let it = 0; it < 60; it++) { let g0 = 0, g1 = 0, h00 = 1e-3, h01 = 0, h11 = 0.04; g1 -= (c - 5) * 0.04; for (const [x, w] of data) { const z = x - mu, q = 1 / (1 + Math.exp(c * z - a)), v = q * (1 - q); g0 += w - q; g1 -= (w - q) * z; h00 += v; h01 -= v * z; h11 += v * z * z; } const det = h00 * h11 - h01 * h01, da = (h11 * g0 - h01 * g1) / det, dc = (h00 * g1 - h01 * g0) / det; a += Math.max(-2, Math.min(2, da)); c = Math.max(1.5, Math.min(30, c + Math.max(-2, Math.min(2, dc)))); } return mu + (a - Math.log(j.target / (1 - j.target))) / c; };
    for (const [n, span] of [[40, 0.9], [40, 0.6], [56, 0.35]] as const) {
      times = []; for (let k = 0; k < n; k++) { const x = mu + (2 * (k + 0.5) / n - 1) * span, r = fight(x); data.push([x, +r.win]); if (r.win && Math.abs(x - mu) < 0.3) times.push(r.t); }
      const next = Math.max(mu - span, Math.min(mu + span, fit())); if (span > 0.4 && s.goal.k === 'siege' && times.length > 2) { const t = times.reduce((q, w) => q + w, 0) / times.length, f = Math.min(1.9, Math.max(0.6, goalT / t)), nb = Math.min(6, Math.max(0.3, bm * f)); if (Math.abs(nb / bm - 1) > 0.12) data.length = 0; bm = nb; } mu = next;
    }
    const chk = [...Array(24)].map(() => fight(mu)), won = chk.filter(r => r.win).map(r => r.t).sort((x, y) => x - y);
    process.send!({ id: j.id, hard: j.hard, p: +Math.exp(mu).toFixed(3), bm: +bm.toFixed(3), win: won.length / chk.length, t: won.length ? won[won.length >> 1] : 0 });
  } else {
    for (const [id, [h, a, ev]] of Object.entries(raw)) { const m = j.mult[id] ?? 1; PETS[id].hp = h * m; PETS[id].atk = a * m; ev.forEach(([eh, ea], i) => { const q = j.evo[id + (i + 1)] ?? 1; PETS[id].evos[i].hp = (1 + eh) * q - 1; PETS[id].evos[i].atk = (1 + ea) * q - 1; }); }
    const r = new Rng(j.seed), ids = Object.keys(PETS), acc: Record<string, [number, number]> = {}; let wins = 0; const add = (k: string, w: boolean) => { const e = acc[k] ??= [0, 0]; e[0]++; if (w) e[1]++; };
    for (let n = 0; n < j.n; n++) {
      const [sid, pw] = j.stages[n % j.stages.length], s = STAGE[sid], deckIds = r.shuffle(ids).slice(0, 8), deck: CardSpec[] = deckIds.map(id => ({ id, level: j.level, evo: r.chance(0.5) ? 1 : 2 }));
      const base = stageConfig(s, false, hash(j.seed, n)), k = pw / base.power.hp, lv = (1 + 0.1 * (j.level - 1)) / (1 + 0.1 * (expectedLevel(stageIndex(s)) - 1)), q = pw * lv;
      const res = play({ ...base, enemyHp: Math.round(base.enemyHp * k * lv), power: { hp: q, atk: Math.pow(q, 0.85) }, deck, maestro: ['drumroll', 'hymn', 'firework'], mods: playerMods(stageIndex(s)) }, n % 3);
      wins += +res.win; for (const d of deck) { add('p:' + d.id, res.win); add(`e:${d.id}:${d.evo}`, res.win); } for (const rc of res.b.stats.recipes) add('r:' + rc, res.win);
    }
    process.send!({ league: true, wins, n: j.n, acc });
  }
});
