// Deterministic battle core. No DOM, no three.js: the renderer, the bots and the tests all drive this same code.
import { Rng } from './rng';
import { BAD, RULES, type Act, type BattleConfig, type BattleEvent, type BattleStats, type Card, type CardSpec, type Cond, type DeployFail, type Eff, type FlagState, type Flight, type L10n, type PetDef, type Proj, type Rules, type Section, type Sheet, type Stack, type StatusId, type Telegraph, type Unit, type UnitDef, type Wave } from './types';

export const DT = 1 / 30, TPS = 30;
export interface RecipeDef { id: string; name: L10n; need: string[]; ordered?: boolean; eff: Eff[]; desc?: L10n; tier?: number }
export interface Content { pets: Record<string, PetDef>; foes: Record<string, UnitDef>; recipes: RecipeDef[] }
export const MAESTRO_SPEC: Record<string, { cost: number; target: 'none' | 'lane' | 'stack' }> = {
  drumroll: { cost: 35, target: 'none' }, hymn: { cost: 40, target: 'none' }, encore: { cost: 45, target: 'none' }, flip: { cost: 15, target: 'stack' },
  lullaby: { cost: 40, target: 'lane' }, firework: { cost: 45, target: 'lane' }, metronome: { cost: 40, target: 'none' }, spotlight: { cost: 35, target: 'stack' },
  gather: { cost: 25, target: 'lane' }, rubato: { cost: 50, target: 'none' }, solo: { cost: 35, target: 'stack' }, finale: { cost: 100, target: 'none' },
};
export interface WaveState { w: Wave; next: number; left: number; armed: boolean; done: boolean }
export interface Battle {
  cfg: BattleConfig; content: Content; rules: Rules; rng: Rng; tick: number; t: number; stacks: Stack[]; id: number; groove: number; lv: number; gauge: number;
  baseHp: number; baseMax: number; bell: boolean; enemyHp: number; enemyMax: number; cards: Card[]; flights: Flight[]; projs: Proj[]; teles: Telegraph[]; flags: FlagState[]; events: BattleEvent[];
  stats: BattleStats; over: boolean; win: boolean; waves: WaveState[]; pressure: number; dirty: boolean; bossIn: boolean; bossDead: boolean; gim: { tide: boolean; storm: boolean; fog: number; grav: boolean }; kills: number; foeEff: Eff[];
}
/** Rules that add up across sources; every other rule multiplies. */
const ADDITIVE = new Set<keyof Rules>(['start', 'stackMax', 'maxUnits', 'throwR', 'startLv', 'levels']);
const START_LV_RATE = (lv: number) => 7 + 3.5 * lv;
export const grooveCap = (b: Battle) => Math.round((110 + 90 * b.lv) * b.rules.cap);
export const grooveRate = (b: Battle) => START_LV_RATE(b.lv) * b.rules.groove + b.flags.reduce((s, f) => s + (f.kind === 'stage' && f.owner === 0 ? (f.v ?? 3) : 0), 0);
export const levelCost = (b: Battle) => Math.round((35 + 45 * b.lv) * b.rules.stage);
export const levelMul = (l: number) => 1 + 0.1 * (l - 1);

export function makeCard(spec: CardSpec, def: PetDef, mods: BattleConfig['mods'], rules: Rules): Card {
  const evo = spec.evo ? def.evos[spec.evo - 1] : undefined, m = levelMul(spec.level), aw = spec.awaken ? 1.3 : 1;
  const boost = (l: Eff[]) => aw === 1 ? l : l.map(e => 'v' in e && typeof e.v === 'number' ? { ...e, v: e.v * aw } : { ...e });
  const extra = mods.filter(x => !x.foe && x.eff && (!x.sect || x.sect === def.sect) && (!x.pet || x.pet.includes(def.id))).flatMap(x => x.eff!);
  return {
    spec, def, atk: def.atk * m * (1 + (evo?.atk ?? 0)) * (spec.awaken ? 1.15 : 1), hp: def.hp * m * (1 + (evo?.hp ?? 0)) * (spec.awaken ? 1.15 : 1), spd: def.spd * (1 + (evo?.spd ?? 0)),
    cost: Math.max(5, Math.round((def.cost + (evo?.cost ?? 0)) * rules.cost)), cool: def.cool * rules.cool, attack: def.attack ? { ...def.attack, ...evo?.attack } : undefined,
    always: [...(def.always ?? []), ...(evo?.eff ?? []), ...(spec.bonus ?? []), ...extra], legs: boost(evo?.legs ?? def.legs), waist: boost(evo?.waist ?? def.waist), head: boost(evo?.head ?? def.head), cd: 0, cdMax: 1,
  };
}

export function createBattle(cfg: BattleConfig, content: Content): Battle {
  const rules: Rules = { ...RULES };
  for (const m of cfg.mods) if (m.rules) for (const [k, v] of Object.entries(m.rules) as [keyof Rules, number][]) {
    if (ADDITIVE.has(k)) rules[k] += v; else rules[k] *= v;
  }
  const grav = cfg.gim.some(g => g.k === 'lowgrav'); if (grav) rules.stackMax = Math.max(rules.stackMax, 5);
  const baseMax = Math.round(cfg.baseHp * rules.base);
  const b: Battle = {
    cfg, content, rules, rng: new Rng(cfg.seed), tick: 0, t: 0, stacks: [], id: 1, groove: 70 + rules.start, lv: rules.startLv, gauge: 20, baseHp: Math.max(1, Math.round(baseMax * (cfg.gate ?? 1))), baseMax, bell: (cfg.gate ?? 1) < 0.5, enemyHp: cfg.enemyHp, enemyMax: cfg.enemyHp,
    cards: cfg.deck.map(s => makeCard(s, content.pets[s.id], cfg.mods, rules)), flights: [], projs: [], teles: [], flags: cfg.flags.map(f => ({ ...f, owner: f.kind === 'grave' ? 1 : -1, prog: f.kind === 'grave' ? -1 : 0, t: (f.every ?? 0) * 0.5 })), events: [],
    stats: { deployed: 0, lost: 0, kills: 0, towers: 0, recipes: new Set(), maestro: 0, dealt: {}, maxFloors: 0, falls: 0, perfect: true, flags: 0, used: {} }, over: false, win: false,
    waves: cfg.waves.map(w => ({ w, next: w.at * TPS, left: w.n ?? 1, armed: w.hp === undefined, done: false })), pressure: 1, dirty: true, bossIn: false, bossDead: false,
    gim: { tide: false, storm: false, fog: cfg.gim.reduce((s, g) => g.k === 'fog' ? g.v : s, 0), grav }, kills: 0, foeEff: cfg.mods.filter(m => m.foe).flatMap(m => m.eff ?? []),
  };
  if (cfg.goal.k === 'escort') {
    const def: UnitDef = { id: 'cart', name: { ko: '공연 수레', en: 'Show Cart' }, hp: cfg.goal.hp, atk: 0, spd: 0.4, kb: 0, size: 1.6 };
    const st = newStack(b, 0, Math.floor(cfg.lanes / 2), 1.5, [newUnit(b, def, -1, 0, cfg.goal.hp)]); st.cart = true;
  }
  return b;
}
export function drain(b: Battle) { const e = b.events; b.events = []; return e; }
export function run(b: Battle, bot: (b: Battle) => void, maxT = 600) { while (!b.over && b.t < maxT) { if (b.tick % 6 === 0) bot(b); step(b); b.events.length = 0; } return b; }

