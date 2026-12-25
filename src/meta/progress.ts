import type { L } from '../core/i18n';
import { hash, sub } from '../core/rng';
import { ACHS, type Ach } from '../data/achievements';
import { COMMANDER, COMMANDERS, TACTICS } from '../data/command';
import { BOSSES } from '../data/enemies';
import { BUILDING, FORTRESS, effect, second } from '../data/fortress';
import { ROSTER } from '../data/mercs';
import { ABYSS, DIFFS, RULES } from '../data/rules';
import type { Op } from '../data/skills';
import { REGIONS, STAGE, STAGES, type Goal, type StageDef } from '../data/stages';
import { WORKS, type WorkId } from '../data/works';
import { Battle, type BattleConf } from '../sim/battle';
import { gearConf, luckOf, roll, stash } from './gear';
import { BRAND_ORDER, RELIC_ORDER, type GearItem, type Mode, type Save } from './save';

// ───────── 무엇이 열렸는가
const got = (s: Save, id: string, d = 0): boolean => !!((s.stages[id]?.goals[d] ?? 0) & 1);
export const clears = (s: Save, d = 0): number => STAGES.filter((x) => got(s, x.id, d)).length;
/** 악몽은 그 지역의 군주를 일반에서 이기면, 지옥은 악몽에서 이기면 열린다. */
export function unlocked(s: Save, id: string, d = 0): boolean {
  const i = STAGES.findIndex((x) => x.id === id), st = STAGES[i]; if (!st) return false; if (!d) return i === 0 || got(s, STAGES[i - 1].id); if (!got(s, `${st.region + 1}-8`, d - 1)) return false; return st.index === 0 || got(s, STAGES[i - 1].id, d);
}
export const nextStage = (s: Save, d = 0): StageDef => STAGES.find((x) => unlocked(s, x.id, d) && !got(s, x.id, d)) ?? STAGES[STAGES.length - 1];
export const topDiff = (s: Save, region: number): number => (got(s, `${region + 1}-8`, 1) ? 2 : got(s, `${region + 1}-8`) ? 1 : 0);
const bits = (n: number): number => [1, 2, 4].filter((b) => n & b).length;
export const goalCount = (s: Save): number => Object.values(s.stages).reduce((n, x) => n + x.goals.reduce((a, g) => a + bits(g), 0), 0);
export const commandersOf = (s: Save): string[] => COMMANDERS.filter((k) => clears(s) >= k.unlock).map((k) => k.id);
export const tacticsOf = (s: Save): string[] => TACTICS.filter((k) => !k.own && clears(s) >= k.unlock).map((k) => k.id);
export const worksOf = (s: Save): WorkId[] => WORKS.filter((k) => clears(s) >= k.unlock).map((k) => k.id);
/** 새 낙인과 유물은 전장을 깰 때마다 조금씩 풀린다. 처음부터 다 나오면 무엇을 봐야 할지 알기 어렵다. */
export const brandsOf = (s: Save): string[] => BRAND_ORDER.slice(0, Math.min(BRAND_ORDER.length, 14 + clears(s)));
export const relicsOf = (s: Save): string[] => RELIC_ORDER.slice(0, Math.min(RELIC_ORDER.length, 24 + clears(s)));
export type Gate = 'gear' | 'contracts' | 'daily' | 'exp' | 'endless' | 'gauntlet' | 'abyss';
/** 놀이마다 열리는 전장 */
export const GATE: Record<Gate, string> = { gear: '1-2', contracts: '1-5', daily: '1-7', exp: '1-8', endless: '2-4', gauntlet: '3-8', abyss: '4-8' };
export const isOpen = (s: Save, g: Gate): boolean => got(s, GATE[g]);

