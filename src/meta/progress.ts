import { hash, sub } from '../core/rng';
import { ACHS, type Ach } from '../data/achievements';
import { KINGS } from '../data/kings';
import { LEGENDS, ROSTER } from '../data/mercs';
import { FUSED } from '../data/palja';
import { STAGE, STAGES, type Goal, type StageDef } from '../data/stages';
import { TOWN, effect, townConf } from '../data/town';
import { Battle, type BattleConf } from '../sim/battle';
import { PALJA_ORDER, RELIC_ORDER, type Save } from './save';

export const clears = (s: Save): number => STAGES.filter((x) => (s.stages[x.id]?.goals ?? 0) & 1).length;
export const unlocked = (s: Save, id: string): boolean => { const i = STAGES.findIndex((x) => x.id === id); return i === 0 || !!((s.stages[STAGES[i - 1].id]?.goals ?? 0) & 1); };
export const nextStage = (s: Save): StageDef => STAGES.find((x) => unlocked(s, x.id) && !((s.stages[x.id]?.goals ?? 0) & 1)) ?? STAGES[STAGES.length - 1];
export const goalCount = (s: Save): number => Object.values(s.stages).reduce((n, x) => n + [1, 2, 4].filter((b) => x.goals & b).length, 0);
export const kingsOf = (s: Save): string[] => KINGS.filter((k) => clears(s) >= k.unlock).map((k) => k.id);
/** 새 팔자와 유물은 단계를 깰 때마다 조금씩 풀린다. 처음부터 다 나오면 무엇을 봐야 할지 알기 어렵다. */
export const paljasOf = (s: Save): string[] => PALJA_ORDER.slice(0, Math.min(PALJA_ORDER.length, 14 + clears(s)));
export const relicsOf = (s: Save): string[] => RELIC_ORDER.slice(0, Math.min(RELIC_ORDER.length, 22 + Math.floor(clears(s) * 1.3)));
export const endlessOpen = (s: Save): boolean => !!((s.stages['2-3']?.goals ?? 0) & 1);
export const dailyOpen = (s: Save): boolean => !!((s.stages['1-6']?.goals ?? 0) & 1);
export const dunningOpen = (s: Save): boolean => !!((s.stages['2-6']?.goals ?? 0) & 1);
export const maxHard = (s: Save, id: string): number => (dunningOpen(s) && (s.stages[id]?.goals ?? 0) & 1 ? Math.min(10, (s.stages[id]?.hard ?? 0) + 1) : 0);

export const MAX_LV = 10;
export const trainCost = (lv: number): { coin: number; letter: number } => ({ coin: [0, 40, 65, 100, 150, 210, 280, 370, 480, 620][lv] ?? Infinity, letter: lv === 4 ? 1 : lv === 9 ? 2 : 0 });
export function train(s: Save, id: string): boolean { const m = s.mercs[id]; if (!m || m.lv >= MAX_LV) return false; const c = trainCost(m.lv); if (s.coin < c.coin || s.letter < c.letter) return false; s.coin -= c.coin; s.letter -= c.letter; m.lv++; if (m.lv === 5 && !m.perk) m.perk = 1; bump(s, 'maxLv', m.lv, true); return true; }
export function setPerk(s: Save, id: string, p: 1 | 2): boolean { const m = s.mercs[id]; if (!m || m.lv < 5) return false; m.perk = p; return true; }
export function build(s: Save, id: string): boolean { const b = TOWN.find((x) => x.id === id)!, l = s.town[id] ?? 0; if (l >= b.cost.length || s.coin < b.cost[l]) return false; s.coin -= b.cost[l]; s.town[id] = l + 1; return true; }
export function bump(s: Save, k: string, n: number, max = false): void { s.stats[k] = max ? Math.max(s.stats[k] ?? 0, n) : (s.stats[k] ?? 0) + n; }