const EMPTY = (): Sheet => ({ atk: 0, max: 1, spd: 0, aspd: 1, range: 0, dr: 0, armor: 0, crit: 0.05, critDmg: 0.5, leech: 0, kbres: 0, regen: 0, dodge: 0, thorns: 0, bounty: 0, sdur: 0, sres: 0, splash: 0, vs: {}, hits: [], ticks: [], ons: [], flags: new Set() });
function newUnit(b: Battle, def: UnitDef, card: number, atk: number, hp: number): Unit {
  const u: Unit = { uid: b.id++, def, card, hp, c: EMPTY(), cd: 0.15, wind: 0, tgt: 0, st: new Map(), shield: 0, tm: new Map(), kbNext: 1 - 1 / (def.kb + 1), spent: new Set(), mul: 1, dealt: 0, baseAtk: atk, baseHp: hp, attack: card >= 0 ? b.cards[card].attack : def.attack };
  if (def.boss) u.bossT = def.boss.map(a => a.first ?? a.every * 0.6);
  u.c.max = hp; return u;
}
function newStack(b: Battle, team: 0 | 1, lane: number, x: number, units: Unit[]): Stack {
  const st: Stack = { id: b.id++, team, lane, x, units, kbT: 0, kbV: 0, stunT: 0, safeT: 0, fly: units[0].def.tags?.includes('flying') ?? false, size: units[0].def.size ?? 1, recipe: null, harmony: null, moving: false, dirty: true, born: b.tick };
  b.stacks.push(st); b.dirty = true; b.events.push({ t: 'spawn', stack: st.id, team }); return st;
}
export function spawnFoe(b: Battle, id: string, lane: number, x: number, mul = 1, carry: string[] = []) {
  const mk = (i: string) => { const d = b.content.foes[i]; if (!d) throw new Error('unknown foe ' + i); const p = b.cfg.power, u = newUnit(b, d, -1, d.atk * p.atk * mul * b.pressure, d.hp * p.hp * mul * b.pressure); return u; };
  const def = b.content.foes[id], st = newStack(b, 1, lane, x, [id, ...(def.carry ?? []), ...carry].map(mk));
  if (def.tags?.includes('boss')) { b.bossIn = true; b.events.push({ t: 'boss', def: id, stack: st.id }); for (const s of b.stacks) if (s.team === 0 && !s.cart) knock(b, s, 3.2, true); }
  if (!b.cfg.endless || b.kills < 1) b.events.push({ t: 'wave', id, lane }); return st;
}

// ───────────────────────── effect routing ─────────────────────────
const muted = (b: Battle, u: Unit) => u.st.has('silence') && !(u.card >= 0 ? b.cards[u.card].always : u.def.always ?? []).some(e => e.k === 'flag' && e.f === 'unsilence');
function effectsOf(b: Battle, u: Unit, i: number, n: number): Eff[] {
  if (muted(b, u)) return [];
  if (u.card < 0) return b.foeEff.length && u.def.id !== 'cart' ? [...(u.def.always ?? []), ...b.foeEff] : u.def.always ?? [];
  const c = b.cards[u.card]; return i === 0 ? [...c.always, ...c.legs] : i === n - 1 ? [...c.always, ...c.head] : [...c.always, ...c.waist];
}
function ok(c: Cond | undefined, st: Stack, u: Unit) {
  if (!c) return true; const h = u.hp / u.c.max;
  return (!c.floors || st.units.length >= c.floors) && (c.below === undefined || h <= c.below) && (c.above === undefined || h >= c.above) && (!c.solo || st.units.length === 1) && (!c.sect || st.units.some(o => o !== u && o.def.sect === c.sect));
}
const UNISON: Eff[] = [{ k: 'stat', s: 'atk', v: 0.35 }, { k: 'stat', s: 'aspd', v: 0.1 }], CHORD: Eff[] = [{ k: 'stat', s: 'atk', v: 0.12 }, { k: 'stat', s: 'hp', v: 0.2 }, { k: 'stat', s: 'regen', v: 0.012 }];
export const HARMONY = { unison: UNISON, chord: CHORD };

function refresh(b: Battle) {
  const lane: Eff[][][] = [[], []], all: Eff[][] = [[], []], own = new Map<Unit, Eff[]>();
  for (const st of b.stacks) {
    const n = st.units.length, shared: Eff[] = [];
    if (st.recipe) { const r = b.content.recipes.find(r => r.id === st.recipe)!; for (const e of r.eff) route(e, st, st.units[0], shared); }
    if (st.harmony) shared.push(...HARMONY[st.harmony]);
    st.units.forEach((u, i) => { const mine: Eff[] = []; own.set(u, mine); for (const e of effectsOf(b, u, i, n)) { if ('if' in e && !ok(e.if, st, u)) continue; const to = 'to' in e ? e.to : 'self'; if (!to || to === 'self') mine.push(e); else route(e, st, u, shared); } });
    for (const u of st.units) own.get(u)!.push(...shared);
  }
  function route(e: Eff, st: Stack, u: Unit, shared: Eff[]) {
    if ('if' in e && !ok(e.if, st, u)) return; const to = 'to' in e ? e.to : 'stack';
    if (to === 'lane') (lane[st.team][st.lane] ??= []).push(e); else if (to === 'all') all[st.team].push(e); else shared.push(e);
  }
  for (const st of b.stacks) st.units.forEach((u, i) => {
    const s = EMPTY(), acc: Record<string, number> = {}; let hpM = 0, atkM = 0, spdM = 0, aspdM = 0, rngM = 0; s.armor = u.def.armor ?? 0;
    const list = [own.get(u)!, lane[st.team][st.lane] ?? [], all[st.team]];
    for (const l of list) for (const e of l) switch (e.k) {
      case 'stat': if (e.s === 'atk') atkM += e.v; else if (e.s === 'hp') hpM += e.v; else if (e.s === 'spd') spdM += e.v; else if (e.s === 'aspd') aspdM += e.v; else if (e.s === 'range') rngM += e.v; else if (e.s === 'armor') s.armor += e.v * u.baseHp * 0.01; else acc[e.s] = (acc[e.s] ?? 0) + e.v; break;
      case 'vs': s.vs[e.tag] = (s.vs[e.tag] ?? 0) + e.v; break;
      case 'hit': s.hits.push(e); break; case 'tick': s.ticks.push(e); break; case 'on': s.ons.push(e); break; case 'flag': s.flags.add(e.f); break;
    }
    for (const k in acc) (s as unknown as Record<string, number>)[k] += acc[k];
    s.dr = Math.min(0.75, s.dr); s.dodge = Math.min(0.6, s.dodge); s.kbres = Math.min(1, s.kbres);
    s.atk = u.baseAtk * Math.max(0.1, 1 + atkM); s.max = u.baseHp * Math.max(0.2, 1 + hpM); s.spd = (u.card >= 0 ? b.cards[u.card].spd : u.def.spd) * Math.max(0.2, 1 + spdM); s.aspd = Math.max(0.25, 1 + aspdM);
    let zone = 0; for (const g of b.cfg.gim) if (g.k === 'hill' && g.lane === st.lane && st.x >= g.a && st.x <= g.b) zone += 0.25;
    if (b.gim.fog && !b.flags.some(f => f.kind === 'lantern' && f.owner === st.team && f.lane === st.lane)) zone -= st.team === 0 ? b.gim.fog : b.gim.fog * 0.3;
    s.range = u.attack ? u.attack.range * (1 + rngM + zone + 0.08 * i) + 0.5 * i : 0;
    if (u.c.max !== s.max && u.hp > 0) u.hp = Math.max(1, u.hp * s.max / u.c.max);
    u.c = s;
  });
  for (const st of b.stacks) st.dirty = false; b.dirty = false;
}

