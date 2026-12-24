import { PETS } from '../../src/data/pets';
import { STAGE, stageIndex, expectedLevel, stageConfig } from '../../src/data/stages';
import { hash, Rng } from '../../src/sim/rng';
import type { CardSpec } from '../../src/sim/types';
import { play, playerMods, setup } from './lab';
export type Job = { k: 'stage'; id: string; hard: boolean; target: number; n: number; lo: number; hi: number } | { k: 'league'; seed: number; n: number; mult: Record<string, number>; stages: [string, number][]; level: number };
const raw = Object.fromEntries(Object.values(PETS).map(p => [p.id, [p.hp, p.atk]]));
process.on('message', (j: Job) => {
  if (j.k === 'stage') {
    const s = STAGE[j.id]; let lo = Math.log(j.lo), hi = Math.log(j.hi), bm = 1, p = 1, last = { win: 0, t: 0, front: 0 };
    const go = (n: number, off: number) => { let w = 0, t = 0, tw = 0; for (let k = 0; k < n; k++) { const c = setup(s, off + k, p, j.hard); c.enemyHp = Math.round(c.enemyHp * bm); const r = play(c, k); w += +r.win; if (r.win) { t += r.t; tw++; } } return { win: w / n, t: tw ? t / tw : 0, front: 0 }; };
    // Three nested passes: find power, correct fight length through gate health, then re-find power in a tighter window.
    for (const [its, span] of [[6, 0], [5, 0.9], [5, 0.5]] as const) {
      if (span) { const c = (lo + hi) / 2; lo = c - span; hi = c + span; if (s.goal.k === 'siege' && last.t) bm = Math.min(5, Math.max(0.5, bm * Math.min(2.2, Math.max(0.6, 128 / last.t)))); }
      for (let it = 0; it < its; it++) { p = Math.exp((lo + hi) / 2); const r = go(j.n, it * 50 + span * 1000); if (r.t) last = r; if (r.win >= j.target) lo = Math.log(p); else hi = Math.log(p); }
    }
    p = Math.exp((lo + hi) / 2); last = go(j.n * 2, 1000);
    process.send!({ id: j.id, hard: j.hard, p: +p.toFixed(3), bm: +bm.toFixed(3), ...last });
  } else {
    for (const [id, [h, a]] of Object.entries(raw)) { const m = j.mult[id] ?? 1; PETS[id].hp = h * m; PETS[id].atk = a * m; }
    const r = new Rng(j.seed), ids = Object.keys(PETS), acc: Record<string, [number, number]> = {}; let wins = 0; const add = (k: string, w: boolean) => { const e = acc[k] ??= [0, 0]; e[0]++; if (w) e[1]++; };
    for (let n = 0; n < j.n; n++) {
      const [sid, pw] = j.stages[n % j.stages.length], s = STAGE[sid], deckIds = r.shuffle(ids).slice(0, 8), deck: CardSpec[] = deckIds.map(id => ({ id, level: j.level, evo: r.chance(0.5) ? 1 : 2 }));
      const base = stageConfig(s, false, hash(j.seed, n)), k = pw / base.power.hp, lv = (1 + 0.1 * (j.level - 1)) / (1 + 0.1 * (expectedLevel(stageIndex(s)) - 1)), q = pw * lv;
      const res = play({ ...base, enemyHp: Math.round(base.enemyHp * k * lv), power: { hp: q, atk: Math.pow(q, 0.85) }, deck, maestro: ['drumroll', 'hymn', 'firework'], mods: playerMods(stageIndex(s)) }, n);
      wins += +res.win; for (const d of deck) { add('p:' + d.id, res.win); add(`e:${d.id}:${d.evo}`, res.win); } for (const rc of res.b.stats.recipes) add('r:' + rc, res.win);
    }
    process.send!({ league: true, wins, n: j.n, acc });
  }
});