/** 구인 공고: 아직 없는 용병 셋을 보여 주고 하나를 고르게 한다. */
export function makeOffer(s: Save): string[] { const taken = new Set([...Object.keys(s.mercs), ...[]]), left = ROSTER.filter((id) => !taken.has(id)); return sub(hash(Object.keys(s.mercs).sort().join()), 'offer').shuffle(left).slice(0, 3); }
export function recruit(s: Save, id: string): boolean { const o = s.offers[0]; if (!o?.includes(id) || s.mercs[id]) return false; const avg = Object.values(s.mercs).map((m) => m.lv).sort((a, b) => b - a).slice(0, 8).reduce((x, y) => x + y, 0) / 8; s.mercs[id] = { lv: Math.max(1, Math.min(4, Math.floor(avg) - 1)), perk: 0 }; s.offers.shift(); if (s.offers.length) s.offers[0] = makeOffer(s); bump(s, 'mercs', Object.keys(s.mercs).length, true); return true; }

export function goalMet(g: Goal, b: Battle): boolean {
  if (b.over !== 'win') return false; const lv3 = b.units.reduce((n, u) => n + u.palja.filter((p) => p.lv >= 3).length, 0);
  switch (g.kind) { case 'clear': return true; case 'wall': return b.wall / b.wallMax >= g.n / 100; case 'star': return b.count.topStar >= g.n; case 'fusion': return b.count.fused >= g.n; case 'summons': return b.count.summons <= g.n; case 'time': return b.time <= g.n; case 'synergy': return b.count.maxBonds >= g.n; case 'level3': return lv3 >= g.n; case 'nodismiss': return b.count.fired === 0; case 'legend': return b.count.legends >= g.n; case 'gold': return b.gold >= g.n; }
}
export interface Reward { coin: number; letter: number; first: boolean; goals: number; fresh: number; offer: boolean; ach: Ach[]; kings: string[]; score: number; best: boolean; wave: number }
const stageIndex = (id: string): number => STAGES.indexOf(STAGE[id]);
/** 새 용병을 만나는 단계 번호(0부터). 모두 16번. */
export const OFFER_AT = [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29];
/** 끝난 판을 기록에 반영하고 무엇을 받았는지 돌려준다. */
export function settle(s: Save, b: Battle, mode: 'stage' | 'endless' | 'daily', day = ''): Reward {
  const c = b.count, win = b.over === 'win', id = b.conf.stage.id, before = new Set(kingsOf(s)), r: Reward = { coin: 0, letter: 0, first: false, goals: 0, fresh: 0, offer: false, ach: [], kings: [], score: 0, best: false, wave: b.wave + (win ? 1 : 0) }, i = Math.max(0, stageIndex(id)), hard = b.conf.hard;
  for (const [k, v] of Object.entries({ summons: c.summons, merges: c.merges, jackpots: c.jackpots, fused: c.fused, kills: c.kills, picks: c.picks, peeled: c.peeled, reactions: c.reactions, bossKills: c.bossKills, calls: c.calls, legends: c.legends })) bump(s, k, v); bump(s, 'topStar', c.topStar, true); bump(s, 'maxHit', Math.round(c.maxHit), true); if (win) bump(s, 'wins', 1);
  const bonus = 1 + effect(s.town, 'market') / 100;
  if (mode === 'stage') {
    const st = STAGE[id], o = (s.stages[id] ??= { goals: 0, best: 0, hard: 0 }), waves = b.wave / Math.max(1, st.waves);
    let coin = (win ? 1 : waves * 0.55) * (34 + i * 5) * (1 + hard * 0.25);
    if (win) { let bits = 0; st.goals.forEach((g, k) => { if (goalMet(g, b)) bits |= 1 << k; }); r.goals = bits; r.fresh = bits & ~o.goals; r.first = !(o.goals & 1); o.goals |= bits; if (hard > o.hard) { o.hard = hard; coin += 60 + hard * 40; r.letter += hard % 3 === 0 ? 1 : 0; } bump(s, 'dunning', hard, true); o.best = Math.max(o.best, Math.round((b.wall / b.wallMax) * 100)); for (const k of [1, 2]) if (r.fresh & (1 << k)) coin += 30 + i * 4; if (r.first) { coin += 60 + i * 11; if (st.index === 5) { r.letter += 2; bump(s, `region${st.region + 1}`, 1); } else if (st.index === 2) r.letter += 1; } }
    r.coin = Math.round(coin * bonus);
    if (r.first && OFFER_AT.includes(i)) { const o2 = makeOffer(s); if (o2.length) { s.offers.push(o2); r.offer = true; } }
    bump(s, 'goals', goalCount(s), true);
  } else if (mode === 'endless') { r.score = b.wave; r.best = b.wave > s.endless; s.endless = Math.max(s.endless, b.wave); bump(s, 'endless', b.wave, true); r.coin = Math.round((b.wave * 7 + Math.max(0, b.wave - 20) * 6) * bonus); r.letter = r.best && b.wave >= 20 ? 1 : 0; }
  else { r.score = dailyScore(b); if (s.daily.day !== day) s.daily = { day, score: 0, done: false }; r.best = r.score > s.daily.score; s.daily.score = Math.max(s.daily.score, r.score); if (!s.daily.done) { s.daily.done = true; bump(s, 'dailies', 1); r.coin = Math.round((120 + clears(s) * 8) * bonus); r.letter = win ? 1 : 0; } }
  s.coin += r.coin; s.letter += r.letter; r.kings = kingsOf(s).filter((k) => !before.has(k)); r.ach = checkAch(s); return r;
}
export function note(s: Save, kind: 'fusedKinds' | 'legendKinds', id: string): void { const k = `${kind}:${id}`; if (s.seen.includes(k)) return; s.seen.push(k); s.stats[kind] = s.seen.filter((x) => x.startsWith(`${kind}:`)).length; }
export function checkAch(s: Save): Ach[] { const out = ACHS.filter((a) => !s.ach.includes(a.id) && (s.stats[a.stat] ?? 0) >= a.n); for (const a of out) { s.ach.push(a.id); s.coin += a.coin; s.letter += a.letter ?? 0; } return out; }
export const dailyScore = (b: Battle): number => Math.round((b.over === 'win' ? 5000 : b.wave * 350) + (b.over === 'win' ? (b.wall / b.wallMax) * 3000 + Math.max(0, 420 - b.time) * 8 : 0) + b.count.topStar * 150 + b.count.fused * 200);
/** 오늘의 도전: 모두 같은 용병 8명과 같은 무대에서 겨룬다. */
export function dailyConf(day: string): BattleConf {
  const seed = hash(`daily:${day}`), r = sub(seed, 'daily'), base = r.pick(STAGES.slice(6)), pool = r.shuffle([...new Set([...base.pool, ...r.pick(STAGES.slice(6)).pool])]).slice(0, 5), deck = r.shuffle([...ROSTER]).slice(0, 8);
  return { seed, stage: { ...base, id: `daily`, pool, waves: 10, index: 5, hp: 1.5 }, deck: deck.map((id) => ({ id, lv: 5, perk: 1 })), kings: r.shuffle(KINGS.map((k) => k.id)).slice(0, 2), hard: 0, wall: 140, gold: 20, atk: 0.15 };
}
export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function stageConf(s: Save, id: string, hard: number, seed: number): BattleConf {
  const deck = s.decks[s.deck]; return { seed, stage: STAGE[id], deck: deck.map((m) => ({ id: m, lv: s.mercs[m].lv, perk: s.mercs[m].perk })), kings: s.kings, hard, ...townConf(s.town), paljas: paljasOf(s), relics: relicsOf(s) };
}
export function endlessConf(s: Save, seed: number): BattleConf { const r = sub(seed, 'endless'), region = Math.min(5, Math.floor(clears(s) / 6)), pool = r.shuffle([...new Set(STAGES.filter((x) => x.region <= region).flatMap((x) => x.pool))]).slice(0, 7); return { ...stageConf(s, '1-1', 0, seed), stage: { ...STAGE['1-1'], id: 'endless', region, pool, hp: 0.9, waves: 9999, tiles: STAGE[`${region + 1}-6`].tiles }, endless: true }; }
export const LEGEND_COUNT = LEGENDS.length; export const FUSED_COUNT = FUSED.length;