/** Best combo for a tower listed bottom → top. The longest recipe wins; exact-order recipes beat loose ones. */
export function findRecipe(list: RecipeDef[], ids: string[]): RecipeDef | undefined {
  if (ids.length < 2) return undefined;
  const has = (r: RecipeDef) => { if (r.ordered) return ids.some((_, i) => r.need.every((x, k) => ids[i + k] === x)); const pool = [...ids]; return r.need.every(x => { const i = pool.indexOf(x); if (i < 0) return false; pool.splice(i, 1); return true; }); };
  return list.filter(has).sort((x, y) => y.need.length - x.need.length || Number(y.ordered ?? 0) - Number(x.ordered ?? 0))[0];
}
export const harmonyOf = (se: Section[]): 'unison' | 'chord' | null => { const k = new Set(se).size; return se.length < 3 ? null : k === 1 ? 'unison' : k === se.length || k === 5 ? 'chord' : null; };
function combo(b: Battle, st: Stack) {
  if (st.team !== 0) return; const ids = st.units.map(u => u.def.id).filter(i => i !== 'cart'), prev = st.recipe;
  st.recipe = findRecipe(b.content.recipes, ids)?.id ?? null;
  if (st.recipe && st.recipe !== prev) { b.stats.recipes.add(st.recipe); b.events.push({ t: 'recipe', id: st.recipe, stack: st.id, lane: st.lane, x: st.x }); for (const u of st.units) heal(b, st, u, u.c.max * 0.15); }
  const h = harmonyOf(st.units.flatMap(u => u.def.sect ? [u.def.sect] : []));
  if (h && h !== st.harmony) b.events.push({ t: 'harmony', k: h, stack: st.id }); st.harmony = h;
  b.stats.maxFloors = Math.max(b.stats.maxFloors, ids.length); st.dirty = b.dirty = true;
}

// ───────────────────────── combat primitives ─────────────────────────
const isBoss = (u: Unit) => u.def.tags?.includes('boss') ?? false;
export function addStatus(b: Battle, st: Stack, u: Unit, id: StatusId, d: number, v = 0) {
  if (u.hp <= 0) return; const bad = BAD.includes(id);
  if (bad) { if (u.st.has('invuln')) return; if ((id === 'freeze' || id === 'slow') && u.c.flags.has('warm')) return; if (id === 'silence' && u.c.flags.has('unsilence')) return; d *= Math.max(0.1, 1 - u.c.sres); if (isBoss(u) && (id === 'stun' || id === 'freeze' || id === 'sleep')) d *= 0.35; }
  const o = u.st.get(id); if (id === 'poison' && o) v = Math.min(o.v + v, v * 6); u.st.set(id, { t: Math.max(d, o?.t ?? 0), v: Math.max(v, o?.v ?? 0) });
  if (id === 'silence') b.dirty = true;
  if ((id === 'stun' || id === 'freeze' || id === 'sleep') && u.wind > 0) u.wind = 0;
  if (isBoss(u) && (id === 'stun' || id === 'freeze' || id === 'sleep')) b.teles = b.teles.filter(t => t.uid !== u.uid);
  if (!o) b.events.push({ t: 'status', stack: st.id, uid: u.uid, st: id });
}
function heal(b: Battle, st: Stack, u: Unit, v: number) { if (u.hp <= 0 || v <= 0) return; const g = Math.min(v, u.c.max - u.hp); if (g <= 0) return; u.hp += g; if (g > u.c.max * 0.03) b.events.push({ t: 'heal', stack: st.id, uid: u.uid, v: g }); }
function knock(b: Battle, st: Stack, d: number, force = false) {
  if (st.cart) return; const r = st.units[0].c.kbres; if (!force && r >= 1) return;
  d *= (1 - r * (force ? 0.5 : 1)) / (1 + 0.22 * (st.units.length - 1)) * (b.gim.grav ? 1.5 : 1); if (d < 0.15) return;
  st.kbT = 0.42; st.kbV = (st.team === 0 ? -1 : 1) * d / 0.42; for (const u of st.units) u.wind = 0; b.events.push({ t: 'kb', stack: st.id });
}
export function topple(b: Battle, st: Stack) {
  if (st.units.length < 2 || st.cart || st.units.some(u => u.c.flags.has('steady')) || st.safeT > 0) return false;
  const up = st.units.splice(1), into: number[] = [];
  up.forEach((u, i) => { const s = newStack(b, st.team, st.lane, clampX(b, st.x + (st.team === 0 ? -1 : 1) * 1.15 * (i + 1)), [u]); s.stunT = 0.8; s.safeT = 0.35; into.push(s.id); combo(b, s); });
  st.stunT = Math.max(st.stunT, 0.5); combo(b, st); b.events.push({ t: 'topple', stack: st.id, into, lane: st.lane, x: st.x }); b.dirty = true; return true;
}
const clampX = (b: Battle, x: number) => Math.max(0.5, Math.min(b.cfg.len - 0.5, x));
const stackOf = (b: Battle, u: Unit) => b.stacks.find(s => s.units.includes(u));