// ───────── 용병과 요새와 지휘관
export const MAX_LV = 20;
export const trainCost = (lv: number): { silver: number; seal: number } => ({ silver: lv >= MAX_LV ? Infinity : Math.round((52 * 1.24 ** (lv - 1)) / 5) * 5, seal: lv === 4 ? 1 : lv === 9 ? 2 : lv === 14 ? 3 : lv === 19 ? 4 : 0 });
export function train(s: Save, id: string): boolean { const m = s.mercs[id]; if (!m || m.lv >= MAX_LV) return false; const c = trainCost(m.lv); if (s.silver < c.silver || s.seal < c.seal) return false; s.silver -= c.silver; s.seal -= c.seal; m.lv++; if (m.lv === 5 && !m.t5) m.t5 = 1; if (m.lv === 15 && !m.t15) m.t15 = 1; bump(s, 'maxLv', m.lv, true); return true; }
export function setFork(s: Save, id: string, k: 't5' | 't15', v: 1 | 2): boolean { const m = s.mercs[id]; if (!m || m.lv < (k === 't5' ? 5 : 15)) return false; m[k] = v; return true; }
export const canBuild = (s: Save, id: string): boolean => clears(s) >= BUILDING[id].unlock;
export function build(s: Save, id: string): boolean { const b = BUILDING[id], l = s.town[id] ?? 0; if (l >= b.cost.length || s.silver < b.cost[l] || !canBuild(s, id)) return false; s.silver -= b.cost[l]; s.town[id] = l + 1; bump(s, 'town', FORTRESS.reduce((n, x) => n + (s.town[x.id] ?? 0), 0), true); return true; }
export function bump(s: Save, k: string, n: number, max = false): void { s.stats[k] = max ? Math.max(s.stats[k] ?? 0, n) : (s.stats[k] ?? 0) + n; }
/** 지휘 점수는 이룬 목표로 얻고, 지휘관마다 따로 전부 쓸 수 있다. 갈래의 다음 칸은 그 갈래에 둔 점수로 열린다. */
export const POINT_EVERY = 8, POINT_MAX = 22;
export const points = (s: Save): number => Math.min(POINT_MAX, Math.floor(goalCount(s) / POINT_EVERY));
export const spent = (s: Save, c = s.commander): number => Object.values(s.tree[c] ?? {}).reduce((a, b) => a + b, 0);
export const nodeNeeds = (i: number): number => i * 2;
export function canLearn(s: Save, c: string, node: string): boolean { const d = COMMANDER[c], b = d.branches.find((x) => x.nodes.some((n) => n.id === node)); if (!b) return false; const t = s.tree[c] ?? {}, i = b.nodes.findIndex((n) => n.id === node), inBranch = b.nodes.reduce((a, n) => a + (t[n.id] ?? 0), 0); return spent(s, c) < points(s) && (t[node] ?? 0) < b.nodes[i].max && inBranch >= nodeNeeds(i); }
export function learn(s: Save, c: string, node: string): boolean { if (!canLearn(s, c, node)) return false; (s.tree[c] ??= {})[node] = (s.tree[c][node] ?? 0) + 1; return true; }
export const respec = (s: Save, c: string): void => { delete s.tree[c]; };
/** 지금 지휘관이 부대 전체에 거는 값 */
export function commandOps(tree: Record<string, number>, c: string): Op[] { const d = COMMANDER[c], out: Op[] = [...d.passive]; for (const b of d.branches) for (const n of b.nodes) { const r = Math.min(n.max, tree[n.id] ?? 0); if (r) out.push(...n.ops.map((o) => ({ ...o, v: o.op === '*' ? 1 + (o.v - 1) * r : o.v * r }))); } return out; }
/** 요새가 전투에 주는 것 */
export function townConf(t: Record<string, number>): Pick<BattleConf, 'wall' | 'gold' | 'atk' | 'cells' | 'grudge' | 'rerolls'> & { mods: Op[] } {
  const mods: Op[] = [], add = (k: string, v: number, op: Op['op'] = '+'): void => { if (v) mods.push({ k, op, v }); }; add('ascend', effect(t, 'altar') / 100); add('draftBrand', effect(t, 'forge') / 100); if (t.bell) add('tacCd', 1 - effect(t, 'bell') / 100, '*'); if (t.sappers) { add('workDmg', 1 + effect(t, 'sappers') / 100, '*'); add('workCost', 1 - second('sappers', t.sappers) / 100, '*'); }
  return { wall: 100 * (1 + effect(t, 'wall') / 100), gold: effect(t, 'vault'), atk: effect(t, 'yard') / 100, cells: effect(t, 'stakes'), grudge: t.archive ? second('archive', t.archive) : 0, rerolls: effect(t, 'archive'), mods };
}
/** 어떤 싸움이든 지금 부대에서 가져오는 것: 용병, 지휘관, 요새, 장비 */
export function baseConf(s: Save): Omit<BattleConf, 'seed' | 'stage'> {
  const g = gearConf(s), t = townConf(s.town); return { ...t, deck: s.decks[s.deck].map((id) => ({ id, ...s.mercs[id] })), commander: s.commander, tactics: s.tactics.filter((x) => tacticsOf(s).includes(x)), diff: 0, abyss: 0, rules: [], gear: g.gear, mods: [...t.mods, ...commandOps(s.tree[s.commander] ?? {}, s.commander), ...g.mods], brands: brandsOf(s), relics: relicsOf(s), works: worksOf(s) };
}

