import { Rng, sub } from '../core/rng';
import { BOND_V, LEGENDS, MERC, RECIPES, RULE_V, WALL_V, legendChance, ROLES, type AtkKind, type Element, type Role } from '../data/mercs';
import { BRAND, BRANDS, GREATS, fusionOf, brandVals, zero, type BrandCtx, type Stats } from '../data/brands';
import { applyMods, baseMods, type RunMods } from '../data/mods';
import { RELIC, type Rarity } from '../data/relics';
import { BOSS, BOSSES, ENEMY, SUPPORT, type Affix, type EnemyDef } from '../data/enemies';
import { COMMANDER, TACTIC } from '../data/command';
import { REGIONS, TILE_V, buildWave, type TileKind, type WaveDef } from '../data/stages';
import { ABYSS, DIFFS, RULE, applyFoe, baseFoe, type Flag, type Foe } from '../data/rules';
import { TALENT, patch, type Op, type Skill } from '../data/skills';
import { WEATHER_V } from '../data/weather';
import { WORK, WORKS } from '../data/works';
import { CURVE, DRAFT_COST, DRAFT_STEP, GROW, LEVY, LEVY_COST, LV_STEP, MAXSTAR, SLOT, START_GOLD, TILE_COST } from './const';
import { CELLS, COLS, DT, GATES, LANES, ORDER, ROWS, SPAWN, WALL, cellOf, laneOf, laneX, startsOpen, unitX } from './field';
import { castSkill } from './skills';
import { hazAt, weatherStep, type Hazard } from './weather';
import { lastBreath, moveFoes, soldiersStep } from './foes';
import { build, hallowed, ignite, litCol, put, raise, raze, workR, worksStep } from './works';
import { useTactic } from './tactics';
import type { BattleConf, BrandHave, Carry, Cmd, DeckMerc, Enemy, Ev, Grave, Odd, Pending, Shot, Soldier, Unit, Work, Zone } from './types';

export * from './const';
export * from './types';
export { CELLS, COLS, DT, GATES, LANE, LANES, ORDER, ROWS, SPAWN, WALL, cellOf, laneX, startsOpen, unitX } from './field';
export { workCost } from './works';
const BONDS = [2, 3, 4];
interface Kit { ops: Op[]; skill: Skill; lv: number }
interface Hurt { crit?: boolean; el?: string; dot?: boolean; skill?: boolean; pen?: number; heavy?: boolean; final?: boolean }

export class Battle {
  readonly rngs: Record<'summon' | 'merge' | 'fight' | 'offer' | 'spawn' | 'weather', Rng>;
  tick = 0; time = 0; gold = START_GOLD; levy = 0; goldFrac = 0; wall = 100; wallMax = 100; shield = 0; shieldT = 0; shieldBurst = 0;
  units: Unit[] = []; enemies: Enemy[] = []; shots: Shot[] = []; soldiers: Soldier[] = []; zones: Zone[] = []; graves: Grave[] = []; works: (Work | null)[] = [null, null, null, null, null]; ev: Ev[] = []; pending: Pending[] = [];
  open: boolean[] = []; tileKind: (TileKind | null)[] = []; relics: string[] = []; mods: RunMods = baseMods(); readonly foe: Foe = baseFoe(); readonly flags = new Set<Flag>();
  bonds: { kind: 'role' | 'origin'; id: string; n: number; step: number }[] = [];
  wave = -1; waveTime = 99; nextIn = 16; queue: { type: string; at: number; elite?: Affix[]; boss?: string; gate: number }[] = []; waveDef: WaveDef | null = null; spawned = true;
  grudge = 0; hold = false; wish: string | null = null; over: 'win' | 'lose' | null = null; rerolls = 1; free = 0; rebirth = false; legendNext = false;
  readonly tactics: string[]; tacCd: number[] = []; haste = 0; hasteV = 0; rally = 0; rallyV = 0; tax = 0; dark = 0; warcry = 0; volley = 0; unsealed = 0;
  later: { at: number; fn: () => void }[] = []; log: [number, Cmd][] = []; haz: Hazard | null = null; dealt: Record<string, number> = {};
  count = { drafts: 0, merges: 0, ascends: 0, great: 0, fired: 0, kills: 0, topStar: 1, legends: 0, calls: 0, reactions: 0, maxBonds: 0, wished: 0, paid: 0, bossKills: 0, elites: 0, earned: 0, picks: 0, peeled: 0, maxHit: 0, built: 0, works: 0, tactics: 0, raised: 0 };
  private uid = 1; private eid = 1; private sid = 1; private dirty = true; private lost = 0; private kits = new Map<string, Kit>(); private byId = new Map<number, Enemy>(); private topAt = -1; private topV = 0;
  /** 이번 판에 도는 낙인. 서로 융합되는 짝 다섯 쌍과 둘을 더 뽑아, 시작할 때부터 노릴 것을 정할 수 있다. */
  readonly pool: string[];