export function hurt(b: Battle, st: Stack, u: Unit, raw: number, src?: Unit, crit = false, rider = true): number {
  if (u.hp <= 0 || raw <= 0) return 0; const floor = st.units.indexOf(u);
  if (st.safeT > 0 || u.st.has('invuln') || (u.c.dodge > 0 && src && b.rng.chance(u.c.dodge))) { b.events.push({ t: 'miss', stack: st.id, uid: u.uid }); return 0; }
  let m = 1, eff: -1 | 0 | 1 = 0;
  if (src) { for (const t of u.def.tags ?? []) m += src.c.vs[t] ?? 0; if (src.def.sect) { if (u.def.weak === src.def.sect) { m *= 1.5; eff = 1; } else if (u.def.resist === src.def.sect) { m *= 0.6; eff = -1; } } if (crit) m *= 1.25 + src.c.critDmg; }
  if (u.st.has('mark')) m *= 1.25; if (u.st.has('break')) m *= 1.2; if (u.st.has('sleep')) { m *= 1.4; u.st.delete('sleep'); }
  let d = raw * m; const ar = src?.c.flags.has('pierce') ? 0 : u.c.armor * (u.st.has('break') ? 0.4 : 1) * (u.card < 0 ? b.cfg.power.atk : 1); d = Math.max(d * 0.15, d - ar) * (1 - u.c.dr);
  if (u.shield > 0) { const a = Math.min(u.shield, d); u.shield -= a; d -= a; if (d <= 0) { b.events.push({ t: 'shield', stack: st.id, uid: u.uid }); return a; } }
  u.hp -= d; if (src) { src.dealt += d; (u as Unit & { by?: Unit }).by = src; if (src.card >= 0) b.stats.dealt[src.def.id] = (b.stats.dealt[src.def.id] ?? 0) + d; if (src.c.leech > 0) { const ss = stackOf(b, src); if (ss) heal(b, ss, src, d * src.c.leech); } }
  b.events.push({ t: 'hit', stack: st.id, uid: u.uid, v: d, crit, eff, team: st.team, x: st.x, lane: st.lane, floor });
  if (src && rider) {
    for (const h of src.c.hits) {
      if (h.p !== undefined && !b.rng.chance(h.p)) continue;
      if (h.st) addStatus(b, st, u, h.st, (h.d ?? 2) * (1 + src.c.sdur), h.st === 'burn' || h.st === 'poison' ? src.c.atk * (h.v ?? 0.3) : h.v ?? 0.3);
      if (h.kb) knock(b, st, h.kb); if (h.topple) topple(b, st); if (h.coin) { if (st.team === 1) gain(b, h.coin, st.id); else b.groove = Math.max(0, b.groove - h.coin); }
      if (h.heal) { const ss = stackOf(b, src); if (ss) for (const o of ss.units) heal(b, ss, o, src.c.atk * h.heal); }
      if (h.chain) { const o = b.stacks.filter(s => s.team === st.team && s !== st && s.lane === st.lane && Math.abs(s.x - st.x) < 4).sort((p, q) => Math.abs(p.x - st.x) - Math.abs(q.x - st.x))[0]; if (o) { b.events.push({ t: 'boom', lane: o.lane, x: o.x, r: 0.6, team: src.card >= 0 ? 0 : 1, sprite: 'chain' }); hurt(b, o, o.units[0], raw * h.chain, src, false, false); } }
    }
    if (u.c.thorns > 0) { const ss = stackOf(b, src); if (ss && Math.abs(ss.x - st.x) < 3.5) hurt(b, ss, src, u.c.atk * u.c.thorns, u, false, false); }
  }
  fire(b, st, u, 'hurt');
  const r = u.hp / u.c.max; if (u.hp > 0 && r < u.kbNext) { const s = 1 / (u.def.kb + 1); while (u.kbNext > r) u.kbNext -= s; if (floor === 0 && !u.c.flags.has('steady')) knock(b, st, 1.5); }
  return d;
}
function gain(b: Battle, v: number, stack = 0) { b.groove = Math.min(grooveCap(b), b.groove + v); if (stack) b.events.push({ t: 'groove', v, stack }); }
function fire(b: Battle, st: Stack, u: Unit, ev: string) { for (const o of u.c.ons) if (o.ev === ev) { if ((u.tm.get(o) ?? 0) > b.t || (o.p !== undefined && !b.rng.chance(o.p))) continue; if (o.cd) u.tm.set(o, b.t + o.cd); act(b, o.do, st, u); } }

function targets(b: Battle, a: Act, st: Stack, u: Unit): [Stack, Unit][] {
  const who = a.who ?? (a.a === 'heal' || a.a === 'shield' || a.a === 'cleanse' ? 'stack' : 'foes');
  if (who === 'self') return [[st, u]]; if (who === 'stack') return st.units.map(x => [st, x]);
  const foe = who === 'foes' || who === 'foelane';
  return b.stacks.filter(s => (s.team !== st.team) === foe && (who === 'all' || s.lane === st.lane) && (who !== 'foes' || Math.abs(s.x - st.x) - s.size / 2 <= (a.r ?? 2))).flatMap(s => (foe ? [s.units[0]] : s.units).map(x => [s, x] as [Stack, Unit]));
}
export function act(b: Battle, a: Act, st: Stack, u: Unit) {
  const v = a.v ?? 0;
  switch (a.a) {
    case 'heal': for (const [s, x] of targets(b, a, st, u)) heal(b, s, x, x.c.max * v); break;
    case 'shield': for (const [s, x] of targets(b, a, st, u)) { x.shield = Math.max(x.shield, u.c.max * v); b.events.push({ t: 'shield', stack: s.id, uid: x.uid }); } break;
    case 'groove': if (st.team === 0) gain(b, v, st.id); else b.groove = Math.max(0, b.groove - v); break;
    case 'gauge': if (st.team === 0) b.gauge = Math.min(100, b.gauge + v); break;
    case 'blast': b.events.push({ t: 'boom', lane: st.lane, x: st.x, r: a.r ?? 2, team: st.team }); for (const [s, x] of targets(b, a, st, u)) hurt(b, s, x, u.c.atk * v, u, false, false); break;
    case 'kb': for (const [s] of targets(b, a, st, u)) knock(b, s, v); break;
    case 'status': for (const [s, x] of targets(b, a, st, u)) addStatus(b, s, x, a.st!, a.d ?? 2, a.st === 'burn' || a.st === 'poison' ? u.c.atk * v : v); break;
    case 'cleanse': for (const [, x] of targets(b, a, st, u)) for (const k of BAD) x.st.delete(k); b.dirty = true; break;
    case 'summon': if (st.team === 1) for (let i = 0; i < Math.max(1, v); i++) if (foeCount(b) < 46) spawnFoe(b, a.id!, st.lane, clampX(b, st.x + 0.8 * i), u.baseHp / (u.def.hp * b.cfg.power.hp * b.pressure)); break;
    case 'cool': if (st.team === 0) for (const c of b.cards) c.cd = Math.max(0, c.cd - v); break;
    case 'basehp': if (st.team === 0) b.baseHp = Math.min(b.baseMax, b.baseHp + b.baseMax * v); break;
  }
}
const foeCount = (b: Battle) => b.stacks.reduce((s, x) => s + (x.team === 1 ? x.units.length : 0), 0);
export const petCount = (b: Battle) => b.stacks.reduce((s, x) => s + (x.team === 0 && !x.cart ? x.units.length : x.cart ? x.units.length - 1 : 0), 0) + b.flights.length;

