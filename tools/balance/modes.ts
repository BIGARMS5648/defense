// Difficulty check for everything outside the main map, played headlessly by the bots.
//   npx tsx tools/balance/modes.ts tour <rank> [runs] | daily [days] | endless | trials
import { TRIALS, trialConfig } from '../../src/data/meta';
import { petsAt } from '../../src/data/progress';
import { Rng, hash } from '../../src/sim/rng';
import * as T from '../../src/meta/tour';
import { deckFor, play, playerMods } from './lab';
const [mode, arg, arg2] = process.argv.slice(2), pc = (x: number) => Math.round(x * 100) + '%', mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
/** A sensible but not perfect traveller: heals when hurt, otherwise takes boons and trains. */
function travel(seed: number, asc: number) {
  const t = T.startTour(seed, asc, T.BANDS[seed % T.BANDS.length].id), r = new Rng(hash('trav', seed)), times: number[] = []; let step = 0, died = '';
  while (t.phase !== 'over' && step++ < 400) {
    if (t.phase === 'map') { const go = T.reachable(t), hurt = t.gate < 0.5, val = (i: number) => { const k = t.nodes[i].kind; return (k === 'rest' ? (hurt ? 5 : 1) : k === 'shop' ? (t.gold >= 60 ? 3 : 0) : k === 'event' ? 2 : k === 'elite' ? (hurt ? -2 : 2.2) : 1.5) + r.next(); }; T.enter(t, [...go].sort((a, b) => val(b) - val(a))[0]); }
    else if (t.phase === 'battle') { const n = t.nodes[t.at], res = play(T.tourConfig(t), seed % 3, 300); times.push(res.t); T.battleDone(t, res.b); if (!res.win) died = `${t.act + 1}-${n.kind}`; }
    else if (t.phase === 'reward') { const p = t.offer.findIndex(o => o.k === 'pet'); T.takeReward(t, p >= 0 && t.deck.length < 7 ? p : r.int(t.offer.length)); }
    else if (t.phase === 'event') T.choose(t, r.int(2)); else if (t.phase === 'rest') T.rest(t, t.gate < 0.6 ? 'heal' : 'train', r.int(t.deck.length));
    else { t.shop.forEach((_, i) => T.buy(t, i)); if (t.gate < 0.7) T.repair(t); T.leaveShop(t); }
  }
  if (step >= 400) throw new Error(`run ${seed} never ended in phase ${t.phase}`); return { won: t.won, died, times, act: t.act, deck: t.deck.length, enc: t.encores.length };
}
if (mode === 'tour') {
  const asc = +(arg ?? 0), n = +(arg2 ?? 24), res = Array.from({ length: n }, (_, i) => travel(i + 1, asc)), by: Record<string, number> = {}; res.forEach(r => { if (r.died) by[r.died] = (by[r.died] ?? 0) + 1; });
  console.log(`tour rank ${asc}: finished ${pc(res.filter(r => r.won).length / n)}, passed act 1 ${pc(res.filter(r => r.act > 0).length / n)}, act 2 ${pc(res.filter(r => r.act > 1).length / n)}; fights ${mid(res.map(r => r.times.length))}, median fight ${Math.round(mid(res.flatMap(r => r.times)))}s, full run ${Math.round(mid(res.filter(r => r.won).map(r => r.times.reduce((a, b) => a + b, 0))) / 60)} min; lost at ${JSON.stringify(by)}`);
} else if (mode === 'daily') {
  const n = +(arg ?? 40), out: string[] = []; let w = 0; for (let d = 0; d < n; d++) { const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10), rs = [0, 1, 2].map(k => play(T.dailyConfig(day), k)), k = rs.filter(r => r.win).length; w += k; if (k === 0) out.push(day.slice(5)); } console.log(`daily: win ${pc(w / n / 3)}, days no bot could win: ${out.length}/${n} ${out.join(' ')}`);
} else if (mode === 'endless') {
  for (const i of [20, 40, 60, 79]) { const lv = Math.round(8 + i * 0.4), ts = Array.from({ length: 6 }, (_, k) => { const r = new Rng(hash('e', i, k)); return play({ ...T.endlessConfig(hash('end', i, k), lv), deck: deckFor(petsAt(i), 8, r).map((id, j) => ({ id, level: lv, evo: (lv >= 12 ? j % 3 : 0) as 0 | 1 | 2 })), maestro: ['drumroll', 'firework', 'hymn'], mods: playerMods(i) }, k % 3, 1500).t; }); console.log(`endless after stage ${i} (lv ${lv}): ${ts.map(t => Math.round(t)).join(' ')} s`); }
} else if (mode === 'trials') for (const t of TRIALS) { const rs = Array.from({ length: 9 }, (_, k) => play({ ...trialConfig(t), seed: hash('tr', t.id, k) }, k % 4)); console.log(`${t.id} ${t.name.en}: ${pc(rs.filter(r => r.win).length / 9)} (${Math.round(mid(rs.map(r => r.t)))}s)`); }