// ───────── 지원자
/** 지원자 명단: 아직 없는 용병 셋을 보여 주고 하나를 고르게 한다. */
export function makeOffer(s: Save): string[] { const left = ROSTER.filter((id) => !s.mercs[id]); return sub(hash(Object.keys(s.mercs).sort().join()), 'offer').shuffle(left).slice(0, 3); }
export function recruit(s: Save, id: string): boolean { const o = s.offers[0]; if (!o?.includes(id) || s.mercs[id]) return false; const avg = Object.values(s.mercs).map((m) => m.lv).sort((a, b) => b - a).slice(0, 8).reduce((x, y) => x + y, 0) / 8, lv = Math.max(1, Math.floor(avg) - 2); s.mercs[id] = { lv, t5: lv >= 5 ? 1 : 0, t15: lv >= 15 ? 1 : 0 }; s.offers.shift(); s.offers = s.offers.map(() => makeOffer(s)).filter((x) => x.length); bump(s, 'mercs', Object.keys(s.mercs).length, true); return true; }
/** 새 용병을 만나는 전장 번호(0부터). 모두 28번 */
export const OFFER_AT = [0, 1, 2, 4, 6, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 51, 55];

// ───────── 정산
export function goalMet(g: Goal, b: Battle): boolean {
  if (b.over !== 'win') return false; const c = b.count;
  switch (g.kind) { case 'clear': return true; case 'wall': return b.wall / b.wallMax >= g.n / 100; case 'star': return c.topStar >= g.n; case 'great': return c.great >= g.n; case 'drafts': return c.drafts <= g.n; case 'time': return b.time <= g.n; case 'bonds': return c.maxBonds >= g.n; case 'lv3': return b.units.reduce((n, u) => n + u.brands.filter((p) => p.lv >= 3).length, 0) >= g.n; case 'nofire': return c.fired === 0; case 'legend': return c.legends >= g.n; case 'gold': return b.gold >= g.n; case 'works': return c.works >= g.n; case 'nowork': return c.built === 0; case 'calls': return c.calls >= g.n; }
}
export interface Reward { silver: number; iron: number; seal: number; gear: GearItem[]; melted: number; first: boolean; goals: number; fresh: number; offer: boolean; ach: Ach[]; news: { icon: string; kind: L; name: L }[]; score: number; best: boolean; wave: number }
const stageIndex = (id: string): number => STAGES.indexOf(STAGE[id]);
/** 전장마다 떨어지는 장비의 등급. 난도가 오르면 크게 뛴다. */
export const ilvAt = (i: number, d: number): number => 1 + i * 0.34 + d * 20;
const LUCK = [1, 1.8, 3];
const snap = (s: Save): Set<string> => new Set([...commandersOf(s), ...tacticsOf(s), ...worksOf(s), ...FORTRESS.filter((f) => canBuild(s, f.id)).map((f) => f.id), ...(Object.keys(GATE) as Gate[]).filter((g) => isOpen(s, g))]);
const MODE_NAME: Record<Gate, [string, L]> = { gear: ['breastplate', ['장비', 'Gear']], contracts: ['wax-seal', ['의뢰', 'Contracts']], daily: ['calendar', ['오늘의 전장', "Today's Field"]], exp: ['treasure-map', ['원정', 'Expedition']], endless: ['infinity', ['끝없는 밤', 'Endless Night']], gauntlet: ['crowned-skull', ['군주 사냥', 'Lord Hunt']], abyss: ['evil-moon', ['심연 균열', 'Abyss Rift']] };
function news(s: Save, before: Set<string>): Reward['news'] {
  const out: Reward['news'] = [], add = (id: string, icon: string, kind: L, name: L): void => { if (!before.has(id)) out.push({ icon, kind, name }); };
  for (const id of commandersOf(s)) add(id, 'crown', ['새 지휘관', 'New commander'], COMMANDER[id].name); for (const t of TACTICS) if (tacticsOf(s).includes(t.id)) add(t.id, t.icon, ['새 지휘 기술', 'New command'], t.name); for (const w of WORKS) if (worksOf(s).includes(w.id)) add(w.id, w.icon, ['새 시설', 'New work'], w.name); for (const f of FORTRESS) if (canBuild(s, f.id)) add(f.id, f.icon, ['요새에 지을 수 있다', 'Can be built'], f.name); for (const g of Object.keys(GATE) as Gate[]) if (isOpen(s, g)) add(g, MODE_NAME[g][0], ['새로 열렸다', 'Unlocked'], MODE_NAME[g][1]); return out;
}
/** 끝난 판을 기록에 반영하고 무엇을 받았는지 돌려준다. */
export function settle(s: Save, b: Battle, mode: Mode, day = ''): Reward {
  const c = b.count, win = b.over === 'win', id = b.conf.stage.id, before = snap(s), d = b.conf.diff, i = Math.max(0, stageIndex(id)), r: Reward = { silver: 0, iron: 0, seal: 0, gear: [], melted: 0, first: false, goals: 0, fresh: 0, offer: false, ach: [], news: [], score: 0, best: false, wave: b.wave + (win ? 1 : 0) }, rng = sub(b.conf.seed, 'loot'), luck = luckOf(s), bonus = 1 + effect(s.town, 'market') / 100;
  for (const k of ['drafts', 'merges', 'ascends', 'great', 'kills', 'picks', 'peeled', 'reactions', 'bossKills', 'elites', 'calls', 'legends', 'built', 'tactics', 'raised'] as const) bump(s, k, c[k]); bump(s, 'topStar', c.topStar, true); bump(s, 'maxHit', Math.round(c.maxHit), true); bump(s, 'maxBonds', c.maxBonds, true); if (win) bump(s, 'wins', 1);
  const drop = (ilv: number, l: number, min = 0): void => { const g = roll(s, rng, ilv, luck * l, min); r.gear.push(g); };
  if (mode === 'stage') {
    const st = STAGE[id], o = (s.stages[id] ??= { goals: [0, 0, 0], best: 0 }), part = Math.min(1, (b.wave + 1) / st.waves), k = [1, 2.1, 3.6][d]; let silver = (win ? 1 : part * 0.5) * (40 + i * 7) * k; let iron = (win ? 1 : part * 0.4) * (1 + i * 0.12) * k;
    if (win) {
      let x = 0; st.goals.forEach((g, n) => { if (goalMet(g, b)) x |= 1 << n; }); r.goals = x; r.fresh = x & ~o.goals[d]; r.first = !(o.goals[d] & 1); o.goals[d] |= x; if (!d) o.best = Math.max(o.best, Math.round((b.wall / b.wallMax) * 100)); for (const n of [1, 2]) if (r.fresh & (1 << n)) silver += (30 + i * 5) * k;
      if (r.first) { silver += (55 + i * 12) * k; iron += (4 + i * 0.5) * k; if (st.index === 7) { r.seal += 2 + d; bump(s, `lord${d}_${st.region + 1}`, 1); bump(s, `lords${d}`, 1); } else if (st.index === 3) r.seal += 1 + d; else if (d && st.index % 2) r.seal += 1; }
      if (isOpen(s, 'gear')) { drop(ilvAt(i, d), LUCK[d] * (st.boss ? 1.6 : 1), r.first && st.boss ? 2 : 0); if (r.first || rng.chance(0.35 + 0.15 * d)) drop(ilvAt(i, d), LUCK[d], r.first ? 1 : 0); if (st.index === 7) drop(ilvAt(i, d) + 2, LUCK[d] * 2, 2); }
    }
    r.silver = silver; r.iron = isOpen(s, 'gear') ? iron : 0; if (r.first && !d && OFFER_AT.includes(i)) { const x = makeOffer(s); if (x.length) { s.offers.push(x); r.offer = true; } } bump(s, 'goals', goalCount(s), true); bump(s, `clears${d}`, clears(s, d), true);
  } else if (mode === 'abyss') {
    const t = b.conf.abyss, k = 1 + t * 0.16; r.score = t; r.silver = (win ? 420 : 120 * Math.min(1, (b.wave + 1) / b.waves)) * k; r.iron = (win ? 26 : 6) * k; if (win) { r.best = t > s.abyss; if (r.best) { s.abyss = t; r.seal += t % 5 === 0 ? 4 : 2; } bump(s, 'abyss', t, true); drop(44 + t * 1.8, 2.6 + t * 0.12, 1); drop(44 + t * 1.8, 2 + t * 0.1); if (r.best) drop(46 + t * 1.8, 4, 2); }
  } else if (mode === 'endless') {
    r.score = b.wave; r.best = b.wave > s.endless; s.endless = Math.max(s.endless, b.wave); bump(s, 'endless', b.wave, true); r.silver = b.wave * 11 + Math.max(0, b.wave - 20) * 10; r.iron = b.wave * 0.8; if (r.best && b.wave >= 20) r.seal = 1; for (let n = 10; n <= Math.min(50, b.wave); n += 10) drop(4 + n * 0.7 + clears(s) * 0.25, 1 + n / 25, n >= 30 ? 1 : 0);
  } else if (mode === 'gauntlet') {
    const n = Math.max(0, r.wave - (win ? 0 : 0)); r.score = n; r.best = n > s.gauntlet; s.gauntlet = Math.max(s.gauntlet, n); bump(s, 'gauntlet', n, true); r.silver = n * 55; r.iron = n * 3; if (r.best) r.seal = 1; if (n >= 3) drop(6 + n * 2 + clears(s) * 0.2, 1.6, 1); if (n >= 8) drop(12 + n * 2 + clears(s) * 0.2, 2.4, 2);
  } else if (mode === 'daily') {
    r.score = dailyScore(b); if (s.daily.day !== day) s.daily = { day, score: 0, done: false }; r.best = r.score > s.daily.score; s.daily.score = Math.max(s.daily.score, r.score); if (!s.daily.done) { s.daily.done = true; bump(s, 'dailies', 1); r.silver = 160 + clears(s) * 14; r.iron = 8 + clears(s) * 0.4; r.seal = win ? 1 : 0; if (win) drop(3 + clears(s) * 0.34, 1.8, 1); }
  }
  r.silver = Math.round(r.silver * bonus); r.iron = Math.round(r.iron); s.silver += r.silver; s.iron += r.iron; s.seal += r.seal; for (const g of r.gear) { const n = s.iron; if (!stash(s, g)) r.melted += s.iron - n; if (g.rar === 3) bump(s, 'uniques', 1); if (g.rar === 4) bump(s, 'sets', 1); }
  r.news = news(s, before); r.ach = checkAch(s); return r;
}
export function note(s: Save, kind: 'greatKinds' | 'legendKinds' | 'foeKinds', id: string): void { const k = `${kind}:${id}`; if (s.seen.includes(k)) return; s.seen.push(k); s.stats[kind] = s.seen.filter((x) => x.startsWith(`${kind}:`)).length; }
export function checkAch(s: Save): Ach[] { const out = ACHS.filter((a) => !s.ach.includes(a.id) && (s.stats[a.stat] ?? 0) >= a.n); for (const a of out) { s.ach.push(a.id); s.silver += a.silver; s.seal += a.seal; } return out; }
export const dailyScore = (b: Battle): number => Math.round((b.over === 'win' ? 5000 : Math.max(0, b.wave) * 350) + (b.over === 'win' ? (b.wall / b.wallMax) * 3000 + Math.max(0, 480 - b.time) * 8 : 0) + b.count.topStar * 150 + b.count.great * 200);