function hitStack(b: Battle, st: Stack, dmg: number, layer: 'low' | 'high' | 'all', src: Unit) {
  const roll = () => b.rng.chance(src.c.crit), us = st.units.filter(u => u.hp > 0); if (!us.length) return;
  if (layer === 'all') for (const u of us) hurt(b, st, u, dmg * 0.75, src, roll()); else { const u = layer === 'high' ? us[us.length - 1] : us[0]; hurt(b, st, u, dmg, src, roll()); if (src.c.splash > 0) for (const o of b.stacks) if (o.team === st.team && o !== st && o.lane === st.lane && Math.abs(o.x - st.x) < 2 && o.units[0]?.hp > 0) hurt(b, o, o.units[0], dmg * src.c.splash, src, false, false); }
}
/** Bremen's gate bell: the first time the gate drops below half, it rings once, shoves every foe back and pays a little groove. */
function ringBell(b: Battle) {
  b.bell = true; b.baseHp = Math.max(b.baseHp, b.baseMax * 0.15); gain(b, 60); b.gauge = Math.min(100, b.gauge + 35);
  for (const s of b.stacks) if (s.team === 1) { knock(b, s, 5, true); for (const u of s.units) if (u.hp > 0) addStatus(b, s, u, 'stun', 2); } b.events.push({ t: 'bell' });
}
function hitBase(b: Battle, team: 0 | 1, dmg: number, lane: number) {
  if (team === 1) { if (b.cfg.goal.k === 'survive') return; const lock = b.cfg.goal.k === 'boss' && !b.bossDead; b.enemyHp = Math.max(lock ? 1 : -1e9, b.enemyHp - dmg); }
  else { b.baseHp -= dmg; b.stats.perfect = false; if (!b.bell && b.baseHp < b.baseMax * 0.5) ringBell(b); }
  b.events.push({ t: 'base', team, v: dmg, lane });
}
const canAir = (st: Stack, u: Unit, i: number) => st.team === 1 || st.fly || i >= 1 || !!u.attack?.air || u.c.flags.has('antiAir');
const gapTo = (a: Stack, o: Stack) => Math.abs(o.x - a.x) - (a.size + o.size) / 2 + 0.5;
function findTarget(b: Battle, st: Stack, u: Unit, i: number, range: number): Stack | 'base' | null {
  const dir = st.team === 0 ? 1 : -1, air = canAir(st, u, i), sn = u.c.flags.has('sniper'), cross = u.c.flags.has('cross'); let best: Stack | null = null, bs = Infinity;
  for (const o of b.stacks) {
    if (o.team === st.team || (o.lane !== st.lane && !(cross && Math.abs(o.lane - st.lane) === 1)) || (o.fly && !air) || o.units[0].hp <= 0) continue;
    if ((o.x - st.x) * dir < -0.8) continue; const g = gapTo(st, o); if (g > range) continue;
    const s = (sn ? -o.units[0].hp : g) - (i >= 1 && o.fly ? 100 : 0) + (o.lane !== st.lane ? 3 : 0); if (s < bs) { bs = s; best = o; }
  }
  if (best) return best;
  const end = st.team === 0 ? b.cfg.len - st.x : st.x; return end - st.size / 2 <= Math.max(0.6, range) && !(st.team === 0 && b.cfg.goal.k === 'survive') ? 'base' : null;
}
function release(b: Battle, st: Stack, u: Unit, i: number) {
  const at = u.attack!, air = canAir(st, u, i); let tg: Stack | 'base' | null = u.tgt === -1 ? 'base' : b.stacks.find(s => s.id === u.tgt && s.units[0]?.hp > 0) ?? null;
  if (!tg) tg = findTarget(b, st, u, i, u.c.range + 0.5); if (!tg) return;
  const dmg = u.c.atk * (1 + (u.st.get('rage')?.v ?? 0) - (u.st.get('weak')?.v ?? 0)), n = at.hits ?? 1, layer = at.layer ?? (at.kind === 'lob' ? 'high' : at.kind === 'beam' ? 'all' : 'low');
  const tx = tg === 'base' ? (st.team === 0 ? b.cfg.len : 0) : tg.x, lane = tg === 'base' ? st.lane : tg.lane;
  for (let k = 0; k < n; k++) {
    if (at.kind === 'melee') {
      if (tg === 'base') hitBase(b, st.team === 0 ? 1 : 0, dmg, st.lane);
      else if (at.aoe) { b.events.push({ t: 'boom', lane, x: tx, r: at.aoe, team: st.team }); for (const o of [...b.stacks]) if (o.team !== st.team && o.lane === lane && Math.abs(o.x - tx) - o.size / 2 <= at.aoe && (!o.fly || air)) hitStack(b, o, dmg, layer, u); }
      else hitStack(b, tg, dmg, layer, u);
    } else if (at.kind === 'beam') {
      const dir = st.team === 0 ? 1 : -1; b.events.push({ t: 'proj', p: { at: 0, from: b.tick, team: st.team, lane, x0: st.x, x: st.x + dir * u.c.range, tgt: 0, dmg, src: u, aoe: 0, layer, kind: 'beam', sprite: at.proj ?? 'beam', air, crit: false } });
      for (const o of [...b.stacks]) if (o.team !== st.team && o.lane === lane && (o.x - st.x) * dir > -0.5 && gapTo(st, o) <= u.c.range) hitStack(b, o, dmg, layer, u);
      const end = st.team === 0 ? b.cfg.len - st.x : st.x; if (end <= u.c.range + 0.5) hitBase(b, st.team === 0 ? 1 : 0, dmg, st.lane);
    } else {
      const d = Math.abs(tx - st.x), fl = (at.kind === 'lob' ? 0.55 + d * 0.02 : d / 20) + k * 0.12;
      const p: Proj = { at: b.tick + Math.max(2, Math.round(fl * TPS)), from: b.tick + Math.round(k * 0.12 * TPS), team: st.team, lane, x0: st.x, x: tx, tgt: tg === 'base' ? -1 : tg.id, dmg, src: u, aoe: at.aoe ?? 0, layer, kind: at.kind, sprite: at.proj ?? 'ball', air, crit: false };
      b.projs.push(p); b.events.push({ t: 'proj', p });
    }
  }
  if (u.def.suicide) { u.hp = 0; u.spent.add('cheat'); u.spent.add('revive'); }
}

// ───────────────────────── player commands ─────────────────────────
export function canDeploy(b: Battle, i: number, stack?: number): DeployFail | 'ok' {
  if (b.over) return 'over'; const c = b.cards[i]; if (!c) return 'gone'; if (c.cd > 0) return 'cooldown'; if (petCount(b) >= b.rules.maxUnits) return 'cap';
  if (stack !== undefined) { const st = b.stacks.find(s => s.id === stack && s.team === 0); if (!st) return 'gone'; if (st.x > b.cfg.len * b.rules.throwR) return 'range'; if (st.units.length - (st.cart ? 1 : 0) + b.flights.filter(f => f.stack === stack).length >= b.rules.stackMax) return 'full'; }
  return b.groove < c.cost ? 'groove' : 'ok';
}
export function deploy(b: Battle, i: number, to: { lane: number; stack?: number }): DeployFail | 'ok' {
  const r = canDeploy(b, i, to.stack); if (r !== 'ok') return r; const c = b.cards[i];
  b.groove -= c.cost; c.cd = c.cdMax = Math.max(0.01, c.cool); b.stats.deployed++; b.stats.used[c.def.id] = (b.stats.used[c.def.id] ?? 0) + 1;
  const st = to.stack !== undefined ? b.stacks.find(s => s.id === to.stack)! : null;
  if (!st) { land(b, i, null, to.lane, 1); return 'ok'; }
  const dur = 0.3 + st.x * 0.012; b.flights.push({ at: b.tick + Math.round(dur * TPS), card: i, lane: st.lane, stack: st.id, x: st.x }); b.events.push({ t: 'throw', card: i, stack: st.id, lane: st.lane, x: st.x, dur }); return 'ok';
}
function land(b: Battle, i: number, st: Stack | null, lane: number, x: number) {
  const c = b.cards[i], u = newUnit(b, c.def, i, c.atk, c.hp);
  if (st) { st.units.push(u); if (st.units.length === b.rules.stackMax) b.stats.towers++; combo(b, st); refresh(b); b.events.push({ t: 'join', stack: st.id, uid: u.uid }); for (const o of st.units) fire(b, st, o, 'join'); fire(b, st, u, 'deploy'); }
  else { const s = newStack(b, 0, lane, x, [u]); combo(b, s); refresh(b); fire(b, s, u, 'deploy'); }
}
export function upgradeStage(b: Battle) { const c = levelCost(b); if (b.over || b.lv >= b.rules.levels || b.groove < c) return false; b.groove -= c; b.lv++; b.events.push({ t: 'level', lv: b.lv }); return true; }