  constructor(readonly conf: BattleConf) {
    const s = conf.seed; this.rngs = { summon: sub(s, 'summon'), merge: sub(s, 'merge'), fight: sub(s, 'fight'), offer: sub(s, 'offer'), spawn: sub(s, 'spawn'), weather: sub(s, 'weather') };
    applyFoe(this.foe, DIFFS[conf.diff].foe); for (const f of DIFFS[conf.diff].flags) this.flags.add(f);
    for (const r of [...conf.rules.map((id) => RULE[id]), ...ABYSS.slice(0, conf.abyss)]) if (r) { applyFoe(this.foe, r.foe); r.flags.forEach((f) => this.flags.add(f)); }
    for (let i = 0; i < CELLS; i++) { this.open.push(startsOpen(i % COLS, Math.floor(i / COLS))); this.tileKind.push(null); } for (const t of conf.stage.tiles) this.tileKind[cellOf(t.c, t.r)] = t.k;
    for (let i = 0; i < (conf.cells ?? 0); i++) this.freeTile(); this.gold = START_GOLD + (conf.gold ?? 0); this.grudge = conf.grudge ?? 0; this.rerolls = 1 + (conf.rerolls ?? 0); this.pool = Battle.drawPool(s, conf.brands ?? BRANDS.map((p) => p.id));
    this.tactics = [COMMANDER[conf.commander].skill, ...conf.tactics.filter((t) => TACTIC[t])]; this.tacCd = this.tactics.map((_, i) => (i ? 6 : 10)); this.recompute();
    const c = conf.carry; if (c) { for (const i of c.open) this.open[i] = true; this.relics = [...c.relics]; this.gold = c.gold; this.grudge = c.grudge; this.count.drafts = c.drafts; this.levy = c.levy; for (const w of c.works) put(this, w.i, w.id, w.lv, 0); for (const u of c.units) { const v = this.addUnit(u.id, u.star, u.c, u.r, u.brands); v.grow = u.grow; v.worth = u.worth; } this.ev.length = 0; this.count.topStar = 1; }
    else for (let i = 0; i < Math.round(this.mods.startWork); i++) this.randomWork(); this.recompute(); this.wall = this.wallMax * (c?.wall ?? 1); this.tacCd = this.tacCd.map((x) => x * Math.min(1, this.mods.tacCd)); this.startWaveGifts();
  }
  static drawPool(seed: number, all: string[]): string[] {
    if (all.length <= 14) return [...all]; const r = sub(seed, 'pool'), out: string[] = []; for (const [a, b] of r.shuffle(GREATS.filter((f) => all.includes(f.a) && all.includes(f.b)).map((f) => [f.a, f.b]))) if (out.length < 12 && !out.includes(a) && !out.includes(b)) out.push(a, b);
    const rest = r.shuffle(all.filter((id) => !out.includes(id))); while (out.length < 14) out.push(rest.pop()!); return out;
  }
  // ───────── 조회
  get waves(): number { return this.conf.endless ? Infinity : this.conf.gauntlet ? this.conf.gauntlet.length : this.conf.stage.waves; }
  /** 원정에서 이어진 웨이브까지 센 번호. 적의 세기와 보상은 이것을 따른다. */
  get waveN(): number { return Math.max(0, this.wave) + (this.conf.from ?? 0); }
  get cost(): number { if (this.free > 0) return 0; const n = this.count.drafts; if (this.mods.freeEvery && (n + 1) % this.mods.freeEvery === 0) return 0; return Math.max(3, Math.round((DRAFT_COST + n * DRAFT_STEP) * this.mods.costMul)); }
  /** 징집 등급을 하나 올리는 값. 다 올렸으면 0 */
  get levyCost(): number { return Math.round((LEVY_COST[this.levy] ?? 0) * this.mods.costMul); }
  get recast(): number { return RULE_V.recast; }
  get thorns(): number { return this.mods.thorns * 0.12 + (this.bond('guard') >= 3 ? RULE_V.thorns : 0); }
  unit(uid: number): Unit | undefined { return this.units.find((u) => u.uid === uid); }
  at(c: number, r: number): Unit | undefined { return this.units.find((u) => u.col === c && u.row === r); }
  isOpen(c: number, r: number): boolean { return c >= 0 && c < COLS && r >= 0 && r < ROWS && this.open[cellOf(c, r)]; }
  freeCell(): [number, number] | null { for (const i of ORDER) { const c = i % COLS, r = Math.floor(i / COLS); if (this.open[i] && !this.at(c, r)) return [c, r]; } return null; }
  get unlockCost(): number { return TILE_COST[Math.min(TILE_COST.length - 1, this.open.filter(Boolean).length - 21)] ?? 0; }
  touch(): void { this.dirty = true; }
  bond(id: string): number { return this.bonds.find((b) => b.id === id)?.step ?? 0; }
  /** 지금 인연 단계의 값. 없으면 0 */
  bv(id: keyof typeof BOND_V): number { const s = this.bond(id); return s ? BOND_V[id][s - 1] : 0; }
  ascendChance(b?: Unit): number { return Math.min(0.75, this.mods.ascend + this.bv('dead') + (b && this.tile(b) === 'fortune' ? TILE_V.fortune : 0)); }
  tile(u: Unit): TileKind | null { return this.tileKind[cellOf(u.col, u.row)]; }
  canMerge(a: Unit | undefined, b: Unit | undefined): boolean { return !!a && !!b && a !== b && a.star === b.star && a.star < MAXSTAR && !this.pending.some((p) => p.k === 'pick' && (p.a === a.uid || p.b === a.uid || p.a === b.uid || p.b === b.uid)); }
  laneNear(x: number): number { return laneOf(x); }
  requiemV(w: Work): number { return WORK.requiem.v[w.lv - 1]; }
  /** 부대에서 가장 센 네 명의 초당 피해. 시설과 지휘 기술의 위력은 이것을 따라 자란다. */
  top(): number { if (this.topAt === this.tick) return this.topV; this.topAt = this.tick; return (this.topV = [...this.units].sort((a, b) => b.atk - a.atk).slice(0, 4).reduce((s, u) => s + u.atk / Math.max(0.5, u.period), 0) + 14 * Math.pow(CURVE.grow, Math.min(4, this.waveN * 0.4))); }
  /** 다음 웨이브의 구성. 어느 문으로 무엇이 오는지 미리 보여 준다. */
  preview(w = this.wave + 1): WaveDef | null {
    if (w >= this.waves || w < 0) return null; const st = this.conf.stage, g = this.conf.gauntlet;
    if (g) { const id = g[w], a = BOSS[id].adds; return { tag: 'boss', boss: id, groups: [{ type: a, n: Math.max(2, Math.round(260 / ENEMY[a].hp)), gap: 0.9, at: 5, gate: w % 2 ? 0 : 2 }] }; }
    const end = this.conf.endless; return buildWave({ id: st.id, pool: st.pool, region: st.region, waves: end ? Math.floor(w / 10) * 10 + 10 : st.waves, boss: end ? BOSSES[(Math.floor(w / 10) * 2 + 1) % BOSSES.length].id : st.boss, from: this.conf.from }, w, this.foe, [...this.flags]);
  }
  /** 징집 후보. 셋을 세웠는데 모두 근접이면 다음은 원거리에서 뽑는다. 나는 적을 아예 못 때리는 불운을 막는다. */
  private drawFrom(): DeckMerc[] { const far = this.conf.deck.filter((d) => !melee(MERC[d.id].kind)); return far.length && this.units.length >= 3 && this.units.every((u) => melee(u.def.kind)) ? far : this.conf.deck; }
  /** 계승하기 전에 보여 주는 결과 확률. 실제 추첨도 이 표를 그대로 쓴다. */
  odds(a: Unit, b: Unit): Odd[] {
    const w: { id: string; w: number; tag: Odd['tag'] }[] = [], ids = this.conf.deck.map((d) => d.id), out: Odd[] = [], rec = RECIPES.filter((r) => (a.def.origin === r.a && b.def.origin === r.b) || (a.def.origin === r.b && b.def.origin === r.a)).map((r) => r.id);
    if (this.legendNext && a.star >= 4) { const l = rec.length ? rec : LEGENDS; return l.map((id) => ({ id, p: 1 / l.length, tag: 'legend' as const })); }
    for (const p of [a, b]) if (p.def.legend && !ids.includes(p.id)) ids.push(p.id);
    for (const id of ids) {
      const d = MERC[id]; let v = 1; let tag: Odd['tag'] = '';
      for (const p of [a, b]) { if (p.def.role === d.role) v += 2; if (p.def.origin === d.origin) v += 2; if (v > 4) tag = 'kin'; }
      if (a.id === id && b.id === id) { v += 8 + this.mods.twinSame; tag = 'twin'; } else if (d.legend) v += 8;
      if (this.wish === id) { v = v * 2 + 4; tag = 'wish'; } if (d.legend) tag = 'legend'; w.push({ id, w: v, tag });
    }
    const sum = w.reduce((s, x) => s + x.w, 0), base = legendChance(a.star); let left = 1; if (base) for (const id of rec) { const p = Math.min(0.8, base + this.mods.legendUp); out.push({ id, p, tag: 'legend' }); left -= p; }
    for (const x of w) { const f = out.find((q) => q.id === x.id); if (f) f.p += (x.w / sum) * left; else out.push({ id: x.id, p: (x.w / sum) * left, tag: x.tag }); } return out.sort((p, q) => q.p - p.p);
  }
  /** 두 사람의 낙인을 합친 결과. 넘친 낙인은 사라진다. */
  inherit(a: { brands: BrandHave[] }, b: { brands: BrandHave[] }, star: number): { keep: BrandHave[]; lost: BrandHave[]; fused: string[]; up: string[] } {
    const m = new Map<string, number>(), up: string[] = [], fused: string[] = [];
    for (const p of [...b.brands, ...a.brands]) { const o = m.get(p.id); if (o) { m.set(p.id, Math.min(3, o + p.lv)); up.push(p.id); } else m.set(p.id, p.lv); }
    for (let again = true; again;) {
      again = false; const ids = [...m.keys()];
      for (let i = 0; i < ids.length && !again; i++) for (let j = i + 1; j < ids.length; j++) { const f = fusionOf(ids[i], ids[j]), x = m.get(ids[i])!, y = m.get(ids[j])!; if (!f || x < 2 || y < 2) continue; m.delete(ids[i]); m.delete(ids[j]); m.set(f, Math.min(3, (m.get(f) ?? 0) + Math.floor((x + y) / 2) - 1)); fused.push(f); again = true; break; }
    }
    const own = new Set(b.brands.map((p) => p.id)), all = [...m].map(([id, lv]) => ({ id, lv })), rank = (p: BrandHave): number => (BRAND[p.id].great ? 100 : 0) + p.lv * 10 + (own.has(p.id) ? 1 : 0), keepSet = new Set([...all].sort((p, q) => rank(q) - rank(p)).slice(0, SLOT(star)));
    return { keep: all.filter((p) => keepSet.has(p)), lost: all.filter((p) => !keepSet.has(p)), fused, up: up.filter((id) => m.has(id)) };
  }
  // ───────── 플레이어의 조작. 전부 여기를 지나므로 기록을 다시 돌리면 같은 판이 된다.
  do(c: Cmd): boolean { if (this.over) return false; const ok = this.run(c); if (ok) { this.log.push([this.tick, c]); this.dirty = true; this.recompute(); } return ok; }
  static replay(conf: BattleConf, log: [number, Cmd][], until: number): Battle { const b = new Battle(conf); let i = 0; for (;;) { while (i < log.length && log[i][0] === b.tick) b.do(log[i++][1]); if (b.tick >= until || b.over) break; b.step(); b.ev.length = 0; } return b; }
  /** 원정에서 다음 싸움으로 들고 갈 것 */
  carry(): Carry { return { units: this.units.map((u) => ({ id: u.id, star: u.star - u.lent, brands: u.brands.map((p) => ({ ...p })), grow: u.grow, worth: u.worth, c: u.col, r: u.row })), relics: [...this.relics], wall: Math.max(0, this.wall / this.wallMax), gold: this.gold, open: this.open.flatMap((o, i) => (o ? [i] : [])), works: this.works.flatMap((w, i) => (w ? [{ i, id: w.id, lv: w.lv }] : [])), grudge: this.grudge, drafts: this.count.drafts, levy: this.levy }; }
  private run(c: Cmd): boolean {
    switch (c.k) {
      case 'summon': {
        const cost = this.cost, cell = this.freeCell(); if (this.gold < cost || !cell) return false; if (this.free > 0) this.free--; this.gold -= cost; this.count.drafts++; this.count.paid += cost;
        const r = this.rngs.summon, id = r.pick(this.drawFrom()).id, star = Math.min(5, 1 + r.weighted([0, 1, 2, 3], (k) => LEVY[this.levy][k]) + (r.chance(this.mods.star2) ? 1 : 0)), br: BrandHave[] = r.chance(this.mods.draftBrand) ? [{ id: r.pick(this.pool), lv: Math.min(3, 1 + Math.round(this.mods.brandLv)) }] : [], u = this.addUnit(id, star, cell[0], cell[1], br); u.worth = cost || 10;
        this.ev.push({ t: 'summon', uid: u.uid, x: u.x, z: u.z, star, id, a: br.map((p) => p.id) }); return true;
      }
      case 'levy': { const g = this.levyCost; if (!g || this.gold < g) return false; this.gold -= g; this.levy++; this.ev.push({ t: 'levy', n: this.levy }); return true; }
      case 'merge': {
        const a = this.unit(c.a), b = this.unit(c.b); if (!this.canMerge(a, b)) return false;
        if (this.grudge >= 100 && !this.hold) {
          const o = this.odds(a!, b!), opts: string[] = []; if (this.wish && o.some((x) => x.id === this.wish)) opts.push(this.wish); while (opts.length < 3 && opts.length < o.length) opts.push(this.rngs.merge.weighted(o.filter((x) => !opts.includes(x.id)), (x) => x.p).id);
          this.pending.push({ k: 'pick', a: a!.uid, b: b!.uid, opts, star: this.rollStar(a!, b!) }); return true;
        }
        this.finishMerge(a!, b!, this.rngs.merge.weighted(this.odds(a!, b!), (x) => x.p).id, this.rollStar(a!, b!), false); return true;
      }
      case 'move': { const a = this.unit(c.a); if (!a || !this.isOpen(c.c, c.r) || (a.col === c.c && a.row === c.r)) return false; const o = this.at(c.c, c.r), pc = a.col, pr = a.row; this.place(a, c.c, c.r); if (o) this.place(o, pc, pr); this.ev.push({ t: 'move', uid: a.uid, x: a.x, z: a.z }); return true; }
      case 'fire': { const a = this.unit(c.a); if (!a || this.units.length < 2) return false; const g = Math.max(1, Math.floor(a.worth * this.mods.refund)); this.units.splice(this.units.indexOf(a), 1); this.count.fired++; this.earn(g, a.x, a.z); this.ev.push({ t: 'fire', x: a.x, z: a.z, id: a.id, star: a.star, n: g }); this.pending = this.pending.filter((p) => !(p.k === 'brand' && p.uid === a.uid) && !(p.k === 'pick' && (p.a === a.uid || p.b === a.uid))); return true; }
      case 'unlock': { const i = cellOf(c.c, c.r), g = this.unlockCost; if (c.c < 0 || c.c >= COLS || c.r < 0 || c.r >= ROWS || this.open[i] || this.gold < g) return false; this.gold -= g; this.open[i] = true; this.ev.push({ t: 'unlock', x: unitX(c.c), z: c.r }); return true; }
      case 'call': { if (!this.spawned || this.wave + 1 >= this.waves || this.nextIn <= 0) return false; const g = Math.floor(this.nextIn * 0.5 * this.mods.callBonus); this.count.calls++; if (g) this.earn(g, 0, 5); this.startWave(); return true; }
      case 'wish': if (c.id && !this.conf.deck.some((d) => d.id === c.id)) return false; this.wish = c.id; return true;
      case 'hold': this.hold = c.v; return true;
      case 'aim': { const a = this.unit(c.a); if (!a) return false; a.aim = c.m; return true; }
      case 'peel': { const a = this.unit(c.a); if (!a || a.seize <= 0) return false; a.seize = Math.max(0, a.seize - 2.5); if (!a.seize) { this.count.peeled++; this.ev.push({ t: 'freed', x: a.x, z: a.z, uid: a.uid }); } else this.ev.push({ t: 'peel', x: a.x, z: a.z, uid: a.uid }); return true; }
      case 'tactic': return useTactic(this, c.i, c.x, c.z, c.uid);
      case 'build': return build(this, c.i, c.id); case 'raise': return raise(this, c.i); case 'raze': return raze(this, c.i);
      case 'reroll': { const p = this.pending[c.i]; if (!p || p.k !== 'relic') return false; const cost = this.rerolls > 0 ? 0 : 12; if (this.gold < cost) return false; if (this.rerolls > 0) this.rerolls--; this.gold -= cost; p.opts = this.relicOpts(p.opts); return true; }
      case 'choose': return this.choose(c.i, c.o, c.uid);
    }
  }
  private choose(i: number, o: number, uid?: number): boolean {
    const p = this.pending[i]; if (!p) return false;
    if (p.k === 'relic') { if (o < 0) this.earn(15 + this.waveN * 3, 0, 1); else if (!p.opts[o]) return false; this.pending.splice(i, 1); if (o >= 0) this.addRelic(p.opts[o]); return true; }
    if (p.k === 'brand') { if (o < 0) { this.pending.splice(i, 1); this.earn(8 + this.waveN, 0, 1); return true; } const u = this.unit(p.uid ?? uid ?? -1); if (!u || !p.opts[o]) return false; this.pending.splice(i, 1); this.give(u, p.opts[o], p.lv); return true; }
    const a = this.unit(p.a), b = this.unit(p.b); this.pending.splice(i, 1); if (!a || !b || o < 0) return true; this.grudge = 0; this.count.picks++; this.finishMerge(a, b, p.opts[o] ?? p.opts[0], p.star, true); return true;
  }
  private rollStar(a: Unit, b: Unit): number { return Math.min(MAXSTAR, a.star - Math.max(a.lent, b.lent) + (this.rngs.merge.chance(this.ascendChance(b)) ? 2 : 1)); }
  private finishMerge(a: Unit, b: Unit, id: string, star: number, picked: boolean): void {
    const h = this.inherit(a, b, star), from = a.star - Math.max(a.lent, b.lent), up2 = star === from + 2; if (this.legendNext && a.star >= 4) this.legendNext = false;
    this.units = this.units.filter((u) => u !== a && u !== b); const u = this.addUnit(id, star, b.col, b.row, h.keep);
    u.worth = a.worth + b.worth; u.grow = Math.max(a.grow, b.grow); u.dealt = a.dealt + b.dealt; u.aim = b.aim; u.skillT = Math.min(u.skillCd, Math.max(a.skillT / a.skillCd, b.skillT / b.skillCd) * u.skillCd + 1);
    this.count.merges++; this.count.great += h.fused.length; if (up2) this.count.ascends++; if (u.def.legend) this.count.legends++; this.count.topStar = Math.max(this.count.topStar, star); const wished = id === this.wish; if (wished) this.count.wished++;
    if (h.lost.length && this.mods.scrap) this.earn(this.mods.scrap * h.lost.length, u.x, u.z); if (this.mods.mergeGold) this.earn(this.mods.mergeGold, u.x, u.z);
    if (!picked && !wished && !u.def.legend && id !== a.id && id !== b.id) this.upset(u.def.role === a.def.role || u.def.role === b.def.role ? 9 : 16);
    this.ev.push({ t: 'merge', uid: u.uid, x: u.x, z: u.z, x2: a.x, z2: a.z, star, jackpot: up2, id, a: h.fused, big: u.def.legend }); this.pending = this.pending.filter((p) => !(p.k === 'brand' && (p.uid === a.uid || p.uid === b.uid)));
    for (const s of [4, 6]) if (from < s && star >= s) this.offerBrand(u, s === 6 ? 2 : 1);
  }
  upset(n: number): void { const o = this.grudge; this.grudge = Math.min(100, this.grudge + n * this.mods.grudgeGain); if (o < 100 && this.grudge >= 100) this.ev.push({ t: 'grudge' }); }
  give(u: Unit, id: string, lv: number): void {
    const h = this.inherit({ brands: [{ id, lv }] }, u, u.star); let keep = h.keep; if (!keep.some((p) => p.id === id) && !h.fused.length) { const drop = [...keep].filter((p) => !BRAND[p.id].great).sort((p, q) => p.lv - q.lv)[0]; if (drop) keep = [...keep.filter((p) => p !== drop), { id, lv }]; }
    u.brands = keep; this.count.great += h.fused.length; this.ev.push({ t: 'brand', uid: u.uid, x: u.x, z: u.z, id: h.fused[0] ?? id, a: h.fused }); this.dirty = true;
  }
  offerBrand(u: Unit | null, lv: number): void {
    const r = this.rngs.offer, opts: string[] = [], have = u ? u.brands : [], link = this.pool.filter((id) => have.some((h) => (h.id === id && h.lv < 3) || fusionOf(h.id, id)));
    // 하나는 늘 지금 낙인과 이어지는 것으로 준다: 같은 낙인의 다음 단계이거나 융합 짝.
    if (link.length) opts.push(r.pick(link)); const n = Math.min(this.mods.brandN, this.pool.length); while (opts.length < n) { const id = r.pick(this.pool); if (!opts.includes(id)) opts.push(id); }
    this.pending.push({ k: 'brand', uid: u ? u.uid : null, opts: r.shuffle(opts), lv: Math.min(3, lv + Math.round(this.mods.brandLv)) });
  }
  private relicOpts(not: string[] = []): string[] {
    const w: Record<Rarity, number> = { common: 10, rare: 6, epic: 2.5 }, src = (this.conf.relics ?? Object.keys(RELIC)).filter((id) => !this.relics.includes(id) && !not.includes(id)), n = Math.max(1, Math.round(this.mods.relicN)), out: string[] = [];
    while (out.length < n && out.length < src.length) out.push(this.rngs.offer.weighted(src.filter((id) => !out.includes(id)), (id) => w[RELIC[id].rarity])); return out;
  }
  addRelic(id: string): void {
    const d = RELIC[id]; this.relics.push(id); this.dirty = true; const before = this.wallMax; this.recompute(); this.ev.push({ t: 'relic', id }); const r = this.rngs.offer;
    switch (d.now) {
      case 'gold': this.earn(40 + this.waveN * 9, 0, 1); break; case 'repair': this.wall = Math.min(this.wallMax, this.wall + Math.max(0, this.wallMax - before)); break; case 'cells': for (let i = 0; i < 3; i++) this.freeTile(); break; case 'grudge': this.upset(999); break; case 'legend': this.legendNext = true; break;
      case 'brands': for (const u of r.shuffle([...this.units]).slice(0, 3)) this.give(u, r.pick(this.pool), 1); break;
      case 'work': { const w = this.works.filter((x) => x); if (w.length) for (const x of w) raise(this, x!.site, true); else this.randomWork(); break; }
      case 'promote': { const u = this.units.filter((x) => x.star < MAXSTAR).sort((a, b) => b.star - a.star || b.dealt - a.dealt)[0]; if (u) { u.star++; this.count.topStar = Math.max(this.count.topStar, u.star); this.ev.push({ t: 'promote', uid: u.uid, x: u.x, z: u.z, star: u.star }); } break; }
    }
    this.wall = Math.min(this.wall, this.wallMax);
  }
  private randomWork(): void { const i = this.works.findIndex((w) => !w), have = this.works.map((w) => w?.id), l = (this.conf.works ?? WORKS.map((w) => w.id)).filter((id) => !have.includes(id)); if (i >= 0 && l.length) put(this, i, this.rngs.offer.pick(l), 1, 0); }
  freeTile(): boolean { for (const i of ORDER) if (!this.open[i]) { this.open[i] = true; this.ev.push({ t: 'unlock', x: unitX(i % COLS), z: Math.floor(i / COLS) }); return true; } return false; }
  /** 레벨과 특성, 장비를 합친 용병의 기술과 능력치. 한 판 동안 바뀌지 않으므로 한 번만 만든다. */
  kit(id: string): Kit {
    const o = this.kits.get(id); if (o) return o; const d = MERC[id], k = this.conf.deck.find((x) => x.id === id), lv = k?.lv ?? Math.max(1, Math.round(this.conf.deck.reduce((s, x) => s + x.lv, 0) / this.conf.deck.length)), t5 = k?.t5 || 1, t15 = k?.t15 || 1, l: Op[] = [...d.own, ...(this.conf.gear?.[d.role] ?? [])], sk: Op[] = [];
    const add = (x: Op[]): void => { for (const p of x) (p.k.startsWith('s.') ? l : sk).push(p); }; if (lv >= 5) add(TALENT[d.fork[0][t5 - 1]].ops); if (lv >= 10) add(d.awk.ops); if (lv >= 15) add(TALENT[d.fork[1][t15 - 1]].ops); if (lv >= 20) add(TALENT[d.mastery].ops);
    const kit = { ops: l, skill: patch(d.skill, sk), lv }; this.kits.set(id, kit); return kit;
  }
  addUnit(id: string, star: number, c: number, r: number, brands: BrandHave[]): Unit {
    const d = MERC[id], k = this.kit(id), u: Unit = { uid: this.uid++, id, def: d, star, col: c, row: r, x: unitX(c), z: r, brands: brands.map((p) => ({ ...p })), lv: k.lv, skill: k.skill, ops: k.ops, grow: 0, worth: 10, hits: 0, focusId: 0, focusN: 0, aim: 'first', cd: 0.35, skillT: 0, skillCd: d.cd, stun: 0, seize: 0, mute: 0, sick: 0, surge: 0, swing: -9, castAt: -9, born: this.time, s: zero(), atk: d.atk, period: d.period, range: d.range, dealt: 0, near: 0, solo: true, lent: 0 };
    this.units.push(u); this.dirty = true; this.count.topStar = Math.max(this.count.topStar, star); return u;
  }
  /** 자리와 별, 낙인을 그대로 두고 사람만 바꾼다. */
  replace(u: Unit, id: string): Unit { this.units.splice(this.units.indexOf(u), 1); const v = this.addUnit(id, u.star, u.col, u.row, u.brands); Object.assign(v, { worth: u.worth, grow: u.grow, dealt: u.dealt, aim: u.aim, lent: u.lent }); this.ev.push({ t: 'merge', uid: v.uid, x: v.x, z: v.z, x2: v.x, z2: v.z, star: v.star, id, a: [] }); return v; }
  private place(u: Unit, c: number, r: number): void { u.from = { x: u.x, z: u.z, at: this.time }; u.col = c; u.row = r; u.x = unitX(c); u.z = r; u.cd = Math.max(u.cd, 0.25); }
  earn(n: number, x: number, z: number): void { this.goldFrac += n; const g = Math.floor(this.goldFrac + 1e-6); if (g >= 1) { this.goldFrac -= g; this.gold += g; this.count.earned += g; this.ev.push({ t: 'gold', n: g, x, z }); } }
  charge(u: Unit, s: number): void { if (u.mute <= 0) u.skillT = Math.min(u.skillCd, u.skillT + s); }
  /** 용병에게 거는 방해. 흉벽에 선 용병에게는 듣지 않는다. */
  daze(u: Unit, k: 'stun' | 'seize' | 'mute' | 'sick', t: number): void { if (this.tile(u) === 'bulwark' && k !== 'sick') { this.ev.push({ t: 'resist', x: u.x, z: u.z, uid: u.uid }); return; } u[k] = Math.max(u[k], t); if (k === 'sick') this.dirty = true; this.ev.push({ t: 'daze', id: k, x: u.x, z: u.z, uid: u.uid, n: t }); }
  // ───────── 능력치
  recompute(): void {
    this.dirty = false; const m = baseMods(); applyMods(m, COMMANDER[this.conf.commander].passive); if (this.conf.mods) applyMods(m, this.conf.mods); for (const id of this.conf.rules) if (RULE[id]) applyMods(m, RULE[id].ops); for (const a of ABYSS.slice(0, this.conf.abyss)) applyMods(m, a.ops); for (const id of this.relics) applyMods(m, RELIC[id].ops); this.mods = m;
    const set = new Map<string, Set<string>>(); for (const u of this.units) for (const k of [u.def.role, u.def.origin]) { let s = set.get(k); if (!s) set.set(k, (s = new Set())); s.add(u.id); }
    this.bonds = [...set].map(([id, s]) => ({ kind: (id in ROLES ? 'role' : 'origin') as 'role' | 'origin', id, n: s.size, step: BONDS.filter((b) => s.size >= b).length })).sort((a, b) => b.step - a.step || b.n - a.n); this.count.maxBonds = Math.max(this.count.maxBonds, this.bonds.filter((b) => b.step).length); this.count.works = Math.max(this.count.works, this.works.reduce((n, w) => n + (w?.lv ?? 0), 0));
    if (this.bond('heretic') >= 3) m.draftBrand += RULE_V.brandUp;
    const g = this.bond('guard'), base = (u: Unit): number => u.def.atk * Math.pow(GROW, u.star - 1) * (1 + LV_STEP * (u.lv - 1)) * (1 + (this.conf.atk ?? 0)), n = this.enemies.length, sand = this.haz?.id === 'sand' && this.haz.warn <= 0, night = this.flags.has('night'), wallR = this.wall / this.wallMax, [crown, outlaw, wild, heretic, order] = [this.bv('crown'), this.bv('outlaw'), this.bv('wild'), this.bv('heretic'), this.bv('order')], wallBy = new Map<string, number>(), grid = new Map<number, Unit>(); for (const u of this.units) grid.set(cellOf(u.col, u.row), u);
    const around = (u: Unit): Unit[] => { const o: Unit[] = []; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = u.col + dc; if (c < 0 || c >= COLS) continue; const x = grid.get(cellOf(c, u.row + dr)); if (x) o.push(x); } return o; };
    for (const u of this.units) {
      const s = zero(), role = u.def.role, nb = around(u), own = base(u); u.near = nb.length; u.solo = !nb.length; let best = 0; for (const o of nb) best = Math.max(best, base(o));
      s.atk += m.atk + crown; s.spd += m.spd + wild; s.crit += m.crit + outlaw; s.critDmg += m.critDmg; s.range += m.range; s.skill += m.skill; s.cdr += m.cdr + heretic; s.area += m.area; s.boss += m.boss + order; s.low += m.low; s.pen = m.pen; s.exec = m.exec; if (u.row >= 2) s.atk += m.front; else s.atk += m.backline;
      if (role === 'guard') s.atk += this.bv('guard'); if (role === 'blade') { s.atk += this.bv('blade'); if (this.bond('blade') >= 3) s.exec = Math.max(s.exec, RULE_V.exec); } if (role === 'shot') { s.spd += this.bv('shot') + (this.volley > 0 ? 1 : 0); if (this.bond('shot') >= 3) s.pierce += RULE_V.pierce; } if (role === 'mage') s.skill += this.bv('mage');
      const so = s as unknown as Record<string, number>; for (const o of u.ops) { const k = o.k.slice(2); if (k === 'chill' || k === 'exec' || k === 'pen' || k === 'wide') so[k] = Math.max(so[k], 0) + (k === 'chill' ? Math.max(0, o.v - so[k]) + Math.min(o.v, so[k]) * 0.4 : o.v); else so[k] += o.v; }
      const t = this.tile(u); if (t === 'power') s.atk += TILE_V.power; if (t === 'wind') s.spd += TILE_V.wind; if (t === 'focus') s.cdr += TILE_V.focus; if (t === 'bulwark') s.atk += TILE_V.bulwark; if (t === 'lookout') { s.range += 1.5; s.atk += TILE_V.lookout; }
      const hz = hazAt(this, cellOf(u.col, u.row)); if (hz === 'fog') s.spd -= WEATHER_V.fogSpd; if (hz === 'wisp') s.atk += WEATHER_V.wispAtk; if (hz === 'rift') s.atk += WEATHER_V.riftAtk; const lit = litCol(this, u.col); if (lit) { s.atk += (WORK.beacon.v[lit.lv - 1] / 100) * m.workDmg; s.range += 1; }
      const c: BrandCtx = { row: u.row, neighbours: nb.length, bestNeighbourAtk: best, ownAtk: own, waveTime: this.waveTime, grow: u.grow, grudge: this.grudge, gold: this.gold, wall: wallR }; for (const p of u.brands) { const d = BRAND[p.id]; d.apply(s, brandVals(d, p.lv), c, p.lv); } for (const id of this.relics) RELIC[id].unit?.(s, u, n);
      if (u.solo) s.atk += s.lone; if (u.row === ROWS - 1) s.atk += s.front; if (u.surge > 0) s.spd += s.surge; if (u.sick > 0) s.spd -= 0.4; if (this.haste > 0) s.spd += this.hasteV; if (this.rally > 0) s.atk += this.rallyV; if (this.unsealed > 0) s.atk += 0.15 * u.brands.reduce((k, p) => k + p.lv, 0); if (s.wallhp) wallBy.set(u.id, Math.max(wallBy.get(u.id) ?? 0, s.wallhp)); u.s = s;
    }
    for (const u of this.units) {
      const s = u.s, own = base(u), far = u.def.range > 5; for (const o of around(u)) { s.atk += o.s.aura; s.spd += o.s.auraSpd; }
      u.atk = own * Math.max(0.1, 1 + s.atk) * s.mul; u.period = Math.max(0.14, u.def.period / Math.max(0.3, 1 + s.spd)); u.range = (u.def.range + s.range) * (this.dark > 0 && far ? 0.72 : 1) * (sand && far ? 1 - WEATHER_V.sandRange : 1) * (night && far && !litCol(this, u.col) ? 0.75 : 1);
      const cd = u.def.cd * Math.max(0.35, 1 - s.cdr); if (u.skillCd !== cd) { u.skillT = (u.skillT / u.skillCd) * cd; u.skillCd = cd; }
    }
    const max = (this.conf.wall ?? 100) * Math.max(0.3, 1 + m.wallMax + (g ? WALL_V.hp[g - 1] : 0) + [...wallBy.values()].reduce((a, x) => a + x, 0)); if (max > this.wallMax + 0.01) this.wall += max - this.wallMax; this.wallMax = max; this.wall = Math.min(this.wall, max); m.wallTaken = 1 - (g ? WALL_V.cut[g - 1] : 0);
  }
  power(u: Unit): number { return u.atk / u.period; }
  // ───────── 시간
  step(): void {
    if (this.over) return; this.tick++; this.time += DT; this.waveTime += DT; for (let i = 0; i < this.tacCd.length; i++) this.tacCd[i] = Math.max(0, this.tacCd[i] - DT);
    if (this.haste > 0 && (this.haste -= DT) <= 0) { this.hasteV = 0; this.dirty = true; } if (this.rally > 0 && (this.rally -= DT) <= 0) { this.rallyV = 0; this.dirty = true; } for (const k of ['dark', 'volley', 'unsealed'] as const) if (this[k] > 0 && (this[k] -= DT) <= 0) this.dirty = true; this.tax = Math.max(0, this.tax - DT); this.warcry = Math.max(0, this.warcry - DT);
    if (this.shieldT > 0 && (this.shieldT -= DT) <= 0) this.breakShield(); if (this.later.length) { const now = this.later.filter((l) => l.at <= this.time); if (now.length) { this.later = this.later.filter((l) => l.at > this.time); for (const l of now) l.fn(); } }
    this.waveFlow(); weatherStep(this, this.waveTime - DT); if (this.dirty || this.tick % 8 === 0) this.recompute(); moveFoes(this); soldiersStep(this); worksStep(this); this.zonesStep(); for (const u of this.units) this.act(u); this.fly();
    if (this.enemies.some((e) => e.dead)) { for (const e of this.enemies) if (e.dead) { this.byId.delete(e.id); this.src.delete(e.id); } this.enemies = this.enemies.filter((e) => !e.dead); }
    if (this.wall <= 0 && this.mods.lastStand > 0 && !this.rebirth) { this.rebirth = true; this.wall = this.wallMax * Math.min(1, this.mods.lastStand); for (const e of this.enemies) this.push(e, 5); this.ev.push({ t: 'laststand' }); }
    if (this.wall <= 0) { this.over = 'lose'; this.ev.push({ t: 'end', id: 'lose' }); } else if (this.wave >= this.waves - 1 && this.spawned && !this.enemies.length) { this.over = 'win'; this.ev.push({ t: 'end', id: 'win' }); }
  }
  after(s: number, fn: () => void): void { this.later.push({ at: this.time + s, fn }); }
  private waveFlow(): void {
    if (!this.spawned) { while (this.queue.length && this.queue[0].at <= this.waveTime) { const q = this.queue.shift()!; if (q.boss) this.spawnBoss(q.boss); else this.spawn(q.type, { elite: q.elite, gate: q.gate }); } if (!this.queue.length) { this.spawned = true; this.nextIn = (this.waveDef!.tag === 'mid' || this.waveDef!.tag === 'boss' ? 25 : 16) * (this.flags.has('march') ? 0.5 : 1); } return; }
    if (this.wave + 1 >= this.waves) return; if (!this.enemies.length && this.wave >= 0) this.nextIn = Math.min(this.nextIn, this.flags.has('march') ? 2 : 4); if ((this.nextIn -= DT) <= 0) this.startWave();
  }
  hpMul(w = this.waveN): number { const grow = w < 10 ? Math.pow(CURVE.grow, w) : Math.pow(CURVE.grow, 9) * Math.pow(CURVE.late, w - 9); return this.conf.stage.hp * this.foe.hp * grow; }
  private startWaveGifts(): void { this.free = Math.round(this.mods.freeDraft) + (this.bond('helper') >= 3 ? RULE_V.free : 0); }
  private startWave(): void {
    if (this.wave >= 0) this.waveEnd(); const d = this.preview()!; this.wave++; this.waveTime = 0; this.waveDef = d; const q: Battle['queue'] = []; for (const g of d.groups) for (let i = 0; i < g.n; i++) q.push({ type: g.type, at: g.at + i * g.gap + 0.2, elite: g.elite, gate: g.gate });
    if (d.boss) q.push({ type: '', at: 2, boss: d.boss, gate: 1 }); this.queue = q.sort((a, b) => a.at - b.at); this.spawned = false; for (const u of this.units) { if (this.wave > 0) u.grow++; if (u.lent) { u.lent = 0; u.star--; } } if (this.wave > 0) this.startWaveGifts();
    const sh = this.mods.waveShield + (this.bond('crown') >= 3 ? RULE_V.shield : 0); if (sh) this.barrier(this.wallMax * sh, 60, 0); this.dirty = true; this.ev.push({ t: 'wave', n: this.wave, id: d.tag });
  }
  private waveEnd(): void {
    const m = this.mods, w = this.waveN; let g = 24 + w * 3.4 + m.income + this.bv('helper') + Math.min(60, this.gold * m.interest); for (const u of this.units) g += u.s.income; this.gold = Math.max(0, this.gold); if (g >= 0) this.earn(g, 0, 1); else this.gold = Math.max(0, Math.round(this.gold + g)); if (m.waveHeal) this.heal(this.wallMax * m.waveHeal);
    if (!this.conf.carry && this.wave % (this.flags.has('norelic') ? 4 : 2) === 0) { const o = this.relicOpts(); if (o.length) this.pending.push({ k: 'relic', opts: o }); }
  }
  // ───────── 적
  spawn(type: string, o: { elite?: Affix[]; lane?: number; gate?: number; z?: number; hp?: number; minion?: boolean } = {}): Enemy {
    const d = ENEMY[type], el = !!o.elite, w = this.waveN, r = this.rngs.spawn, gate = o.gate ?? 3, lane = Math.max(0, Math.min(LANES - 1, o.lane ?? (gate === 3 ? r.int(LANES) : GATES[gate] - 2 + r.int(5)))), e = this.blank(d, lane), T = d.traits, arm = Math.pow(this.hpMul(w) / this.foe.hp, 0.8) * this.foe.armor; e.gate = gate; e.elite = el; e.affix = o.elite ?? []; e.minion = !!o.minion;
    e.max = d.hp * this.hpMul(w) * (el ? 5.5 + w * 0.35 : 1) * (o.hp ?? 1); e.hp = e.max; e.armor = d.armor * arm * 0.75; e.dmg = d.dmg * (1 + w * 0.07) * (el ? 2.2 : 1) * this.foe.dmg * (1 + this.conf.stage.region * 0.1); e.gold = o.minion ? 0 : d.gold * (el ? 5 : 1) * this.foe.gold; if (el) { e.size *= 1.45; e.r *= 1.4; e.speed *= 0.8; }
    if (e.affix.includes('swift')) e.speed *= 1.45; if (e.affix.includes('iron')) e.armor = (e.armor + 7 * arm) * 1.2; if (e.affix.includes('ward') || T.includes('shield')) e.shield = e.affix.includes('ward') ? 12 : 5; e.burrow = T.includes('burrow'); e.hidden = T.includes('assassin'); e.timer = 2 + r.next() * 3;
    if (o.z !== undefined) { e.z = o.z; e.burrow = e.hidden = false; } this.enemies.push(e); this.byId.set(e.id, e); return e;
  }
  private blank(d: EnemyDef, lane: number): Enemy {
    return { id: this.eid++, def: d, elite: false, affix: [], hp: 1, max: 1, armor: 0, x: laneX(lane), z: SPAWN + this.rngs.spawn.next() * 0.8, lane, r: d.r, size: d.size, speed: d.speed * (1 - this.mods.slow) * this.foe.spd, dmg: d.dmg, cd: 0.4, born: this.time, atWall: false, hitAt: -9, swing: -9, dead: false, gold: d.gold, stolen: 0, burn: 0, burnT: 0, chill: 0, chillT: 0, poison: 0, poisonT: 0, stun: 0, vuln: 0, vulnT: 0, mark: 0, markT: 0, crack: 0, react: 0, snare: 0, snareT: 0, shield: 0, phase: false, burrow: false, hidden: false, lit: false, used: false, haste: false, cover: false, minion: false, timer: 0, act: null, actT: 0, actN: 0, next: 6, guard: 0, splitAt: 0.8, charge: 0, cells: [], stunRes: 0, fury: false, gate: 1 };
  }
  spawnBoss(id: string): Enemy {
    const b = BOSS[id], d: EnemyDef = { id: b.id, name: b.name, model: b.model, hp: b.hp, speed: b.speed, dmg: b.dmg, period: 2, armor: b.armor, gold: 40, r: 0.62, size: b.size, traits: b.fly ? ['fly'] : [], note: b.note, from: 0, tint: b.tint }, e = this.blank(d, (LANES - 1) / 2), half = id.startsWith('b_') && this.waves <= 10 ? 0.85 : 1;
    e.boss = b; e.x = 0; e.z = SPAWN + 0.5; e.max = b.hp * 32 * half * this.hpMul() * this.foe.boss; e.hp = e.max; e.armor = b.armor * Math.pow(this.hpMul() / this.foe.hp, 0.8) * 0.5 * this.foe.armor; e.dmg = b.dmg * (1 + this.waveN * 0.06) * this.foe.dmg; e.next = 5; e.gold *= this.foe.gold; this.enemies.push(e); this.byId.set(e.id, e); this.ev.push({ t: 'boss', id, n: e.id }); return e;
  }
  hurtWall(n: number, e?: Enemy, self = false): void {
    if (!self) n *= this.mods.wallTaken; if (this.shield > 0 && !self) { const s = Math.min(this.shield, n); this.shield -= s; n -= s; if (this.shield <= 0) this.breakShield(); }
    if (n <= 0) return; this.wall = self ? Math.max(Math.min(this.wall, 1), this.wall - n) : Math.max(0, this.wall - n); if (!self) { this.lost += n; while (this.lost >= this.wallMax * 0.1) { this.lost -= this.wallMax * 0.1; this.upset(10); } } this.ev.push({ t: 'wall', n, x: e?.x ?? 0, z: WALL, big: n > this.wallMax * 0.06 });
  }
  heal(n: number): void { const o = this.wall; this.wall = Math.min(this.wallMax, this.wall + n * this.mods.healMul); if (this.wall - o > 0.5) this.ev.push({ t: 'heal', n: this.wall - o }); }
  barrier(n: number, t: number, burst: number): void { this.shield = Math.max(this.shield, n); this.shieldT = Math.max(this.shieldT, t); this.shieldBurst = Math.max(this.shieldBurst, burst); this.ev.push({ t: 'shield', n }); }
  private breakShield(): void { this.shield = 0; this.shieldT = 0; if (this.shieldBurst > 0) { const b = this.shieldBurst; this.shieldBurst = 0; for (const e of [...this.enemies]) if (e.z < WALL + 2.4) this.damage(null, e, b, {}); this.ev.push({ t: 'fx', id: 'shieldburst', x: 0, z: WALL + 0.8, r: 4.5 }); } }
  nearestUnit(x: number): Unit | null { let b: Unit | null = null, d = 1e9; for (const u of this.units) { const k = Math.abs(u.x - x) - u.row * 0.6; if (k < d) { d = k; b = u; } } return b; }
  enlist(u: Unit | null, lane: number, z: number, dur: number, mult: number): void { const hp = 26 * this.mods.raiseHp * (1 + 0.12 * (u ? u.star - 1 : this.waveN * 0.4)); this.soldiers.push({ id: this.sid++, lane, x: laneX(lane), z, hp, max: hp, until: this.time + dur, born: this.time, cd: 0.4, atk: u ? u.atk * mult : 0, u, swing: -9, dead: false }); this.count.raised++; this.ev.push({ t: 'raise', x: laneX(lane), z }); }
  zone(o: { x: number; z: number; r: number; dur: number; u: Unit | null; mult: number; el?: Element; chill: number; vuln: number; fx: string; band?: boolean; dps?: number }): void { this.zones.push({ id: this.sid++, x: o.x, z: o.z, r: o.r, band: !!o.band, until: this.time + o.dur, next: 0, born: this.time, dps: o.dps ?? 0, mult: o.mult, u: o.u, el: o.el, chill: o.chill, vuln: o.vuln, fx: o.fx }); }
  private zonesStep(): void {
    if (!this.zones.length) return; for (const z of this.zones) {
      if ((z.next -= DT) > 0) continue; z.next = 0.5; if (z.el === 'fire') this.heatAt(z.x, z.z, z.band ? 5 : z.r); const live = z.u && this.units.includes(z.u) ? z.u : null;
      for (const e of [...this.enemies]) { if (e.dead || e.burrow || (z.band ? Math.abs(e.z - z.z) > z.r + e.r : Math.hypot(e.x - z.x, e.z - z.z) > z.r + e.r)) continue; if (z.vuln) { e.vuln = Math.max(e.vuln, z.vuln); e.vulnT = 1.2; } if (live && z.mult) this.hit(live, e, z.mult * 0.5, { el: z.el, skill: true }); else if (z.dps) { this.damage(null, e, z.dps * 0.5, { el: z.el, dot: true }); if (z.el === 'fire') this.applyBurn(null, e, z.dps * 0.6); } if (z.chill && !e.dead) this.applyChill(live, e, z.chill, 0.8, 0); }
    }
    this.zones = this.zones.filter((z) => z.until > this.time);
  }
  /** 불이 닿은 자리에 기름 구덩이가 있으면 붙인다. */
  heatAt(x: number, z: number, r: number): void { for (const w of this.works) if (w && w.id === 'oil' && Math.hypot(w.x - x, w.z - z) < r + workR(this, w) * 0.7) ignite(this, w); }
  stun(e: Enemy, t: number, ice = false): void { if (e.affix.includes('anchor')) return; t *= this.mods.stunDur; if (e.boss) { if (e.stunRes > 0) return; t = Math.min(1.6, t * 0.35); e.stunRes = 5; } else if (e.elite || e.def.traits.includes('siege')) t *= 0.6; if (ice && e.def.traits.includes('coldproof')) t *= 0.35; e.stun = Math.max(e.stun, t); if (e.charge > 0) e.charge = 0; if (e.boss && e.act === 'charge') { e.act = null; this.ev.push({ t: 'say', id: 'interrupt', x: e.x, z: e.z }); } if (ice) this.applyChill(null, e, 0.3, t + 0.5, 0); }
  push(e: Enemy, d: number): void { if (e.def.traits.includes('siege') || e.affix.includes('anchor')) return; e.z = Math.min(SPAWN, e.z + d * (e.boss ? 0.25 : e.elite ? 0.55 : 1)); e.atWall = false; e.cd = 0.5; }
  // ───────── 피해
  targetable(e: Enemy): boolean { return !e.dead && !e.phase && !e.burrow && !e.hidden && e.z < SPAWN - 0.4; }
  damage(u: Unit | null, e: Enemy, n: number, o: Hurt): number {
    if (e.dead || n <= 0) return 0; const pen = Math.min(1, Math.max(o.pen ?? 0, u?.s.pen ?? 0));
    if (!o.dot) { if (e.shield > 0) { e.shield -= (o.skill || o.heavy ? 2 : 1) + Math.min(4, Math.floor(n / (e.max * 0.3))); e.hitAt = this.time; this.ev.push({ t: e.shield <= 0 ? 'unshield' : 'block', x: e.x, z: e.z }); return 0; } n = Math.max(n * 0.22, n - (e.crack > 0 ? 0 : e.armor * (1 - pen))); }
    n *= 1 + e.vuln + (e.crack > 0 ? 0.15 : 0) + (e.chill > 0 ? this.mods.chillVuln : 0) + ((e.boss || e.elite) && this.bond('order') >= 3 ? RULE_V.orderVuln : 0); if (!o.final) { if (e.guard > 0) n *= 0.18; if (e.cover) n *= 0.65; }
    const real = Math.min(n, e.hp); e.hp -= n; if (!o.dot) e.hitAt = this.time; if (u) { u.dealt += real; this.dealt[u.id] = (this.dealt[u.id] ?? 0) + real; this.count.maxHit = Math.max(this.count.maxHit, n); } this.ev.push({ t: 'hit', x: e.x, z: e.z, n, crit: o.crit, el: o.el, r: e.size, uid: e.id, big: o.skill });
    if (e.boss && e.hp > 0) while (e.boss.acts.includes('split') && e.hp / e.max < e.splitAt && e.splitAt > 0.05) { e.splitAt -= 0.2; for (let i = 0; i < 4; i++) this.spawn(e.boss.adds, { z: e.z + 0.3, lane: 5 + i * 2, hp: 0.8, minion: true }); this.ev.push({ t: 'fx', id: 'split', x: e.x, z: e.z, r: 1.6 }); }
    if (e.hp <= 0) this.kill(e, u, false, o.final); return real;
  }
  /** silent는 스스로 터진 경우, final은 처형된 경우다. 처형된 자는 다시 일어나지 못한다. */
  kill(e: Enemy, u: Unit | null, silent = false, final = false): void {
    if (e.dead) return; const T = e.def.traits, r = this.rngs.fight; if (T.includes('revive') && !e.used && !silent && !final && !hallowed(this, e.x, e.z)) { e.used = true; e.hp = e.max * 0.45; e.burnT = e.poisonT = 0; e.stun = 1; this.ev.push({ t: 'revive', x: e.x, z: e.z }); return; }
    e.dead = true; this.count.kills++; if (e.boss) this.count.bossKills++; if (e.elite) this.count.elites++; let g = e.gold * this.mods.goldMul * (this.tax > 0 ? 2 : 1) * (1 + e.mark) + e.stolen; if (u?.s.steal && r.chance(Math.min(1, u.s.steal))) g += 1; if (g > 0) this.earn(g, e.x, e.z);
    this.ev.push({ t: 'die', x: e.x, z: e.z, id: e.def.model, r: e.size, big: e.elite || !!e.boss, uid: e.id }); if (!silent) lastBreath(this, e); if (u && u.s.surge) { u.surge = 3; this.dirty = true; }
    if (e.elite && !silent) { this.offerBrand(null, this.waveN >= 6 ? 2 : 1); if (this.mods.eliteHeal) this.heal(this.wallMax * this.mods.eliteHeal); if (this.bond('wild') >= 3) { this.haste = Math.max(this.haste, 6); this.hasteV = Math.max(this.hasteV, RULE_V.killHaste); this.dirty = true; } }
    if (u && u.s.blast && e.burnT > 0) { this.area(u, e.x, e.z, 1.35, 0, { flat: u.atk * u.s.blast, el: 'fire' }); this.ev.push({ t: 'fx', id: 'fire', x: e.x, z: e.z, r: 1.35 }); } if (this.mods.bomb && !silent && r.chance(this.mods.bomb)) { this.area(null, e.x, e.z, 1.3, 0, { flat: Math.min(e.max, 60 * this.hpMul()) * 0.5 }); this.ev.push({ t: 'fx', id: 'boom', x: e.x, z: e.z, r: 1.3 }); }
    if (!silent && !e.boss && !e.minion && this.bond('dead') >= 3 && r.chance(RULE_V.rise)) this.enlist(null, e.lane, Math.max(WALL + 1.2, e.z), 9, 0);
  }
  /** 용병의 한 방. 치명타와 조건부 보너스를 모두 여기서 계산한다. */
  hit(u: Unit, e: Enemy, mult: number, o: { el?: Element; skill?: boolean; proc?: boolean } = {}): number {
    if (e.dead) return 0; const s = u.s, r = this.rngs.fight; let n = u.atk * mult; if (o.skill) n *= 1 + s.skill; if (e.boss || e.elite) n *= 1 + s.boss; const f = e.hp / e.max; if (f < 0.4) n *= 1 + s.low; if (f > 0.98) n *= 1 + s.full;
    if (s.focus && !o.skill && o.proc) { if (u.focusId === e.id) u.focusN = Math.min(10, u.focusN + 1); else { u.focusId = e.id; u.focusN = 0; } n *= 1 + s.focus * u.focusN; }
    const crit = r.chance(s.crit); if (crit) { n *= 1 + s.critDmg; const cg = this.mods.critGold + (this.bond('outlaw') >= 3 ? RULE_V.critGold : 0); if (cg && !o.skill && r.chance(cg)) this.earn(1, e.x, e.z); } n *= 0.94 + r.next() * 0.12; const over = Math.max(0, s.crit - 1); if (over) n *= 1 + over;
    const el = o.el ?? (o.proc && s.burn ? 'fire' : undefined), d = this.damage(u, e, n, { crit, el, skill: o.skill }); if (e.dead) return d; if (s.exec && !e.boss && !e.elite && e.hp / e.max < s.exec) { this.ev.push({ t: 'exec', x: e.x, z: e.z }); this.damage(u, e, e.hp + 1, { dot: true, final: true }); return d; }
    if (o.el === 'fire') this.applyBurn(u, e, n * 0.45); if (o.el === 'ice') this.applyChill(u, e, 0.3, 2.2, n); if (o.el === 'poison') this.applyPoison(u, e, n * 0.09); if (o.el === 'volt') this.applyShock(u, e, n);
    if (o.proc || o.skill) { if (s.burn) this.applyBurn(u, e, n * s.burn); if (s.chill) this.applyChill(u, e, s.chill, 2, n); if (s.poison) this.applyPoison(u, e, n * s.poison); } if (o.proc) { if (s.stun && r.chance(s.stun)) this.stun(e, 0.6); if (s.shock && r.chance(s.shock)) this.arc(u, e, n * 0.45, 2); } return d;
  }
  arc(u: Unit, from: Enemy, n: number, jumps: number): void {
    const seen = new Set([from.id]); let p = from; this.applyShock(u, from, n);
    for (let i = 0; i < jumps; i++) { let b: Enemy | null = null, d = 2.6; for (const e of this.enemies) if (!seen.has(e.id) && this.targetable(e)) { const k = Math.hypot(e.x - p.x, e.z - p.z); if (k < d) { d = k; b = e; } } if (!b) break; seen.add(b.id); this.ev.push({ t: 'bolt', x: p.x, z: p.z, x2: b.x, z2: b.z }); this.damage(u, b, n * this.mods.shockMul, { el: 'volt' }); this.applyShock(u, b, n); p = b; }
  }
  applyBurn(u: Unit | null, e: Enemy, total: number): void { if (e.dead || e.def.traits.includes('fireproof')) return; if (e.chill > 0 && e.react <= 0) { this.reaction(u, e, 'steam', total * 2.4); e.chill = 0; e.chillT = 0; return; } const dps = (total * this.mods.burnMul) / 3; e.burn = Math.max(e.burn, dps); e.burnT = 3; if (u) this.src.set(e.id, u); if (e.poisonT > 0 && e.react <= 0) this.reaction(u, e, 'toxic', (e.poison * e.poisonT + e.burn * 3) * 1.1); }
  applyChill(u: Unit | null, e: Enemy, v: number, t: number, n: number): void { if (e.dead || e.def.traits.includes('coldproof')) return; if (e.burnT > 0 && n > 0 && e.react <= 0) { this.reaction(u, e, 'steam', n * 1.1); e.burnT = 0; return; } e.chill = Math.max(e.chill, Math.min(0.7, v)); e.chillT = Math.max(e.chillT, t); }
  private applyPoison(u: Unit | null, e: Enemy, dps: number): void { if (e.dead) return; e.poison = Math.min(e.poison + dps * this.mods.poisonMul, Math.max(e.poison, dps * this.mods.poisonMul * 12)); e.poisonT = 5; if (u) this.src.set(e.id, u); if (e.burnT > 0 && e.react <= 0) this.reaction(u, e, 'toxic', (e.poison * e.poisonT + e.burn * e.burnT) * 1.1); }
  private applyShock(u: Unit | null, e: Enemy, n: number): void { if (e.dead) return; if (e.chill > 0 && e.crack <= 0 && e.react <= 0) { e.crack = 4; this.reaction(u, e, 'shatter', n * 0.6); } }
  private src = new Map<number, Unit>();
  private reaction(u: Unit | null, e: Enemy, id: string, n: number): void {
    e.react = 1; this.count.reactions++; const r = id === 'toxic' ? 1.5 : 1.25; if (id === 'toxic') { e.poison = 0; e.poisonT = 0; } this.ev.push({ t: 'react', id, x: e.x, z: e.z, r }); this.area(u, e.x, e.z, r, 0, { flat: n * this.mods.reactMul, el: id === 'steam' ? 'fire' : id === 'toxic' ? 'poison' : 'volt', quiet: true });
  }
  dots(e: Enemy): void {
    if (e.burnT <= 0 && e.poisonT <= 0) return; e.burnT -= DT; e.poisonT -= DT; if (this.tick % 15 !== e.id % 15) return; const u = this.src.get(e.id) ?? null, live = u && this.units.includes(u) ? u : null;
    if (e.burnT > -0.5 && e.burn) this.damage(live, e, e.burn * 0.5, { dot: true, el: 'fire' }); if (e.burnT <= 0) e.burn = 0; if (!e.dead && e.poisonT > -0.5 && e.poison) this.damage(live, e, e.poison * 0.5, { dot: true, el: 'poison' }); if (e.poisonT <= 0) e.poison = 0;
  }
  /** 둥근 범위 피해. flat이 있으면 용병 공격력 대신 그 값을 쓴다. */
  area(u: Unit | null, x: number, z: number, r: number, mult: number, o: { flat?: number; el?: string; stun?: number; skill?: boolean; quiet?: boolean; burn?: boolean } = {}): number {
    let n = 0; if (u) r *= 1 + u.s.area; for (const e of [...this.enemies]) { if (e.dead || e.burrow || Math.hypot(e.x - x, e.z - z) > r + e.r) continue; n++; if (o.flat !== undefined) { this.damage(u, e, o.flat, { el: o.el, skill: !o.quiet }); if (o.burn) this.applyBurn(u, e, o.flat * 0.4); } else if (u) this.hit(u, e, mult, { el: o.el as Element, skill: o.skill }); if (o.stun && !e.dead) this.stun(e, o.stun, o.el === 'ice'); } return n;
  }
  // ───────── 용병
  inRange(u: Unit, e: Enemy): boolean { if (!this.targetable(e)) return false; if (melee(u.def.kind) && (e.def.traits.includes('fly') || e.boss?.fly) && e.z > WALL + (e.def.traits.includes('spit') ? 2.9 : 1.6)) return false; return Math.hypot(e.x - u.x, e.z - u.z) <= u.range + e.r; }
  find(u: Unit): Enemy | null {
    let b: Enemy | null = null, k = Infinity; if (u.s.focus) { const f = this.byId.get(u.focusId); if (f && !f.dead && this.inRange(u, f)) return f; }
    for (const e of this.enemies) { if (!this.inRange(u, e)) continue; const v = u.aim === 'first' ? e.z : u.aim === 'strong' ? -e.hp : u.aim === 'weak' ? e.hp : u.aim === 'support' ? e.z - (e.def.traits.some((t) => SUPPORT.includes(t)) ? 100 : 0) : Math.hypot(e.x - u.x, e.z - u.z); if (v < k) { k = v; b = e; } } return b;
  }
  private act(u: Unit): void {
    if (u.surge > 0) u.surge -= DT; if (u.sick > 0 && (u.sick -= DT) <= 0) this.dirty = true; if (u.mute > 0) u.mute -= DT; if (u.seize > 0) { u.seize = Math.max(0, u.seize - DT); return; } if (u.stun > 0) { u.stun -= DT; return; }
    if (this.wave >= 0 && this.enemies.length && u.mute <= 0) u.skillT = Math.min(u.skillCd, u.skillT + DT * (hazAt(this, cellOf(u.col, u.row)) === 'wisp' ? WEATHER_V.wispSkill : 1)); u.cd -= DT; if (u.cd > 0) return;
    if (u.skillT >= u.skillCd && u.mute <= 0 && castSkill(this, u)) { u.skillT = 0; u.castAt = this.time; u.cd = Math.min(0.6, u.period); this.ev.push({ t: 'cast', uid: u.uid, x: u.x, z: u.z, id: u.id }); return; }
    const e = this.find(u); if (!e) { u.cd = 0.08; return; } u.cd += u.period; if (u.cd < 0) u.cd = 0; u.swing = this.time; this.attack(u, e, 1); u.hits++;
    if (u.s.heal && u.hits % 20 === 0) this.heal(u.s.heal * (this.wallMax / 100)); if (u.def.role === 'guard' && u.hits % 4 === 0) this.push(e, 0.35);
    const twin = u.s.twin; for (let k = 0; k < Math.floor(twin) + (this.rngs.fight.chance(twin % 1) ? 1 : 0); k++) this.after(0.1 + k * 0.07, () => { if (!this.units.includes(u)) return; const f = e.dead ? this.find(u) : e; if (f) this.attack(u, f, 1); });
    if (u.s.extra) { const o = this.enemies.filter((x) => x !== e && this.inRange(u, x)).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z)).slice(0, Math.round(u.s.extra)); for (const x of o) this.attack(u, x, 0.4); }
  }
  attack(u: Unit, e: Enemy, mult: number): void {
    const d = u.def, splash = Math.max(d.splash, u.s.wide), hi = (o: Enemy): boolean => (o.def.traits.includes('fly') || !!o.boss?.fly) && o.z > WALL + 1.6;
    if (d.kind === 'slash') { this.ev.push({ t: 'slash', x: u.x, z: u.z, x2: e.x, z2: e.z, uid: u.uid, r: d.arc }); this.hit(u, e, mult, { proc: true, el: d.el }); const r = Math.max(d.arc, u.s.wide) * (1 + u.s.area); for (const o of [...this.enemies]) if (o !== e && this.targetable(o) && Math.hypot(o.x - e.x, o.z - e.z) < r + o.r * 0.5 && !hi(o)) this.hit(u, o, mult * 0.65, { el: d.el }); return; }
    if (d.kind === 'thrust') { this.ev.push({ t: 'thrust', x: u.x, z: u.z, x2: e.x, z2: e.z, uid: u.uid }); this.hit(u, e, mult, { proc: true, el: d.el }); const dx = e.x - u.x, dz = e.z - u.z, L = Math.hypot(dx, dz) || 1, half = (d.arc + u.s.wide * 0.4) * (1 + u.s.area); for (const o of [...this.enemies]) { if (o === e || !this.targetable(o) || hi(o)) continue; const p = ((o.x - u.x) * dx + (o.z - u.z) * dz) / L, q = Math.abs((o.x - u.x) * dz - (o.z - u.z) * dx) / L; if (p > 0 && p < u.range + o.r && q < half + o.r) this.hit(u, o, mult * 0.75, { el: d.el }); } return; }
    if (d.kind === 'chain') { this.ev.push({ t: 'bolt', x: u.x, z: u.z, x2: e.x, z2: e.z }); this.hit(u, e, mult, { el: 'volt', proc: true }); this.arc(u, e, u.atk * mult * 0.55, 2); return; } this.shoot(u, e, mult, d.kind, { el: d.el, splash, pierce: d.pierce + u.s.pierce, proc: true });
  }
  shoot(u: Unit, e: Enemy, mult: number, kind: AtkKind, o: { el?: Element; splash?: number; pierce?: number; proc?: boolean; skill?: Skill } = {}): void {
    const dist = Math.hypot(e.x - u.x, e.z - u.z), v = { arrow: 21, dart: 19, orb: 12, bomb: 9.5, bullet: 40, slash: 30, thrust: 30, chain: 30 }[kind]; this.shots.push({ id: this.sid++, kind, x: u.x, z: u.z, tx: e.x, tz: e.z, target: e.id, t: 0, dur: Math.max(0.06, dist / v), u, mult, el: o.el, splash: (o.splash ?? 0) * (1 + u.s.area), pierce: o.pierce ?? 0, proc: !!o.proc, skill: o.skill ?? null }); this.ev.push({ t: 'shoot', id: kind, x: u.x, z: u.z, el: o.el, uid: u.uid });
  }
  private fly(): void {
    if (!this.shots.length) return; const land: Shot[] = []; for (const s of this.shots) { s.t += DT; const e = this.byId.get(s.target); if (e && !e.dead) { s.tx = e.x; s.tz = e.z; } if (s.t >= s.dur) land.push(s); } if (!land.length) return; this.shots = this.shots.filter((s) => s.t < s.dur);
    for (const s of land) {
      const t = this.byId.get(s.target); let e = t && !t.dead ? t : undefined, k = 1; const one = (x: Enemy, m: number, proc: boolean): void => { if (s.skill) { const q = s.skill; this.hit(s.u, x, m * (x.boss || x.elite ? q.boss : 1) * (q.low && x.hp < x.max * 0.5 ? 1 + q.low : 1), { el: s.el, skill: true }); if (!x.dead) { if (q.exec && !x.boss && !x.elite && x.hp < x.max * q.exec) this.damage(s.u, x, x.hp + 1, { dot: true, final: true }); else { if (q.stun) this.stun(x, q.stun); if (q.push) this.push(x, q.push); if (q.chill) this.applyChill(s.u, x, q.chill, 3, 0); if (q.vuln) { x.vuln = Math.max(x.vuln, q.vuln); x.vulnT = 6; } } } } else this.hit(s.u, x, m, { el: s.el, proc }); };
      // 방패벽은 뒤에 숨은 적에게 가는 화살을 대신 맞는다.
      if (e && s.splash <= 0 && s.kind !== 'orb' && !e.def.traits.includes('wallform')) { const w = this.enemies.find((x) => x.def.traits.includes('wallform') && this.targetable(x) && x.stun <= 0 && Math.abs(x.x - e!.x) < 0.8 && x.z < e!.z && e!.z - x.z < 3.4); if (w) { e = w; k = 0.5; this.ev.push({ t: 'block', x: w.x, z: w.z }); } }
      if (s.splash > 0) { if (e) one(e, s.mult, s.proc); for (const o of [...this.enemies]) if (o !== e && !o.dead && !o.burrow && Math.hypot(o.x - s.tx, o.z - s.tz) < s.splash + o.r) one(o, s.mult * 0.7, false); if (s.el === 'fire') this.heatAt(s.tx, s.tz, s.splash); this.ev.push({ t: 'land', id: s.kind, x: s.tx, z: s.tz, r: s.splash, el: s.el }); continue; }
      if (!e) e = this.enemies.find((x) => this.targetable(x) && Math.hypot(x.x - s.tx, x.z - s.tz) < 1.1); if (!e) continue; one(e, s.mult * k, s.proc); this.ev.push({ t: 'land', id: s.kind, x: s.tx, z: s.tz, r: 0, el: s.el });
      if (s.pierce) { const dx = s.tx - s.x, dz = s.tz - s.z, L = Math.hypot(dx, dz) || 1, o = this.enemies.filter((x) => x !== e && this.targetable(x)).map((x) => ({ x, p: ((x.x - s.x) * dx + (x.z - s.z) * dz) / L, q: Math.abs((x.x - s.x) * dz - (x.z - s.z) * dx) / L })).filter((j) => j.p > L && j.q < 0.4 + j.x.r).sort((a, b) => a.p - b.p).slice(0, s.pierce); for (const j of o) one(j.x, s.mult * 0.8, false); }
    }
  }
}
export const melee = (k: AtkKind): boolean => k === 'slash' || k === 'thrust';
export const regionName = (b: Battle): number => (b.conf.endless ? Math.floor(Math.max(0, b.wave) / 10) % REGIONS.length : b.conf.stage.region);
export type { Role, Stats };