// ───────── 판 만들기
export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const stageConf = (s: Save, id: string, diff: number, seed: number): BattleConf => ({ ...baseConf(s), seed, stage: STAGE[id], diff, rules: STAGE[id].rules });
/** 다른 놀이의 세기. tools/dev/modes.ts로 재서 정한다. */
export const MODES = { daily: 6, endless: 0.8, abyss: 9, gauntlet: 0.5, gauntletGold: 260, gauntletFrom: 4 };
/** 오늘의 전장: 모두 같은 용병 여덟과 같은 무대, 같은 규칙에서 겨룬다. */
export function dailyConf(day: string): BattleConf {
  const seed = hash(`daily:${day}`), r = sub(seed, 'daily'), src = STAGES.slice(12), base = r.pick(src), pool = r.shuffle([...new Set([...base.pool, ...r.pick(src).pool])]).slice(0, 5), deck = r.shuffle([...ROSTER]).slice(0, 8), rules = r.shuffle([...RULES]).slice(0, 2).map((x) => x.id);
  return { seed, stage: { ...base, id: 'daily', pool, waves: 10, index: 7, boss: base.boss ?? r.pick(BOSSES).id, hp: MODES.daily, rules }, deck: deck.map((id) => ({ id, lv: 10, t5: r.chance(0.5) ? 1 : 2, t15: 0 })), commander: r.pick(COMMANDERS).id, tactics: r.shuffle(TACTICS.filter((t) => !t.own).map((t) => t.id)).slice(0, 2), diff: 0, abyss: 0, rules, wall: 150, gold: 25, atk: 0.2 };
}
/** 심연 균열: 단계마다 무대와 규칙이 정해져 있다. 져도 같은 곳에 다시 도전할 수 있어 대비가 된다. */
export function abyssConf(s: Save, tier: number, seed: number): BattleConf {
  const r = sub(tier * 131 + 7, 'abyss'), region = (tier * 3 + 1) % 8, base = STAGE[`${region + 1}-${tier % 2 ? 8 : 4}`], pool = r.shuffle([...new Set(STAGES.filter((x) => Math.abs(x.region - region) < 2).flatMap((x) => x.pool))]).slice(0, 5);
  return { ...baseConf(s), seed, stage: { ...base, id: `abyss${tier}`, pool, waves: 12, index: 7, boss: base.boss, hp: STAGE['8-8'].hp * MODES.abyss, rules: [], goals: [] }, diff: 0, abyss: tier, rules: tier > 2 ? [r.pick(RULES.filter((x) => x.side < 1)).id] : [] };
}
export const ABYSS_MAX = ABYSS.length;
export function endlessConf(s: Save, seed: number): BattleConf { const r = sub(seed, 'endless'), n = clears(s), region = Math.min(REGIONS.length - 1, Math.floor(n / 8)), pool = r.shuffle([...new Set(STAGES.filter((x) => x.region <= region).flatMap((x) => x.pool))]).slice(0, 8); return { ...baseConf(s), seed, stage: { ...STAGE['1-1'], id: 'endless', region, pool, hp: MODES.endless * Math.sqrt(STAGES[Math.min(63, n)].hp), waves: 9999, tiles: STAGE[`${region + 1}-6`].tiles, goals: [], rules: [] }, endless: true }; }
/** 군주 사냥: 만난 군주가 차례로 온다. */
export function gauntletConf(s: Save, seed: number): BattleConf { const n = Math.max(6, Math.min(BOSSES.length, Math.floor(clears(s) / 4))), list = BOSSES.slice(0, n).map((x) => x.id), b = baseConf(s); return { ...b, seed, stage: { ...STAGE['3-8'], id: 'gauntlet', region: Math.min(7, Math.floor(clears(s) / 8)), hp: MODES.gauntlet * Math.sqrt(STAGES[Math.min(63, clears(s))].hp), waves: list.length, goals: [], rules: [], pool: STAGE['3-8'].pool, tiles: STAGE['3-6'].tiles }, gold: (b.gold ?? 0) + MODES.gauntletGold, from: MODES.gauntletFrom, gauntlet: list }; }
export const diffName = (d: number): L => DIFFS[d].name;