export function useMaestro(b: Battle, i: number, to: { lane: number; stack?: number }): boolean {
  const id = b.cfg.maestro[i], sp = MAESTRO_SPEC[id]; if (!sp || b.over || b.gauge < sp.cost) return false;
  const st = b.stacks.find(s => s.id === to.stack && s.team === 0); if (sp.target === 'stack' && !st) return false;
  const mine = b.stacks.filter(s => s.team === 0), foes = b.stacks.filter(s => s.team === 1), pow = b.cards.reduce((s, c) => s + c.atk, 0) / Math.max(1, b.cards.length);
  const ghost = newUnit(b, { id: 'maestro', name: { ko: '', en: '' }, hp: 1, atk: 0, spd: 0, kb: 0 }, -1, pow, 1);
  switch (id) {
    case 'drumroll': for (const s of foes) { knock(b, s, 3, true); for (const u of s.units) addStatus(b, s, u, 'stun', 1.4); } break;
    case 'hymn': for (const s of mine) for (const u of s.units) { heal(b, s, u, u.c.max * 0.4); for (const k of BAD) u.st.delete(k); } b.baseHp = Math.min(b.baseMax, b.baseHp + b.baseMax * 0.05); break;
    case 'encore': for (const c of b.cards) c.cd = 0; b.groove = Math.min(grooveCap(b), b.groove + 90 + 25 * b.lv); break;
    case 'flip': if (st!.units.length < 2 || st!.cart) return false; st!.units.reverse(); st!.safeT = 0.4; combo(b, st!); refresh(b); for (const u of st!.units) heal(b, st!, u, u.c.max * 0.12); break;
    case 'lullaby': for (const s of foes) if (s.lane === to.lane) for (const u of s.units) addStatus(b, s, u, 'sleep', 5); break;
    case 'firework': for (const s of foes) if (s.lane === to.lane) for (const u of s.units) { hurt(b, s, u, pow * 5, ghost, false, false); addStatus(b, s, u, 'burn', 4, pow * 0.4); } break;
    case 'metronome': for (const s of mine) for (const u of s.units) addStatus(b, s, u, 'haste', 9, 0.4); break;
    case 'spotlight': for (const u of st!.units) { addStatus(b, st!, u, 'invuln', 5); addStatus(b, st!, u, 'rage', 7, 0.6); } break;
    case 'gather': { const l = mine.filter(s => s.lane === to.lane && !s.cart).sort((p, q) => q.x - p.x); if (l.length < 2) return false; for (let k = 0; k < l.length; k++) { const s = l[k]; if (!s.units.length) continue; for (let j = k + 1; j < l.length && s.units.length < b.rules.stackMax; j++) { const o = l[j]; while (o.units.length && s.units.length < b.rules.stackMax) s.units.push(o.units.shift()!); } s.safeT = 0.5; if (s.units.length === b.rules.stackMax) b.stats.towers++; } b.stacks = b.stacks.filter(s => s.units.length); for (const s of l) if (s.units.length) { combo(b, s); for (const u of s.units) u.shield = Math.max(u.shield, u.c.max * 0.15); } break; }
    case 'rubato': for (const s of foes) for (const u of s.units) addStatus(b, s, u, 'slow', 7, 0.55); break;
    case 'solo': { const u = st!.units[st!.units.length - 1]; addStatus(b, st!, u, 'rage', 7, 1.2); addStatus(b, st!, u, 'haste', 7, 1); break; }
    case 'finale': { const n = new Set(mine.flatMap(s => s.units.map(u => u.def.sect))).size; for (const s of foes) for (const u of s.units) hurt(b, s, u, pow * (3 + 2.2 * n), ghost, false, false); for (const s of foes) knock(b, s, 2, true); if (n) hitBase(b, 1, pow * n * 2, 0); break; }
  }
  b.gauge -= sp.cost; b.stats.maestro++; b.dirty = true; b.events.push({ t: 'maestro', id, lane: to.lane, stack: st?.id ?? 0, x: st?.x ?? b.cfg.len / 2 }); return true;
}

// ───────────────────────── step ─────────────────────────
export function step(b: Battle) {
  if (b.over) return; b.tick++; b.t = b.tick * DT;
  b.groove = Math.min(grooveCap(b), b.groove + grooveRate(b) * DT); b.gauge = Math.min(100, b.gauge + 1.1 * b.rules.gauge * DT); for (const c of b.cards) if (c.cd > 0) c.cd = Math.max(0, c.cd - DT);
  if (b.t > 240 && b.tick % (30 * TPS) === 0) b.pressure *= 1.15;
  spawnWaves(b); gimmicks(b);
  for (const f of b.flights) { const s = b.stacks.find(s => s.id === f.stack); if (s) { f.x = s.x; f.lane = s.lane; } }
  for (const f of b.flights.filter(f => f.at <= b.tick)) { const s = b.stacks.find(s => s.id === f.stack && s.units.some(u => u.hp > 0)); land(b, f.card, s && s.units.length - (s.cart ? 1 : 0) < b.rules.stackMax ? s : null, f.lane, clampX(b, f.x)); }
  b.flights = b.flights.filter(f => f.at > b.tick);
  if (b.dirty || b.tick % 8 === 0) refresh(b);
  for (const p of b.projs) if (p.at <= b.tick) impact(b, p); b.projs = b.projs.filter(p => p.at > b.tick);
  for (const t of b.teles.filter(t => t.at <= b.tick)) bossAct(b, t); b.teles = b.teles.filter(t => t.at > b.tick);
  for (const st of [...b.stacks]) tickStack(b, st);
  sweep(b); flags(b); judge(b);
}
function impact(b: Battle, p: Proj) {
  if (p.tgt === -1) { hitBase(b, p.team === 0 ? 1 : 0, p.dmg, p.lane); if (!p.aoe) return; }
  const tg = b.stacks.find(s => s.id === p.tgt && s.units.length), x = tg?.x ?? p.x;
  if (p.aoe) { b.events.push({ t: 'boom', lane: p.lane, x, r: p.aoe, team: p.team, sprite: p.sprite }); for (const o of [...b.stacks]) if (o.team !== p.team && o.lane === p.lane && Math.abs(o.x - x) - o.size / 2 <= p.aoe && (!o.fly || p.air)) hitStack(b, o, p.dmg, p.layer, p.src); }
  else if (tg) hitStack(b, tg, p.dmg, p.layer, p.src);
}
function spawnWaves(b: Battle) {
  for (const s of b.waves) {
    if (s.done) continue; const w = s.w;
    if (!s.armed) { if (b.enemyHp / b.enemyMax <= w.hp!) { s.armed = true; s.next = b.tick + w.at * TPS; } else continue; }
    while (!s.done && b.tick >= s.next) {
      if (foeCount(b) >= 46) { s.next = b.tick + 15; break; }
      const lane = w.lane === undefined || w.lane < 0 || w.lane >= b.cfg.lanes ? b.rng.int(b.cfg.lanes) : w.lane; spawnFoe(b, w.id, lane, b.cfg.len - 0.8, w.mul ?? 1, w.carry);
      if (--s.left > 0) s.next += (w.gap ?? 1) * TPS; else if (w.every && (w.until === undefined || b.t + w.every < w.until)) { s.left = w.n ?? 1; s.next += w.every * TPS; } else s.done = true;
    }
  }
}
function gimmicks(b: Battle) {
  for (const g of b.cfg.gim) switch (g.k) {
    case 'tide': { const p = b.t % g.every, on = b.t > g.every && p < g.dur; if (on !== b.gim.tide) { b.gim.tide = on; b.events.push({ t: 'gim', k: 'tide', on }); } break; }
    case 'blizzard': { const p = b.t % g.every, on = b.t > g.every && p < g.dur; if (on !== b.gim.storm) { b.gim.storm = on; b.events.push({ t: 'gim', k: 'blizzard', on }); if (on) for (const s of b.stacks) if (s.team === 0 && !s.cart && s.units.length < 3) for (const u of s.units) addStatus(b, s, u, 'slow', g.dur, 0.45); } break; }
    case 'spikes': if (b.tick % Math.round(g.every * TPS) === 0) { b.events.push({ t: 'gim', k: 'spikes', on: true, lane: g.lane, x: g.x }); for (const s of b.stacks) if (s.lane === g.lane && !s.fly && !s.cart && Math.abs(s.x - g.x) < 1.6 && !s.units[0].c.flags.has('surefoot')) hurt(b, s, s.units[0], s.units[0].c.max * g.v * (isBoss(s.units[0]) ? 0.2 : 1)); } break;
    case 'siege': if (b.tick % Math.round(g.every * TPS) === 0) { const f = b.stacks.filter(s => s.team === 0).sort((p, q) => q.units.length - p.units.length || q.x - p.x)[0]; if (f) { const src = newUnit(b, { id: 'siege', name: { ko: '공성 병기', en: 'Siege' }, hp: 1, atk: 0, spd: 0, kb: 0 }, -1, 0, 1), p: Proj = { at: b.tick + 45, from: b.tick, team: 1, lane: f.lane, x0: b.cfg.len, x: f.x, tgt: 0, dmg: g.v * b.cfg.power.atk * b.pressure, src, aoe: 1.4, layer: 'high', kind: 'lob', sprite: 'boulder', air: true, crit: false }; b.projs.push(p); b.events.push({ t: 'proj', p }, { t: 'gim', k: 'siege', on: true, lane: f.lane, x: f.x }); } } break;
  }
}
const CC: StatusId[] = ['freeze', 'stun', 'sleep'];
function tickStack(b: Battle, st: Stack) {
  if (st.stunT > 0) st.stunT -= DT; if (st.safeT > 0) st.safeT -= DT;
  for (const u of st.units) {
    if (u.hp <= 0) continue;
    for (const [k, s] of u.st) { s.t -= DT; if ((k === 'burn' || k === 'poison') && b.tick % 15 === 0) { const d = s.v * 0.5 * (isBoss(u) ? 0.7 : 1); u.hp -= d; b.events.push({ t: 'hit', stack: st.id, uid: u.uid, v: d, crit: false, eff: 0, team: st.team, x: st.x, lane: st.lane, floor: st.units.indexOf(u) }); } if (s.t <= 0) { u.st.delete(k); if (k === 'silence') b.dirty = true; } }
    if (u.c.regen > 0) u.hp = Math.min(u.c.max, u.hp + u.c.max * u.c.regen * DT);
    for (const e of u.c.ticks) { const t = u.tm.get(e) ?? 0; if (!t) u.tm.set(e, b.t + e.every); else if (b.t >= t) { u.tm.set(e, b.t + e.every); act(b, e.do, st, u); } }
    if (u.bossT) bossTick(b, st, u);
  }
  if (!st.units.length || st.units[0].hp <= 0) return;
  if (st.kbT > 0) { st.kbT -= DT; st.x = clampX(b, st.x + st.kbV * DT); st.moving = false; return; }
  const bot = st.units[0], dir = st.team === 0 ? 1 : -1; st.moving = false;
  if (st.stunT <= 0 && !CC.some(k => bot.st.has(k))) {
    const reach = bot.attack && bot.c.atk > 0 ? bot.c.range : st.cart ? 0.8 : 2.6; let stop = false;
    for (const o of b.stacks) { if (o.team === st.team || o.lane !== st.lane || (o.x - st.x) * dir < -0.6) continue; const g = gapTo(st, o), can = !o.fly || canAir(st, bot, 0); if (st.fly || !o.fly || can ? g <= (can ? reach : 0.4) : false) { stop = true; break; } }
    if (!stop && !st.cart) { const end = st.team === 0 ? b.cfg.len - st.x : st.x; if (end - st.size / 2 <= Math.max(0.55, Math.min(reach, 6))) stop = true; }
    if (!stop) {
      let v = bot.c.spd * (bot.c.flags.has('noWeight') ? 1 : Math.max(0.55, 1 - 0.1 * (st.units.length - 1 - (st.cart ? st.units.length - 1 : 0)))); if (bot.st.has('slow')) v *= 1 - bot.st.get('slow')!.v; if (bot.st.has('haste')) v *= 1 + bot.st.get('haste')!.v * 0.5;
      if (!st.fly && !bot.c.flags.has('swim') && b.gim.tide && b.cfg.gim.some(g => g.k === 'tide' && g.lanes.includes(st.lane))) v *= 0.45;
      if (!st.fly && !bot.c.flags.has('surefoot') && b.cfg.gim.some(g => g.k === 'syrup' && g.lane === st.lane && st.x >= g.a && st.x <= g.b)) v *= 0.5;
      st.x = Math.max(0.5, Math.min(b.cfg.len - 0.3, st.x + dir * v * DT)); st.moving = true;
    }
  }
  if (st.stunT > 0) return;
  const n = st.units.length;
  for (let i = 0; i < n; i++) {
    const u = st.units[i]; if (!u || u.hp <= 0 || !u.attack || u.c.atk <= 0 || CC.some(k => u.st.has(k))) continue;
    const sp = DT * u.c.aspd * (1 + (u.st.get('haste')?.v ?? 0)) * (1 - (u.st.get('slow')?.v ?? 0) * 0.6);
    if (u.wind > 0) { u.wind -= sp; if (u.wind <= 0) { u.wind = 0; u.cd = u.attack.cd; release(b, st, u, i); } continue; }
    u.cd -= sp; if (u.cd > 0) continue; const tg = findTarget(b, st, u, i, u.c.range); if (!tg) { u.cd = 0; continue; }
    u.tgt = tg === 'base' ? -1 : tg.id; u.wind = Math.max(0.03, u.attack.wind); b.events.push({ t: 'attack', stack: st.id, uid: u.uid, kind: u.attack.kind, tx: tg === 'base' ? (st.team === 0 ? b.cfg.len : 0) : tg.x });
  }
}
function bossTick(b: Battle, st: Stack, u: Unit) {
  if (CC.some(k => u.st.has(k))) return;
  u.def.boss!.forEach((a, i) => { if (a.below !== undefined && u.hp / u.c.max > a.below) return; u.bossT![i] -= DT; if (u.bossT![i] > 0) return; u.bossT![i] = a.every; const tg: Telegraph = { at: b.tick + Math.round((a.tele ?? 1.5) * TPS), from: b.tick, act: a, uid: u.uid, stack: st.id, lane: st.lane, x: st.x }; b.teles.push(tg); b.events.push({ t: 'tele', tg }); });
}
function bossAct(b: Battle, tg: Telegraph) {
  const st = b.stacks.find(s => s.units.some(u => u.uid === tg.uid)), u = st?.units.find(u => u.uid === tg.uid); if (!st || !u || u.hp <= 0) return; const a = tg.act, v = a.v ?? 1, foes = b.stacks.filter(s => s.team === 0);
  switch (a.a) {
    case 'summon': for (let i = 0; i < (a.n ?? 2); i++) if (foeCount(b) < 46) spawnFoe(b, a.id!, a.r ? b.rng.int(b.cfg.lanes) : st.lane, clampX(b, st.x + 1 + i * 0.7)); break;
    case 'slam': b.events.push({ t: 'boom', lane: st.lane, x: st.x, r: a.r ?? 4, team: 1, sprite: 'slam' }); for (const s of foes) if (s.lane === st.lane && Math.abs(s.x - st.x) <= (a.r ?? 4)) { for (const x of [...s.units]) hurt(b, s, x, u.c.atk * v, u, false, false); if (!topple(b, s)) knock(b, s, 2, true); } break;
    case 'hush': for (const s of foes) for (const x of s.units) addStatus(b, s, x, 'silence', a.d ?? 4); break;
    case 'hop': { const l = [...Array(b.cfg.lanes).keys()].filter(l => l !== st.lane); if (l.length) { st.lane = l.sort((p, q) => foes.filter(s => s.lane === p).length - foes.filter(s => s.lane === q).length)[0]; b.dirty = true; } break; }
    case 'heal': heal(b, st, u, u.c.max * v); break; case 'shield': u.shield = u.c.max * v; b.events.push({ t: 'shield', stack: st.id, uid: u.uid }); break;
    case 'beam': for (const s of foes) if (s.lane === tg.lane) for (const x of [...s.units]) hurt(b, s, x, u.c.atk * v, u, false, false); break;
    case 'steal': b.groove = Math.max(0, b.groove - v * grooveCap(b)); break; case 'gust': for (const s of foes) knock(b, s, v, true); break;
    case 'rage': addStatus(b, st, u, 'rage', a.d ?? 8, v); addStatus(b, st, u, 'haste', a.d ?? 8, v * 0.6); break; case 'blink': st.x = clampX(b, st.x + v); break;
  }
  b.events.push({ t: 'bossact', a: a.a, stack: st.id, lane: tg.lane, x: st.x });
}
function sweep(b: Battle) {
  for (const st of [...b.stacks]) {
    if (!st.units.some(u => u.hp <= 0)) continue; const low = st.units[0], out: { u: Unit; f: number }[] = [];
    st.units.forEach((u, f) => { if (u.hp > 0) return;
      if (u.c.flags.has('cheat') && !u.spent.has('cheat')) { u.spent.add('cheat'); u.hp = Math.max(1, u.c.max * 0.1); u.st.set('invuln', { t: 1.2, v: 0 }); return; }
      if (u.c.flags.has('revive') && !u.spent.has('revive')) { u.spent.add('revive'); u.hp = u.c.max * 0.4; st.stunT = Math.max(st.stunT, 1.4); st.safeT = Math.max(st.safeT, 1.2); b.events.push({ t: 'heal', stack: st.id, uid: u.uid, v: u.hp }); return; } out.push({ u, f }); });
    if (!out.length) continue;
    for (const { u, f } of out) {
      const boss = isBoss(u); let coin = 0; fire(b, st, u, 'death'); const by = (u as Unit & { by?: Unit }).by, bs = by && stackOf(b, by); if (by && bs) fire(b, bs, by, 'kill');
      if (st.team === 1) { b.kills++; b.stats.kills++; coin = Math.round((u.def.bounty ?? 8) * b.rules.bounty * (1 + (by?.c.bounty ?? 0))); gain(b, coin); b.gauge = Math.min(100, b.gauge + (boss ? 25 : 1.6) * b.rules.gauge); if (boss) b.bossDead = !b.stacks.some(s => s.units.some(x => x !== u && x.hp > 0 && isBoss(x))) ; if (u.def.split) for (let i = 0; i < u.def.split.n; i++) if (foeCount(b) < 50) spawnFoe(b, u.def.split.id, st.lane, clampX(b, st.x + i * 0.6 - 0.3), u.baseHp / (u.def.hp * b.cfg.power.hp * b.pressure)); }
      else b.stats.lost++;
      b.events.push({ t: 'death', stack: st.id, uid: u.uid, def: u.def.id, team: st.team, lane: st.lane, x: st.x, floor: f, coin, boss });
    }
    const dead = new Set(out.map(o => o.u)); st.units = st.units.filter(u => !dead.has(u)); b.dirty = true;
    if (!st.units.length) { b.stacks = b.stacks.filter(s => s !== st); continue; }
    combo(b, st);
    if (dead.has(low)) { st.size = st.units[0].def.size ?? 1; st.fly = st.units[0].def.tags?.includes('flying') ?? false; st.safeT = 0.35; st.stunT = Math.max(st.stunT, 0.2); if (st.team === 0) b.stats.falls++; refresh(b); b.events.push({ t: 'fall', stack: st.id, n: st.units.length, lane: st.lane, x: st.x }); for (const u of st.units) { act(b, { a: 'blast', v: 0.4, r: 1.6 }, st, u); fire(b, st, u, 'fall'); } }
  }
}
function flags(b: Battle) {
  b.flags.forEach((f, i) => {
    let a = 0, e = 0; for (const s of b.stacks) if (s.lane === f.lane && !s.fly && Math.abs(s.x - f.x) < 1.8) s.team === 0 ? a++ : e++;
    if (a && !e) f.prog = Math.min(1, f.prog + DT / 1.2); else if (e && !a) f.prog = Math.max(-1, f.prog - DT / 1.6);
    const own = f.prog >= 1 ? 0 : f.prog <= -1 ? 1 : f.owner; if (own !== f.owner) { f.owner = own; b.dirty = true; if (own === 0) b.stats.flags++; b.events.push({ t: 'flag', i, owner: own }); }
    if (f.kind === 'grave' && f.owner !== 0 && f.every) { f.t += DT; if (f.t >= f.every) { f.t = 0; if (foeCount(b) < 40) spawnFoe(b, f.spawn!, f.lane, f.x, 0.8); } }
  });
}
function judge(b: Battle) {
  const g = b.cfg.goal; let win = false, lose = false;
  if (g.k === 'siege') win = b.enemyHp <= 0; else if (g.k === 'survive') win = b.t >= g.t; else if (g.k === 'boss') win = b.bossIn && b.bossDead; else { const c = b.stacks.find(s => s.cart); if (!c || c.units[0]?.def.id !== 'cart') lose = true; else win = c.x >= b.cfg.len - 1.2; }
  if (b.baseHp <= 0) lose = true; if (!win && !lose) return; b.over = true; b.win = win && !(lose && g.k !== 'siege'); if (b.win) b.baseHp = Math.max(1, b.baseHp); b.events.push({ t: 'end', win: b.win });
}
