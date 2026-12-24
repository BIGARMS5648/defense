import { Rng, sub } from '../core/rng';
import { BOND_V, MERC, RECIPES, WALL_V, legendChance, ROLES, type AtkKind, type Element, type MercDef, type Origin, type Role } from '../data/mercs';
import { FUSED, PALJA, PALJAS, fusionOf, paljaVals, zero, type PaljaCtx, type Stats } from '../data/palja';
import { RELIC, baseMods, type Rarity, type RunMods } from '../data/relics';
import { BOSS, ENEMY, type Affix, type BossAct, type BossDef, type EnemyDef } from '../data/enemies';
import { KING } from '../data/kings';
import { REGIONS, TILE_V, buildWave, type StageDef, type TileKind, type WaveDef } from '../data/stages';
import { castSkill } from './skills';
import { hazAt, weatherStep, type Hazard } from './weather';
import { WEATHER_V } from '../data/weather';
import { bossThink } from './boss';

export const COLS = 7, ROWS = 3, WALL = 3.2, SPAWN = 15.6, DT = 1 / 30, MAXSTAR = 7, GROW = 2.25;
export const LANE = 0.5, LANES = 13;
export interface DeckMerc { id: string; lv: number; perk: 0 | 1 | 2 }
export interface BattleConf {
  seed: number; stage: StageDef; deck: DeckMerc[]; kings: string[]; hard: number; endless?: boolean;
  /** 마을에서 산 것들이 바꾸는 값 */
  town?: (m: RunMods) => void; wall?: number; gold?: number; tiles?: number; grudge?: number; rerolls?: number; atk?: number;
  paljas?: string[]; relics?: string[];
}
export interface PaljaHave { id: string; lv: number }
export interface Unit {
  uid: number; id: string; def: MercDef; star: number; col: number; row: number; x: number; z: number; palja: PaljaHave[];
  lv: number; perk: 0 | 1 | 2; awk: boolean; grow: number; worth: number; hits: number; focusId: number; focusN: number; aim: Aim;
  cd: number; skillT: number; skillCd: number; stun: number; seize: number; swing: number; castAt: number; born: number; from?: { x: number; z: number; at: number };
  s: Stats; atk: number; period: number; range: number; dealt: number;
}
export type Aim = 'first' | 'strong' | 'weak' | 'near';
export interface Enemy {
  id: number; def: EnemyDef; boss?: BossDef; elite: boolean; affix: Affix[]; hp: number; max: number; armor: number; x: number; z: number; lane: number; r: number; size: number;
  speed: number; dmg: number; cd: number; born: number; atWall: boolean; hitAt: number; swing: number; dead: boolean; gold: number; stolen: number;
  burn: number; burnT: number; chill: number; chillT: number; poison: number; poisonT: number; stun: number; vuln: number; vulnT: number; tag: number; tagV: number; crack: number; react: number;
  shield: number; phase: boolean; burrow: boolean; used: boolean; knock: number; haste: boolean;
  act: BossAct | null; actT: number; actN: number; next: number; guard: number; splitAt: number; charge: number; cells: number[]; stunRes: number;
}
export interface Shot { id: number; kind: AtkKind; x: number; z: number; tx: number; tz: number; target: number; t: number; dur: number; u: Unit; mult: number; el?: Element; splash: number; pierce: number; proc: boolean; skill: boolean }
export interface Ev { t: string; x?: number; z?: number; x2?: number; z2?: number; r?: number; n?: number; id?: string; uid?: number; crit?: boolean; el?: string; star?: number; jackpot?: boolean; a?: string[]; cells?: number[]; big?: boolean }
export type Pending = { k: 'charm'; uid: number | null; opts: string[]; lv: number } | { k: 'relic'; opts: string[] } | { k: 'pick'; a: number; b: number; opts: string[]; star: number };
export type Cmd =
  | { k: 'summon' } | { k: 'merge'; a: number; b: number } | { k: 'move'; a: number; c: number; r: number } | { k: 'fire'; a: number } | { k: 'unlock'; c: number; r: number }
  | { k: 'choose'; i: number; o: number; uid?: number } | { k: 'reroll'; i: number } | { k: 'king'; i: number; x?: number; z?: number; uid?: number } | { k: 'call' }
  | { k: 'wish'; id: string | null } | { k: 'hold'; v: boolean } | { k: 'aim'; a: number; m: Aim } | { k: 'peel'; a: number };
export interface Odd { id: string; p: number; tag: 'twin' | 'legend' | 'wish' | 'kin' | '' }
export const SLOT = (star: number): number => (star >= 6 ? 4 : star >= 4 ? 3 : 2);
export const unitX = (c: number): number => c - 3;
const BONDS = [2, 3, 4];
export const TILE_COST = [25, 35, 50, 70, 95, 125];

/** 괴물 체력이 웨이브마다 불어나는 비율. tools/dev/curve.ts로 재서 정한다. */
export const CURVE = { grow: 1.55, late: 1.32 };
export class Battle {
  readonly rngs: Record<'summon' | 'merge' | 'fight' | 'offer' | 'spawn' | 'weather', Rng>;
  tick = 0; time = 0; gold = 60; goldFrac = 0; wall = 100; wallMax = 100; shield = 0; shieldT = 0; shieldBurst = 0;
  units: Unit[] = []; enemies: Enemy[] = []; shots: Shot[] = []; ev: Ev[] = []; pending: Pending[] = [];
  open: boolean[] = []; tileKind: (TileKind | null)[] = []; relics: string[] = []; mods: RunMods = baseMods();
  bonds: { kind: 'role' | 'origin'; id: string; n: number; step: number }[] = [];
  wave = -1; waveTime = 99; nextIn = 14; queue: { type: string; at: number; elite?: Affix[]; boss?: string; lane?: number }[] = []; waveDef: WaveDef | null = null; spawned = true;
  grudge = 0; hold = false; wish: string | null = null; over: 'win' | 'lose' | null = null; rerolls = 1; charms = 0;
  kingCd: number[] = []; haste = 0; hasteV = 0; rally = 0; rallyV = 0; tax = 0; dark = 0; hasteAtk = 0;
  later: { at: number; fn: () => void }[] = [];
  log: [number, Cmd][] = [];
  count = { summons: 0, merges: 0, jackpots: 0, fused: 0, fired: 0, kills: 0, topStar: 1, legends: 0, calls: 0, reactions: 0, maxBonds: 0, wished: 0, paid: 0, bossKills: 0, earned: 0, picks: 0, peeled: 0, maxHit: 0 };
  dealt: Record<string, number> = {};
  haz: Hazard | null = null;
  private uid = 1; private eid = 1; private sid = 1; private dirty = true; private lost = 0;
  /** 이번 판에 도는 팔자. 서로 융합되는 짝 다섯 쌍과 둘을 더 뽑아, 시작할 때부터 노릴 것을 정할 수 있다. */
  readonly pool: string[];

  constructor(readonly conf: BattleConf) {
    const s = conf.seed; this.rngs = { summon: sub(s, 'summon'), merge: sub(s, 'merge'), fight: sub(s, 'fight'), offer: sub(s, 'offer'), spawn: sub(s, 'spawn'), weather: sub(s, 'weather') };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { this.open.push(c > 0 && c < 6); this.tileKind.push(null); }
    for (const t of conf.stage.tiles) this.tileKind[t.r * COLS + t.c] = t.k;
    for (let i = 0; i < (conf.tiles ?? 0); i++) this.freeTile();
    this.gold = 60 + (conf.gold ?? 0) - (conf.hard >= 8 ? 20 : 0); this.grudge = conf.grudge ?? 0; this.rerolls = 1 + (conf.rerolls ?? 0);
    this.pool = Battle.drawPool(s, conf.paljas ?? PALJAS.map((p) => p.id));
    this.kingCd = conf.kings.map(() => 6); this.recompute(); this.wall = this.wallMax;
  }
  static drawPool(seed: number, all: string[]): string[] {
    if (all.length <= 12) return [...all]; const r = sub(seed, 'pool'), out = r.shuffle(FUSED.filter((f) => all.includes(f.a) && all.includes(f.b)).map((f) => [f.a, f.b])).slice(0, 5).flat();
    const rest = r.shuffle(all.filter((id) => !out.includes(id))); while (out.length < 12) out.push(rest.pop()!); return out;
  }
  // ───────── 조회
  get waves(): number { return this.conf.endless ? Infinity : this.conf.stage.waves; }
  get cost(): number { const n = this.count.summons; if (this.mods.freeEvery && (n + 1) % this.mods.freeEvery === 0) return 0; return Math.max(3, Math.round((10 + n * 0.42) * this.mods.costMul * (this.conf.hard >= 3 ? 1.12 : 1))); }
  unit(uid: number): Unit | undefined { return this.units.find((u) => u.uid === uid); }
  at(c: number, r: number): Unit | undefined { return this.units.find((u) => u.col === c && u.row === r); }
  isOpen(c: number, r: number): boolean { return c >= 0 && c < COLS && r >= 0 && r < ROWS && this.open[r * COLS + c]; }
  freeCell(): [number, number] | null { for (const r of [2, 1, 0]) for (const c of [3, 2, 4, 1, 5, 0, 6]) if (this.isOpen(c, r) && !this.at(c, r)) return [c, r]; return null; }
  get unlockCost(): number { return TILE_COST[Math.min(TILE_COST.length - 1, this.open.filter(Boolean).length - 15)] ?? 0; }
  touch(): void { this.dirty = true; }
  bond(id: string): number { return this.bonds.find((b) => b.id === id)?.step ?? 0; }
  /** 지금 인연 단계의 값. 없으면 0 */
  bv(id: keyof typeof BOND_V): number { const s = this.bond(id); return s ? BOND_V[id][s - 1] : 0; }
  jackpotChance(b?: Unit): number { return Math.min(0.75, this.mods.jackpot + this.bv('bone') + (b && this.tile(b) === 'fortune' ? TILE_V.fortune : 0)); }
  tile(u: Unit): TileKind | null { return this.tileKind[u.row * COLS + u.col]; }
  canMerge(a: Unit | undefined, b: Unit | undefined): boolean { return !!a && !!b && a !== b && a.star === b.star && a.star < MAXSTAR && !this.pending.some((p) => p.k === 'pick' && (p.a === a.uid || p.b === a.uid || p.a === b.uid || p.b === b.uid)); }
  /** 소환 후보. 셋을 세웠는데 모두 근접이면 다음은 원거리에서 뽑는다. 날아다니는 괴물을 아예 못 때리는 불운을 막는다. */
  private drawFrom(): DeckMerc[] { const far = this.conf.deck.filter((d) => MERC[d.id].kind !== 'slash'); return far.length && this.units.length >= 3 && this.units.every((u) => u.def.kind === 'slash') ? far : this.conf.deck; }
  /** 합치기 전에 보여 주는 결과 확률. 실제 추첨도 이 표를 그대로 쓴다. */
  odds(a: Unit, b: Unit): Odd[] {
    const w: { id: string; w: number; tag: Odd['tag'] }[] = [], ids = this.conf.deck.map((d) => d.id);
    for (const p of [a, b]) if (p.def.legend && !ids.includes(p.id)) ids.push(p.id);
    for (const id of ids) {
      const d = MERC[id]; let v = 1; let tag: Odd['tag'] = '';
      for (const p of [a, b]) { if (p.def.role === d.role) v += 2; if (p.def.origin === d.origin) v += 2; if (v > 4) tag = 'kin'; }
      if (a.id === id && b.id === id) { v += 8 + this.mods.twinSame; tag = 'twin'; } else if (d.legend) v += 8;
      if (this.wish === id) { v = v * 2 + 4; tag = 'wish'; }
      if (d.legend) tag = 'legend';
      w.push({ id, w: v, tag });
    }
    const sum = w.reduce((s, x) => s + x.w, 0); let left = 1; const out: Odd[] = [];
    for (const r of RECIPES) {
      const o = [a.def.origin, b.def.origin]; if (!((o[0] === r.a && o[1] === r.b) || (o[0] === r.b && o[1] === r.a))) continue;
      const p = legendChance(a.star); if (p && !out.some((q) => q.id === r.id)) { out.push({ id: r.id, p, tag: 'legend' }); left -= p; }
    }
    for (const x of w) { const f = out.find((q) => q.id === x.id); if (f) f.p += (x.w / sum) * left; else out.push({ id: x.id, p: (x.w / sum) * left, tag: x.tag }); }
    return out.sort((p, q) => q.p - p.p);
  }
  /** 두 사람의 팔자를 합친 결과. 넘친 팔자는 버려진다. */
  inherit(a: Unit, b: Unit, star: number): { keep: PaljaHave[]; lost: PaljaHave[]; fused: string[]; up: string[] } {
    const m = new Map<string, number>(), up: string[] = [], fused: string[] = [];
    for (const p of [...b.palja, ...a.palja]) { const o = m.get(p.id); if (o) { m.set(p.id, Math.min(3, o + p.lv)); up.push(p.id); } else m.set(p.id, p.lv); }
    for (let again = true; again;) {
      again = false; const ids = [...m.keys()];
      for (let i = 0; i < ids.length && !again; i++) for (let j = i + 1; j < ids.length; j++) {
        const f = fusionOf(ids[i], ids[j]), x = m.get(ids[i])!, y = m.get(ids[j])!; if (!f || x < 2 || y < 2) continue;
        m.delete(ids[i]); m.delete(ids[j]); m.set(f, Math.min(3, (m.get(f) ?? 0) + Math.floor((x + y) / 2) - 1)); fused.push(f); again = true; break;
      }
    }
    const own = new Set(b.palja.map((p) => p.id));
    const all = [...m].map(([id, lv]) => ({ id, lv })), rank = (p: PaljaHave): number => (PALJA[p.id].fused ? 100 : 0) + p.lv * 10 + (own.has(p.id) ? 1 : 0);
    const sorted = [...all].sort((p, q) => rank(q) - rank(p)), keepSet = new Set(sorted.slice(0, SLOT(star)));
    return { keep: all.filter((p) => keepSet.has(p)), lost: all.filter((p) => !keepSet.has(p)), fused, up: up.filter((id) => m.has(id)) };
  }
  // ───────── 플레이어의 조작. 전부 여기를 지나므로 기록을 다시 돌리면 같은 판이 된다.
  do(c: Cmd): boolean {
    if (this.over) return false;
    const ok = this.run(c); if (ok) { this.log.push([this.tick, c]); this.dirty = true; this.recompute(); } return ok;
  }
  static replay(conf: BattleConf, log: [number, Cmd][], until: number): Battle {
    const b = new Battle(conf); let i = 0;
    for (;;) { while (i < log.length && log[i][0] === b.tick) b.do(log[i++][1]); if (b.tick >= until || b.over) break; b.step(); b.ev.length = 0; }
    return b;
  }
  private run(c: Cmd): boolean {
    switch (c.k) {
      case 'summon': {
        const cost = this.cost, cell = this.freeCell(); if (this.gold < cost || !cell) return false;
        this.gold -= cost; this.count.summons++; this.count.paid += cost;
        const r = this.rngs.summon, id = r.pick(this.drawFrom()).id, star = r.chance(this.mods.star2) ? 2 : 1;
        const pal: PaljaHave[] = r.chance(this.mods.summonPalja) ? [{ id: r.pick(this.pool), lv: 1 }] : [];
        const u = this.addUnit(id, star, cell[0], cell[1], pal); u.worth = cost || 10;
        this.ev.push({ t: 'summon', uid: u.uid, x: u.x, z: u.z, star, id, a: pal.map((p) => p.id) }); return true;
      }
      case 'merge': {
        const a = this.unit(c.a), b = this.unit(c.b); if (!this.canMerge(a, b)) return false;
        if (this.grudge >= 100 && !this.hold) {
          const o = this.odds(a!, b!), opts: string[] = []; if (this.wish && o.some((x) => x.id === this.wish)) opts.push(this.wish);
          while (opts.length < 3 && opts.length < o.length) { const p = this.rngs.merge.weighted(o.filter((x) => !opts.includes(x.id)), (x) => x.p).id; opts.push(p); }
          this.pending.push({ k: 'pick', a: a!.uid, b: b!.uid, opts, star: this.rollStar(a!, b!) }); return true;
        }
        const id = this.rngs.merge.weighted(this.odds(a!, b!), (x) => x.p).id; this.finishMerge(a!, b!, id, this.rollStar(a!, b!), false); return true;
      }
      case 'move': {
        const a = this.unit(c.a); if (!a || !this.isOpen(c.c, c.r) || (a.col === c.c && a.row === c.r)) return false;
        const o = this.at(c.c, c.r), pc = a.col, pr = a.row; this.place(a, c.c, c.r); if (o) this.place(o, pc, pr); this.ev.push({ t: 'move', uid: a.uid, x: a.x, z: a.z }); return true;
      }
      case 'fire': {
        const a = this.unit(c.a); if (!a || this.units.length < 2) return false; const g = Math.max(1, Math.floor(a.worth * this.mods.refund));
        this.units.splice(this.units.indexOf(a), 1); this.count.fired++; this.earn(g, a.x, a.z); this.ev.push({ t: 'fire', x: a.x, z: a.z, id: a.id, star: a.star, n: g }); this.pending = this.pending.filter((p) => !(p.k === 'charm' && p.uid === a.uid)); return true;
      }
      case 'unlock': { const i = c.r * COLS + c.c, g = this.unlockCost; if (c.c < 0 || c.c >= COLS || c.r < 0 || c.r >= ROWS || this.open[i] || this.gold < g) return false; this.gold -= g; this.open[i] = true; this.ev.push({ t: 'unlock', x: unitX(c.c), z: c.r }); return true; }
      case 'call': {
        if (!this.spawned || this.wave + 1 >= this.waves || this.nextIn <= 0) return false;
        const g = Math.floor(this.nextIn * 0.5 * this.mods.callBonus); this.count.calls++; if (g) this.earn(g, 0, 4); this.startWave(); return true;
      }
      case 'wish': if (c.id && !this.conf.deck.some((d) => d.id === c.id)) return false; this.wish = c.id; return true;
      case 'hold': this.hold = c.v; return true;
      case 'aim': { const a = this.unit(c.a); if (!a) return false; a.aim = c.m; return true; }
      case 'peel': { const a = this.unit(c.a); if (!a || a.seize <= 0) return false; a.seize = Math.max(0, a.seize - 2.5); if (!a.seize) { this.count.peeled++; this.ev.push({ t: 'freed', x: a.x, z: a.z, uid: a.uid }); } else this.ev.push({ t: 'peel', x: a.x, z: a.z, uid: a.uid }); return true; }
      case 'king': return this.king(c.i, c.x, c.z, c.uid);
      case 'reroll': {
        const p = this.pending[c.i]; if (!p || p.k !== 'relic') return false; const cost = this.rerolls > 0 ? 0 : 12; if (this.gold < cost) return false;
        if (this.rerolls > 0) this.rerolls--; this.gold -= cost; p.opts = this.relicOpts(p.opts); return true;
      }
      case 'choose': return this.choose(c.i, c.o, c.uid);
    }
  }
  private choose(i: number, o: number, uid?: number): boolean {
    const p = this.pending[i]; if (!p) return false;
    if (p.k === 'relic') { if (o < 0) this.earn(15 + this.wave * 3, 0, 1); else { if (!p.opts[o]) return false; this.pending.splice(i, 1); this.addRelic(p.opts[o]); return true; } this.pending.splice(i, 1); return true; }
    if (p.k === 'charm') {
      if (o < 0) { this.pending.splice(i, 1); this.earn(8 + this.wave, 0, 1); return true; }
      const u = this.unit(p.uid ?? uid ?? -1); if (!u || !p.opts[o]) return false; this.pending.splice(i, 1); this.give(u, p.opts[o], p.lv); return true;
    }
    const a = this.unit(p.a), b = this.unit(p.b); this.pending.splice(i, 1); if (!a || !b) return true;
    if (o < 0) return true;
    this.grudge = 0; this.count.picks++; this.finishMerge(a, b, p.opts[o] ?? p.opts[0], p.star, true); return true;
  }
  private rollStar(a: Unit, b: Unit): number { return Math.min(MAXSTAR, a.star + (this.rngs.merge.chance(this.jackpotChance(b)) ? 2 : 1)); }
  private finishMerge(a: Unit, b: Unit, id: string, star: number, picked: boolean): void {
    const h = this.inherit(a, b, star), jackpot = star === a.star + 2, from = a.star;
    this.units = this.units.filter((u) => u !== a && u !== b); const u = this.addUnit(id, star, b.col, b.row, h.keep);
    u.worth = a.worth + b.worth; u.grow = Math.max(a.grow, b.grow); u.dealt = a.dealt + b.dealt; u.aim = b.aim; u.skillT = Math.min(u.skillCd, Math.max(a.skillT / a.skillCd, b.skillT / b.skillCd) * u.skillCd + 1);
    this.count.merges++; this.count.fused += h.fused.length; if (jackpot) this.count.jackpots++; if (u.def.legend) this.count.legends++; this.count.topStar = Math.max(this.count.topStar, star);
    const wished = id === this.wish; if (wished) this.count.wished++;
    if (h.lost.length && this.mods.scrap) this.earn(this.mods.scrap * h.lost.length, u.x, u.z);
    if (!picked && !wished && !u.def.legend && id !== a.id && id !== b.id) this.upset(u.def.role === a.def.role || u.def.role === b.def.role ? 9 : 16);
    this.ev.push({ t: 'merge', uid: u.uid, x: u.x, z: u.z, x2: a.x, z2: a.z, star, jackpot, id, a: h.fused, big: u.def.legend });
    this.pending = this.pending.filter((p) => !(p.k === 'charm' && (p.uid === a.uid || p.uid === b.uid)));
    for (const s of [4, 6]) if (from < s && star >= s) this.offerCharm(u, s === 6 ? 2 : 1);
  }
  upset(n: number): void { const o = this.grudge; this.grudge = Math.min(100, this.grudge + n * this.mods.grudgeGain); if (o < 100 && this.grudge >= 100) this.ev.push({ t: 'grudge' }); }
  give(u: Unit, id: string, lv: number): void {
    const tmp = { palja: [{ id, lv }] } as Unit, h = this.inherit(tmp, u, u.star);
    let keep = h.keep; if (!keep.some((p) => p.id === id) && !h.fused.length) { const drop = [...keep].filter((p) => !PALJA[p.id].fused).sort((p, q) => p.lv - q.lv)[0]; if (drop) keep = [...keep.filter((p) => p !== drop), { id, lv }]; }
    u.palja = keep; this.count.fused += h.fused.length; this.ev.push({ t: 'charm', uid: u.uid, x: u.x, z: u.z, id: h.fused[0] ?? id, a: h.fused }); this.dirty = true;
  }
  offerCharm(u: Unit | null, lv: number): void {
    const r = this.rngs.offer, opts: string[] = [], have = u ? u.palja : [];
    // 한 장은 늘 지금 팔자와 이어지는 것으로 준다: 같은 팔자의 다음 단계이거나 융합 짝.
    const link = this.pool.filter((id) => have.some((h) => (h.id === id && h.lv < 3) || fusionOf(h.id, id))); if (link.length) opts.push(r.pick(link));
    const n = Math.min(this.mods.talismanN, this.pool.length); while (opts.length < n) { const id = r.pick(this.pool); if (!opts.includes(id)) opts.push(id); }
    this.pending.push({ k: 'charm', uid: u ? u.uid : null, opts: r.shuffle(opts), lv }); this.charms++;
  }
  private relicOpts(not: string[] = []): string[] {
    const w: Record<Rarity, number> = { common: 10, rare: 6, epic: 2.5 }, src = (this.conf.relics ?? Object.keys(RELIC)).filter((id) => !this.relics.includes(id) && !not.includes(id));
    const n = this.conf.hard >= 9 ? 2 : 3, out: string[] = []; while (out.length < n && out.length < src.length) out.push(this.rngs.offer.weighted(src.filter((id) => !out.includes(id)), (id) => w[RELIC[id].rarity])); return out;
  }
  private addRelic(id: string): void {
    const d = RELIC[id]; this.relics.push(id); this.dirty = true; const before = this.wallMax; this.recompute(); this.ev.push({ t: 'relic', id });
    if (d.now === 'gold') this.earn(40 + this.wave * 9, 0, 1);
    if (d.now === 'repair') this.wall = Math.min(this.wallMax, this.wall + Math.max(0, this.wallMax - before));
    if (d.now === 'tiles') for (let i = 0; i < 2; i++) this.freeTile();
    if (d.now === 'grudge') this.upset(999);
    if (d.now === 'charms') { const us = this.rngs.offer.shuffle([...this.units]).slice(0, 3); for (const u of us) this.give(u, this.rngs.offer.pick(this.pool), 1); }
    if (d.now === 'promote') { const u = [...this.units].filter((x) => x.star < MAXSTAR).sort((a, b) => b.star - a.star || b.dealt - a.dealt)[0]; if (u) { u.star++; this.count.topStar = Math.max(this.count.topStar, u.star); this.ev.push({ t: 'promote', uid: u.uid, x: u.x, z: u.z, star: u.star }); } }
    this.wall = Math.min(this.wall, this.wallMax);
  }
  freeTile(): boolean { for (const r of [1, 2, 0]) for (const c of [0, 6]) if (!this.open[r * COLS + c]) { this.open[r * COLS + c] = true; this.ev.push({ t: 'unlock', x: unitX(c), z: r }); return true; } return false; }
  addUnit(id: string, star: number, c: number, r: number, palja: PaljaHave[]): Unit {
    const d = MERC[id], dk = this.conf.deck.find((x) => x.id === id), lv = dk?.lv ?? Math.max(1, Math.round(this.conf.deck.reduce((s, x) => s + x.lv, 0) / this.conf.deck.length));
    const u: Unit = { uid: this.uid++, id, def: d, star, col: c, row: r, x: unitX(c), z: r, palja: palja.map((p) => ({ ...p })), lv, perk: dk?.perk ?? 0, awk: lv >= 10, grow: 0, worth: 10, hits: 0, focusId: 0, focusN: 0, aim: 'first', cd: 0.35, skillT: 0, skillCd: d.cd, stun: 0, seize: 0, swing: -9, castAt: -9, born: this.time, s: zero(), atk: d.atk, period: d.period, range: d.range, dealt: 0 };
    this.units.push(u); this.dirty = true; this.count.topStar = Math.max(this.count.topStar, star); return u;
  }
  private place(u: Unit, c: number, r: number): void { u.from = { x: u.x, z: u.z, at: this.time }; u.col = c; u.row = r; u.x = unitX(c); u.z = r; u.cd = Math.max(u.cd, 0.25); }
  earn(n: number, x: number, z: number): void { this.goldFrac += n; const g = Math.floor(this.goldFrac + 1e-6); if (g >= 1) { this.goldFrac -= g; this.gold += g; this.count.earned += g; this.ev.push({ t: 'gold', n: g, x, z }); } }
  private king(i: number, x = 0, z = 6, uid?: number): boolean {
    const id = this.conf.kings[i]; if (!id || this.kingCd[i] > 0) return false; const k = KING[id];
    const top = [...this.units].sort((a, b) => b.atk - a.atk).slice(0, 4).reduce((s, u) => s + u.atk / Math.max(0.5, u.period), 0) + 14;
    if (id === 'thunder') { this.area(null, x, z, 2.1, 0, { flat: top * 4.2, el: 'volt', stun: 1.6 }); this.ev.push({ t: 'fx', id: 'thunder', x, z, r: 2.1 }); }
    else if (id === 'freeze') { for (const e of this.enemies) this.stun(e, 3, true); this.ev.push({ t: 'fx', id: 'freezeall', x: 0, z: 9, r: 9 }); }
    else if (id === 'overtime') { this.haste = 7; this.hasteV = Math.max(this.hasteV, 0.7); this.ev.push({ t: 'fx', id: 'rally', x: 0, z: 1, r: 4 }); }
    else if (id === 'patch') this.heal(this.wallMax * 0.18);
    else if (id === 'tax') { this.tax = 8; this.ev.push({ t: 'fx', id: 'tax', x: 0, z: 8, r: 6 }); }
    else if (id === 'push') { for (const e of this.enemies) this.push(e, e.boss ? 1 : 4.5); this.ev.push({ t: 'fx', id: 'push', x: 0, z: WALL, r: 9 }); }
    else if (id === 'reroll') { const u = this.unit(uid ?? -1); if (!u) return false; const o = this.conf.deck.filter((d) => d.id !== u.id); const n = this.rngs.merge.pick(o).id; this.units.splice(this.units.indexOf(u), 1); const v = this.addUnit(n, u.star, u.col, u.row, u.palja); v.worth = u.worth; v.grow = u.grow; v.dealt = u.dealt; this.ev.push({ t: 'merge', uid: v.uid, x: v.x, z: v.z, x2: v.x, z2: v.z, star: v.star, id: n, a: [] }); }
    else if (id === 'copy') { const u = this.unit(uid ?? -1), cell = this.freeCell(); if (!u || !cell || u.star > 4) return false; const v = this.addUnit(u.id, u.star, cell[0], cell[1], u.palja); v.worth = Math.round(u.worth / 2); v.grow = u.grow; this.ev.push({ t: 'summon', uid: v.uid, x: v.x, z: v.z, star: v.star, id: v.id, a: [] }); }
    this.kingCd[i] = k.cd * this.mods.kingCd; this.ev.push({ t: 'king', id, x, z }); return true;
  }
  // ───────── 능력치
  recompute(): void {
    this.dirty = false; const m = baseMods(); this.conf.town?.(m); for (const id of this.relics) RELIC[id].mods?.(m); this.mods = m;
    const set = new Map<string, Set<string>>(); for (const u of this.units) for (const k of [u.def.role, u.def.origin]) { let s = set.get(k); if (!s) set.set(k, (s = new Set())); s.add(u.id); }
    this.bonds = [...set].map(([id, s]) => ({ kind: (id in ROLES ? 'role' : 'origin') as 'role' | 'origin', id, n: s.size, step: BONDS.filter((b) => s.size >= b).length })).sort((a, b) => b.step - a.step || b.n - a.n);
    this.count.maxBonds = Math.max(this.count.maxBonds, this.bonds.filter((b) => b.step).length);
    const g = this.bond('guard'), perkWall = new Set(this.units.filter((u) => u.def.role === 'guard' && u.perk === 2).map((u) => u.id)).size * 0.08;
    const max = (this.conf.wall ?? 100) * Math.max(0.3, 1 + m.wallMax + (g ? WALL_V.hp[g - 1] : 0) + perkWall - (this.conf.hard >= 5 ? 0.2 : 0));
    if (max > this.wallMax + 0.01) this.wall += max - this.wallMax; this.wallMax = max; this.wall = Math.min(this.wall, max);
    m.wallTaken = 1 - (g ? WALL_V.cut[g - 1] : 0); m.costMul *= 1 - this.bv('debt');
    const base = (u: Unit): number => u.def.atk * Math.pow(GROW, u.star - 1) * (1 + 0.1 * (u.lv - 1)) * (1 + (this.conf.atk ?? 0));
    const palace = this.bv('palace'), bandit = this.bv('bandit'), beast = this.bv('beast'), study = this.bv('study');
    const n = this.enemies.length, sand = this.haz?.id === 'sand' && this.haz.warn <= 0;
    for (const u of this.units) {
      const s = zero(); s.atk += m.atk + palace; s.spd += m.spd + beast; s.crit += m.crit + bandit; s.range += m.range; s.skill += m.skill; s.cdr += m.cdr + study; s.boss += m.boss; s.low += m.low;
      if (u.def.role === 'guard') s.atk += this.bv('guard'); if (u.def.role === 'blade') s.atk += this.bv('blade'); if (u.def.role === 'shot') s.spd += this.bv('shot'); if (u.def.role === 'mage') s.skill += this.bv('mage');
      let near = 0, best = 0; for (const o of this.units) { if (o === u) continue; const d = Math.abs(o.col - u.col) + Math.abs(o.row - u.row); if (d === 1) { near++; best = Math.max(best, base(o)); if (o.def.role === 'helper' && o.perk === 1) s.atk += 0.08; } }
      if (u.perk) { const r = u.def.role, a = u.perk === 1; if (r === 'guard' && a) s.stun += 0.12; if (r === 'blade') { if (a) s.crit += 0.12; else if (u.row === 2) s.spd += 0.18; } if (r === 'shot') { if (a) { s.range++; s.atk += 0.08; } else s.twin += 0.15; } if (r === 'mage') { if (a) s.area += 0.25; else s.cdr += 0.15; } if (r === 'helper' && !a) s.income += 5; }
      const t = this.tile(u); if (t === 'power') s.atk += TILE_V.power; if (t === 'wind') s.spd += TILE_V.wind; if (t === 'focus') s.cdr += TILE_V.focus; if (t === 'lookout') { s.range += 1.5; s.atk += TILE_V.lookout; }
      const hz = hazAt(this, u.row * COLS + u.col); if (hz === 'fog') s.spd -= WEATHER_V.fogSpd; if (hz === 'wisp') s.atk += WEATHER_V.wispAtk;
      const own = base(u), c: PaljaCtx = { row: u.row, neighbours: near, bestNeighbourAtk: best, ownAtk: own, waveTime: this.waveTime, grow: u.grow, grudge: this.grudge, gold: this.gold, wall: this.wall / this.wallMax };
      for (const p of u.palja) { const d = PALJA[p.id]; d.apply(s, paljaVals(d, p.lv), c, p.lv); }
      for (const id of this.relics) RELIC[id].unit?.(s, u, n);
      if (this.haste > 0) { s.spd += this.hasteV; s.atk += this.hasteAtk; } if (this.rally > 0) s.atk += this.rallyV;
      u.s = s; u.atk = own * Math.max(0.1, 1 + s.atk) * s.mul; u.period = Math.max(0.14, u.def.period / Math.max(0.3, 1 + s.spd)); u.range = (u.def.range + s.range) * (this.dark > 0 && u.def.range > 4 ? 0.72 : 1) * (sand && u.def.range > 4 ? 1 - WEATHER_V.sandRange : 1);
      const cd = u.def.cd * Math.max(0.35, 1 - s.cdr); if (u.skillCd !== cd) { u.skillT = (u.skillT / u.skillCd) * cd; u.skillCd = cd; }
    }
  }
  power(u: Unit): number { return u.atk / u.period; }
  // ───────── 시간
  step(): void {
    if (this.over) return; this.tick++; this.time += DT; this.waveTime += DT;
    for (let i = 0; i < this.kingCd.length; i++) this.kingCd[i] = Math.max(0, this.kingCd[i] - DT);
    if (this.haste > 0 && (this.haste -= DT) <= 0) { this.hasteV = 0; this.hasteAtk = 0; this.dirty = true; } if (this.rally > 0 && (this.rally -= DT) <= 0) { this.rallyV = 0; this.dirty = true; }
    if (this.dark > 0 && (this.dark -= DT) <= 0) this.dirty = true; this.tax = Math.max(0, this.tax - DT);
    if (this.shieldT > 0 && (this.shieldT -= DT) <= 0) this.breakShield();
    if (this.later.length) { const now = this.later.filter((l) => l.at <= this.time); if (now.length) { this.later = this.later.filter((l) => l.at > this.time); for (const l of now) l.fn(); } }
    this.waveFlow(); weatherStep(this, this.waveTime - DT); if (this.dirty || this.tick % 8 === 0) this.recompute();
    this.moveEnemies(); for (const u of this.units) this.act(u); this.fly(); this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.wall <= 0) { this.over = 'lose'; this.ev.push({ t: 'end', id: 'lose' }); }
    else if (this.wave >= this.waves - 1 && this.spawned && !this.enemies.length) { this.over = 'win'; this.ev.push({ t: 'end', id: 'win' }); }
  }
  after(s: number, fn: () => void): void { this.later.push({ at: this.time + s, fn }); }
  private waveFlow(): void {
    if (!this.spawned) {
      while (this.queue.length && this.queue[0].at <= this.waveTime) { const q = this.queue.shift()!; if (q.boss) this.spawnBoss(q.boss); else this.spawn(q.type, { elite: q.elite, lane: q.lane }); }
      if (!this.queue.length) { this.spawned = true; this.nextIn = this.waveDef!.tag === 'mid' || this.waveDef!.tag === 'boss' ? 24 : 15; }
      return;
    }
    if (this.wave + 1 >= this.waves) return;
    if (!this.enemies.length && this.wave >= 0) this.nextIn = Math.min(this.nextIn, 3.5);
    if ((this.nextIn -= DT) <= 0) this.startWave();
  }
  hpMul(w = this.wave): number {
    const h = this.conf.hard, d = (h >= 1 ? 1.2 : 1) * (h >= 6 ? 1.3 : 1) * (h >= 10 ? 1.35 : 1) * (1 + h * 0.06);
    const grow = w < 10 ? Math.pow(CURVE.grow, w) : Math.pow(CURVE.grow, 9) * Math.pow(CURVE.late, w - 9); return this.conf.stage.hp * d * grow;
  }
  private startWave(): void {
    if (this.wave >= 0) this.waveEnd();
    this.wave++; this.waveTime = 0; const st = this.conf.stage;
    this.waveDef = buildWave({ id: st.id, pool: st.pool, region: st.region, waves: this.conf.endless ? Math.floor(this.wave / 10) * 10 + 10 : st.waves, boss: this.conf.endless ? REGIONS[Math.floor(this.wave / 10) % REGIONS.length].boss : st.index === 5 ? REGIONS[st.region].boss : null }, this.wave, this.conf.hard);
    const q: Battle['queue'] = []; for (const g of this.waveDef.groups) for (let i = 0; i < g.n; i++) q.push({ type: g.type, at: g.at + i * g.gap + 0.2, elite: g.elite });
    if (this.waveDef.boss) q.push({ type: '', at: 2, boss: this.waveDef.boss }); this.queue = q.sort((a, b) => a.at - b.at); this.spawned = false;
    for (const u of this.units) if (this.wave > 0) u.grow++;
    this.dirty = true; this.ev.push({ t: 'wave', n: this.wave, id: this.waveDef.tag });
  }
  private waveEnd(): void {
    const m = this.mods; let g = 14 + this.wave * 2.4 + m.income + this.bv('helper') + Math.min(60, this.gold * m.interest);
    for (const u of this.units) g += u.s.income; this.gold = Math.max(0, this.gold); this.earn(Math.max(0, g), 0, 1); if (m.waveHeal) this.heal(this.wallMax * m.waveHeal);
    if (this.wave % 2 === 0) { const o = this.relicOpts(); if (o.length) this.pending.push({ k: 'relic', opts: o }); }
  }
  // ───────── 괴물
  spawn(type: string, o: { elite?: Affix[]; lane?: number; z?: number; hp?: number; minion?: boolean } = {}): Enemy {
    const d = ENEMY[type], el = !!o.elite, w = Math.max(0, this.wave), lane = o.lane ?? this.rngs.spawn.int(LANES);
    const e = this.blank(d, lane); e.elite = el; e.affix = o.elite ?? [];
    e.max = d.hp * this.hpMul(w) * (el ? 5.5 + w * 0.35 : 1) * (o.hp ?? 1); e.hp = e.max; e.armor = d.armor * Math.pow(this.hpMul(w), 0.8) * 0.75; e.dmg = d.dmg * (1 + w * 0.07) * (el ? 2.2 : 1) * (this.conf.hard >= 10 ? 1.25 : 1) * (1 + this.conf.stage.region * 0.12);
    e.gold = o.minion ? 0 : d.gold * (el ? 5 : 1); if (el) { e.size *= 1.5; e.r *= 1.4; e.speed *= 0.8; }
    if (e.affix.includes('swift')) e.speed *= 1.45; if (e.affix.includes('iron')) e.armor = (e.armor + 7 * Math.pow(this.hpMul(w), 0.8)) * 1.2; if (e.affix.includes('ward') || d.traits.includes('shield')) e.shield = el ? 12 : 5;
    e.burrow = d.traits.includes('burrow'); if (o.z !== undefined) { e.z = o.z; e.burrow = false; } this.enemies.push(e); return e;
  }
  private blank(d: EnemyDef, lane: number): Enemy {
    const slow = (1 - this.mods.slow) * (this.conf.hard >= 2 ? 1.08 : 1);
    return { id: this.eid++, def: d, elite: false, affix: [], hp: 1, max: 1, armor: 0, x: (lane - 6) * LANE, z: SPAWN + this.rngs.spawn.next() * 0.8, lane, r: d.r, size: d.size, speed: d.speed * slow, dmg: d.dmg, cd: 0.4, born: this.time, atWall: false, hitAt: -9, swing: -9, dead: false, gold: d.gold, stolen: 0, burn: 0, burnT: 0, chill: 0, chillT: 0, poison: 0, poisonT: 0, stun: 0, vuln: 0, vulnT: 0, tag: 0, tagV: 0, crack: 0, react: 0, shield: 0, phase: false, burrow: false, used: false, knock: 0, haste: false, act: null, actT: 0, actN: 0, next: 6, guard: 0, splitAt: 0.8, charge: 0, cells: [], stunRes: 0 };
  }
  private spawnBoss(id: string): void {
    const b = BOSS[id], d: EnemyDef = { id: b.id, name: b.name, model: b.model, hp: b.hp, speed: b.speed, dmg: b.dmg, period: 2, armor: b.armor, gold: 40, r: b.size * 0.34, size: b.size, traits: b.fly ? ['fly'] : [], note: b.note, from: 0, tint: b.tint };
    const e = this.blank(d, 6); e.boss = b; e.x = 0; e.z = SPAWN + 0.5; e.max = b.hp * 30 * this.hpMul(); e.hp = e.max; e.armor = b.armor * Math.pow(this.hpMul(), 0.8) * 0.5; e.dmg = b.dmg * (1 + this.wave * 0.06); e.next = 5; this.enemies.push(e); this.ev.push({ t: 'boss', id, n: e.id });
  }
  private moveEnemies(): void {
    const es = this.enemies.sort((a, b) => a.z - b.z || a.id - b.id), block = new Map<number, Enemy>();
    const hasters = es.filter((e) => e.def.traits.includes('haste') && !e.dead);
    for (const e of es) {
      if (e.dead) continue; const T = e.def.traits, fly = T.includes('fly');
      this.dots(e); if (e.dead) continue;
      e.chillT -= DT; if (e.chillT <= 0) e.chill = 0; e.vulnT -= DT; if (e.vulnT <= 0) e.vuln = 0; e.tag = Math.max(0, e.tag - DT); e.crack = Math.max(0, e.crack - DT); e.react = Math.max(0, e.react - DT); e.guard = Math.max(0, e.guard - DT); e.stunRes = Math.max(0, e.stunRes - DT);
      if (e.burrow && e.z < WALL + 3.4) { e.burrow = false; this.ev.push({ t: 'popup', x: e.x, z: e.z }); }
      if (T.includes('phase')) e.phase = (this.time - e.born) % 4 > 2.8 && !e.atWall;
      if ((T.includes('regen') || e.affix.includes('regen')) && e.burnT <= 0 && e.poisonT <= 0) e.hp = Math.min(e.max, e.hp + e.max * (e.elite ? 0.012 : 0.028) * DT);
      if (e.stun > 0) { e.stun -= DT; this.lineUp(e, fly, block); continue; }
      if (e.boss && bossThink(this, e)) { this.lineUp(e, fly, block); continue; }
      e.haste = hasters.some((h) => h !== e && Math.abs(h.x - e.x) < 2.4 && Math.abs(h.z - e.z) < 2.4);
      if (T.includes('seal') && e.z < 11) this.glare(e); if (T.includes('drain') && e.z < 6.5 && this.tick % 30 === e.id % 30) { const u = this.nearestUnit(e.x); if (u) { u.skillT = Math.max(0, u.skillT - 1.2); this.ev.push({ t: 'drain', x: e.x, z: e.z, uid: u.uid }); } }
      let v = e.speed * (1 - e.chill * (e.boss ? 0.5 : 1)) * (e.haste ? 1.35 : 1) * (this.haz?.id === 'sand' && this.haz.warn <= 0 ? 1 - WEATHER_V.sandSlow : 1); if (T.includes('rage') && e.hp < e.max * 0.5) v *= 2;
      if (T.includes('charge') && !e.used && e.z < 8.5) { e.used = true; e.charge = 1.6; this.ev.push({ t: 'charge', x: e.x, z: e.z }); } if (e.charge > 0) { e.charge -= DT; v *= 3; }
      const reach = T.includes('spit') ? WALL + 2.4 : 0, stop = this.lineUp(e, fly, block);
      if (e.z > Math.max(stop, reach)) { const nz = Math.max(Math.max(stop, reach), e.z - v * DT * 0.92); e.z = nz; } 
      const tx = (e.lane - 6) * LANE; if (!e.boss) e.x += (tx - e.x) * Math.min(1, DT * 4);
      const front = WALL + 0.35 + e.r * 0.6; e.atWall = e.z <= Math.max(front, reach) + 0.12;
      if (!e.atWall) { e.cd = Math.min(e.cd, 0.45); continue; }
      if ((e.cd -= DT) <= 0) this.strike(e);
    }
  }
  /** 같은 줄의 앞사람 뒤에 선다. 막히면 옆 줄이 비었는지 본다. */
  private lineUp(e: Enemy, fly: boolean, block: Map<number, Enemy>): number {
    const key = (l: number): number => l + (fly ? 100 : 0), front = WALL + 0.35 + e.r * 0.6, at = (l: number): number => { const b = block.get(key(l)); return b ? Math.max(front, b.z + (b.r + e.r) * 0.85) : front; };
    let stop = at(e.lane); if (!e.boss && e.z - stop < 0.3 && stop > front + 0.2 && this.tick % 10 === e.id % 10) for (const l of [e.lane - 1, e.lane + 1]) if (l >= 0 && l < LANES && at(l) < stop - 0.35) { e.lane = l; stop = at(l); break; }
    if (!e.burrow) { const w = e.boss ? 2 : e.elite ? 1 : 0; for (let l = e.lane - w; l <= e.lane + w; l++) block.set(key(l), e); } return stop;
  }
  private strike(e: Enemy): void {
    e.cd = e.def.period; e.swing = this.time; const T = e.def.traits;
    if (T.includes('thief')) { const g = Math.min(this.gold, 2 + Math.floor(this.wave / 2)); this.gold -= g; e.stolen += g; this.ev.push({ t: 'steal', x: e.x, z: e.z, n: g }); if (!g) this.hurtWall(e.dmg, e); return; }
    if (T.includes('bomb')) { this.hurtWall(e.dmg, e); this.ev.push({ t: 'fx', id: 'boom', x: e.x, z: e.z, r: 1.3 }); e.gold = 0; this.kill(e, null, true); return; }
    if (T.includes('spit')) this.ev.push({ t: 'spit', x: e.x, z: e.z }); this.hurtWall(e.dmg, e);
    if (this.mods.thorns) this.damage(null, e, e.max * (e.boss ? 0.006 : 0.12), {});
  }
  hurtWall(n: number, e?: Enemy): void {
    n *= this.mods.wallTaken; if (this.shield > 0) { const s = Math.min(this.shield, n); this.shield -= s; n -= s; if (this.shield <= 0) this.breakShield(); }
    if (n <= 0) return; this.wall = Math.max(0, this.wall - n); this.lost += n; while (this.lost >= this.wallMax * 0.1) { this.lost -= this.wallMax * 0.1; this.upset(10); }
    this.ev.push({ t: 'wall', n, x: e?.x ?? 0, z: WALL, big: n > this.wallMax * 0.06 });
  }
  heal(n: number): void { const o = this.wall; this.wall = Math.min(this.wallMax, this.wall + n); if (this.wall - o > 0.5) this.ev.push({ t: 'heal', n: this.wall - o }); }
  guard(n: number, t: number, burst: number): void { this.shield = Math.max(this.shield, n); this.shieldT = t; this.shieldBurst = burst; this.ev.push({ t: 'shield', n }); }
  private breakShield(): void { this.shield = 0; this.shieldT = 0; if (this.shieldBurst > 0) { const b = this.shieldBurst; this.shieldBurst = 0; for (const e of [...this.enemies]) if (e.z < WALL + 2) this.damage(null, e, b, {}); this.ev.push({ t: 'fx', id: 'shieldburst', x: 0, z: WALL + 0.8, r: 3.5 }); } }
  private glare(e: Enemy): void { if (e.actT > 0) { e.actT -= DT; return; } const us = this.units.filter((u) => u.stun <= 0 && u.seize <= 0); if (!us.length) return; e.actT = 7; const u = this.rngs.fight.pick(us); u.stun = Math.max(u.stun, e.elite ? 3 : 1.8); this.ev.push({ t: 'glare', x: e.x, z: e.z, x2: u.x, z2: u.z, uid: u.uid }); }
  nearestUnit(x: number): Unit | null { let b: Unit | null = null, d = 1e9; for (const u of this.units) { const k = Math.abs(u.x - x) - u.row * 0.1; if (k < d) { d = k; b = u; } } return b; }
  stun(e: Enemy, t: number, ice = false): void { if (e.boss) { if (e.stunRes > 0) return; t *= 0.35; e.stunRes = 5; } else if (e.elite) t *= 0.6; if (ice && e.def.traits.includes('coldproof')) t *= 0.35; e.stun = Math.max(e.stun, t); if (e.boss && e.act === 'charge' && !e.used) { e.act = null; this.ev.push({ t: 'say', id: 'interrupt', x: e.x, z: e.z }); } if (ice) this.applyChill(null, e, 0.3, t + 0.5, 0); }
  push(e: Enemy, d: number): void { e.z = Math.min(SPAWN, e.z + d * (e.boss ? 0.25 : e.elite ? 0.55 : 1)); e.atWall = false; e.cd = 0.5; }
  // ───────── 피해
  targetable(e: Enemy): boolean { return !e.dead && !e.phase && !e.burrow && e.z < SPAWN - 0.4; }
  armorOf(e: Enemy): number { return e.crack > 0 ? 0 : e.armor; }
  damage(u: Unit | null, e: Enemy, n: number, o: { crit?: boolean; el?: string; dot?: boolean; skill?: boolean }): number {
    if (e.dead || n <= 0) return 0;
    if (!o.dot) {
      if (e.shield > 0) { e.shield -= (o.skill ? 2 : 1) + Math.min(4, Math.floor(n / (e.max * 0.3))); e.hitAt = this.time; this.ev.push({ t: e.shield <= 0 ? 'unshield' : 'block', x: e.x, z: e.z }); return 0; }
      n = Math.max(n * 0.22, n - this.armorOf(e));
    }
    n *= 1 + e.vuln + (e.crack > 0 ? 0.15 : 0) + (e.tag > 0 ? e.tagV : 0) + (e.chill > 0 ? this.mods.chillVuln : 0); if (e.guard > 0) n *= 0.18;
    const real = Math.min(n, e.hp); e.hp -= n; if (!o.dot) e.hitAt = this.time; if (u) { u.dealt += real; this.dealt[u.id] = (this.dealt[u.id] ?? 0) + real; this.count.maxHit = Math.max(this.count.maxHit, n); }
    this.ev.push({ t: 'hit', x: e.x, z: e.z, n, crit: o.crit, el: o.el, r: e.size, uid: e.id, big: o.skill });
    if (e.boss && e.hp > 0) while (e.boss.acts.includes('split') && e.hp / e.max < e.splitAt && e.splitAt > 0.05) { e.splitAt -= 0.2; for (let i = 0; i < 3; i++) this.spawn(e.boss.adds, { z: e.z + 0.3, lane: Math.max(0, Math.min(LANES - 1, 4 + i * 2)), hp: 0.8, minion: true }); this.ev.push({ t: 'fx', id: 'split', x: e.x, z: e.z, r: 1.6 }); }
    if (e.hp <= 0) this.kill(e, u); return real;
  }
  kill(e: Enemy, u: Unit | null, silent = false): void {
    if (e.dead) return; const T = e.def.traits;
    if (T.includes('revive') && !e.used && !silent) { e.used = true; e.hp = e.max * 0.45; e.burnT = e.poisonT = 0; e.stun = 1; this.ev.push({ t: 'revive', x: e.x, z: e.z }); return; }
    e.dead = true; this.count.kills++; if (e.boss) this.count.bossKills++;
    let g = e.gold * this.mods.goldMul * (this.tax > 0 ? 2 : 1) * (e.tag > 0 ? 1.5 : 1) + e.stolen; if (u?.s.steal && this.rngs.fight.chance(Math.min(1, u.s.steal))) g += 1; if (g > 0) this.earn(g, e.x, e.z);
    this.ev.push({ t: 'die', x: e.x, z: e.z, id: e.def.model, r: e.size, big: e.elite || !!e.boss, uid: e.id });
    if (T.includes('spore')) { for (const o of this.enemies) if (!o.dead && !o.boss && Math.hypot(o.x - e.x, o.z - e.z) < 1.9) o.hp = Math.min(o.max, o.hp + o.max * 0.18); this.ev.push({ t: 'fx', id: 'spore', x: e.x, z: e.z, r: 1.9 }); }
    if (e.elite && !silent) this.offerCharm(null, this.wave >= 6 ? 2 : 1);
    if (u && u.s.blast && e.burnT > 0) { this.area(u, e.x, e.z, 1.35, 0, { flat: u.atk * u.s.blast, el: 'fire' }); this.ev.push({ t: 'fx', id: 'fire', x: e.x, z: e.z, r: 1.35 }); }
    if (this.mods.bomb && !silent && this.rngs.fight.chance(this.mods.bomb)) { this.area(null, e.x, e.z, 1.3, 0, { flat: Math.min(e.max, 60 * this.hpMul()) * 0.5 }); this.ev.push({ t: 'fx', id: 'boom', x: e.x, z: e.z, r: 1.3 }); }
  }
  /** 용병의 한 방. 치명타와 조건부 보너스를 모두 여기서 계산한다. */
  hit(u: Unit, e: Enemy, mult: number, o: { el?: Element; skill?: boolean; proc?: boolean } = {}): number {
    if (e.dead) return 0; const s = u.s, r = this.rngs.fight; let n = u.atk * mult; if (o.skill) n *= 1 + s.skill;
    if (e.boss || e.elite) n *= 1 + s.boss; const f = e.hp / e.max; if (f < 0.4) n *= 1 + s.low; if (f > 0.98) n *= 1 + s.full;
    if (s.focus && !o.skill && o.proc) { if (u.focusId === e.id) u.focusN = Math.min(10, u.focusN + 1); else { u.focusId = e.id; u.focusN = 0; } n *= 1 + s.focus * u.focusN; }
    const crit = r.chance(s.crit); if (crit) n *= 1.8 + s.critDmg; n *= 0.94 + r.next() * 0.12;
    const over = Math.max(0, s.crit - 1); if (over) n *= 1 + over;
    const el = o.el ?? (o.proc && s.burn ? 'fire' : undefined), d = this.damage(u, e, n, { crit, el, skill: o.skill });
    if (e.dead) return d; if (s.exec && !e.boss && !e.elite && e.hp / e.max < s.exec) { this.ev.push({ t: 'exec', x: e.x, z: e.z }); this.damage(u, e, e.hp + 1, { dot: true }); return d; }
    if (o.el === 'fire') this.applyBurn(u, e, n * 0.45); if (o.el === 'ice') this.applyChill(u, e, 0.3, 2.2, n); if (o.el === 'poison') this.applyPoison(u, e, n * 0.09); if (o.el === 'volt') this.applyShock(u, e, n);
    if (o.proc || o.skill) { if (s.burn) this.applyBurn(u, e, n * s.burn); if (s.chill) this.applyChill(u, e, s.chill, 2, n); if (s.poison) this.applyPoison(u, e, n * s.poison); }
    if (o.proc) { if (s.stun && r.chance(s.stun)) this.stun(e, 0.6); if (s.shock && r.chance(s.shock)) this.arc(u, e, n * 0.45, 2); }
    return d;
  }
  arc(u: Unit, from: Enemy, n: number, jumps: number): void {
    const seen = new Set([from.id]); let p = from; this.applyShock(u, from, n);
    for (let i = 0; i < jumps; i++) { let b: Enemy | null = null, d = 2.6; for (const e of this.enemies) if (!seen.has(e.id) && this.targetable(e)) { const k = Math.hypot(e.x - p.x, e.z - p.z); if (k < d) { d = k; b = e; } } if (!b) break; seen.add(b.id); this.ev.push({ t: 'bolt', x: p.x, z: p.z, x2: b.x, z2: b.z }); this.damage(u, b, n * this.mods.shockMul, { el: 'volt' }); this.applyShock(u, b, n); p = b; }
  }
  private applyBurn(u: Unit | null, e: Enemy, total: number): void { if (e.dead || e.def.traits.includes('fireproof')) return; if (e.chill > 0 && e.react <= 0) { this.reaction(u, e, 'steam', total * 2.4); e.chill = 0; e.chillT = 0; return; } const dps = (total * this.mods.burnMul) / 3; e.burn = Math.max(e.burn, dps); e.burnT = 3; if (u) this.src.set(e.id, u); if (e.poisonT > 0 && e.react <= 0) this.reaction(u, e, 'toxic', (e.poison * e.poisonT + e.burn * 3) * 1.1); }
  private applyChill(u: Unit | null, e: Enemy, v: number, t: number, n: number): void { if (e.dead || e.def.traits.includes('coldproof')) return; if (e.burnT > 0 && n > 0 && e.react <= 0) { this.reaction(u, e, 'steam', n * 1.1); e.burnT = 0; return; } e.chill = Math.max(e.chill, Math.min(0.7, v)); e.chillT = Math.max(e.chillT, t); }
  private applyPoison(u: Unit | null, e: Enemy, dps: number): void { if (e.dead) return; e.poison = Math.min(e.poison + dps * this.mods.poisonMul, dps * this.mods.poisonMul * 12); e.poisonT = 5; if (u) this.src.set(e.id, u); if (e.burnT > 0 && e.react <= 0) this.reaction(u, e, 'toxic', (e.poison * e.poisonT + e.burn * e.burnT) * 1.1); }
  private applyShock(u: Unit | null, e: Enemy, n: number): void { if (e.dead) return; if (e.chill > 0 && e.crack <= 0 && e.react <= 0) { e.crack = 4; this.reaction(u, e, 'shatter', n * 0.6); } }
  private src = new Map<number, Unit>();
  private reaction(u: Unit | null, e: Enemy, id: string, n: number): void {
    e.react = 1; this.count.reactions++; const r = id === 'toxic' ? 1.5 : 1.25; if (id === 'toxic') { e.poison = 0; e.poisonT = 0; }
    this.ev.push({ t: 'react', id, x: e.x, z: e.z, r }); this.area(u, e.x, e.z, r, 0, { flat: n * this.mods.reactMul, el: id === 'steam' ? 'fire' : id === 'toxic' ? 'poison' : 'volt', quiet: true });
  }
  private dots(e: Enemy): void {
    if (e.burnT <= 0 && e.poisonT <= 0) return; e.burnT -= DT; e.poisonT -= DT; if (this.tick % 15 !== e.id % 15) return;
    const u = this.src.get(e.id) ?? null, live = u && this.units.includes(u) ? u : null;
    if (e.burnT > -0.5 && e.burn) this.damage(live, e, e.burn * 0.5, { dot: true, el: 'fire' }); if (e.burnT <= 0) e.burn = 0;
    if (!e.dead && e.poisonT > -0.5 && e.poison) this.damage(live, e, e.poison * 0.5, { dot: true, el: 'poison' }); if (e.poisonT <= 0) e.poison = 0;
  }
  /** 둥근 범위 피해. flat이 있으면 용병 공격력 대신 그 값을 쓴다. */
  area(u: Unit | null, x: number, z: number, r: number, mult: number, o: { flat?: number; el?: string; stun?: number; skill?: boolean; quiet?: boolean; vuln?: number } = {}): number {
    let n = 0; if (u) r *= 1 + u.s.area;
    for (const e of [...this.enemies]) { if (e.dead || e.burrow || Math.hypot(e.x - x, e.z - z) > r + e.r) continue; n++; if (o.flat !== undefined) this.damage(u, e, o.flat, { el: o.el, skill: !o.quiet }); else if (u) this.hit(u, e, mult, { el: o.el as Element, skill: o.skill }); if (o.stun && !e.dead) this.stun(e, o.stun, o.el === 'ice'); if (o.vuln && !e.dead) { e.vuln = Math.max(e.vuln, o.vuln); e.vulnT = 6; } }
    return n;
  }
  // ───────── 용병
  inRange(u: Unit, e: Enemy): boolean { if (!this.targetable(e)) return false; if (u.def.kind === 'slash' && e.def.traits.includes('fly') && e.z > WALL + (e.def.traits.includes('spit') ? 2.7 : 1.5)) return false; return Math.hypot(e.x - u.x, e.z - u.z) <= u.range + e.r; }
  find(u: Unit): Enemy | null {
    let b: Enemy | null = null, k = Infinity; if (u.s.focus) { const f = this.enemies.find((e) => e.id === u.focusId); if (f && this.inRange(u, f)) return f; }
    for (const e of this.enemies) { if (!this.inRange(u, e)) continue; const v = u.aim === 'first' ? e.z : u.aim === 'strong' ? -e.hp : u.aim === 'weak' ? e.hp : Math.hypot(e.x - u.x, e.z - u.z); if (v < k) { k = v; b = e; } } return b;
  }
  private act(u: Unit): void {
    if (u.seize > 0) { u.seize = Math.max(0, u.seize - DT); return; } if (u.stun > 0) { u.stun -= DT; return; }
    if (this.wave >= 0 && this.enemies.length) u.skillT = Math.min(u.skillCd, u.skillT + DT * (hazAt(this, u.row * COLS + u.col) === 'wisp' ? WEATHER_V.wispSkill : 1));
    u.cd -= DT; if (u.cd > 0) return;
    if (u.skillT >= u.skillCd && castSkill(this, u)) { u.skillT = 0; u.castAt = this.time; u.cd = Math.min(0.6, u.period); this.ev.push({ t: 'cast', uid: u.uid, x: u.x, z: u.z, id: u.id }); return; }
    const e = this.find(u); if (!e) { u.cd = 0.08; return; }
    u.cd += u.period; if (u.cd < 0) u.cd = 0; u.swing = this.time; this.attack(u, e, 1); u.hits++;
    if (u.s.heal && u.hits % 20 === 0) this.heal(u.s.heal * (this.wallMax / 100)); if (u.def.role === 'guard' && u.hits % 4 === 0) this.push(e, 0.35);
    const twin = u.s.twin; for (let k = 0; k < Math.floor(twin) + (this.rngs.fight.chance(twin % 1) ? 1 : 0); k++) this.after(0.1 + k * 0.07, () => { if (!this.units.includes(u)) return; const f = e.dead ? this.find(u) : e; if (f) this.attack(u, f, 1); });
    if (u.s.extra) { const o = this.enemies.filter((x) => x !== e && this.inRange(u, x)).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z)).slice(0, u.s.extra); for (const x of o) this.attack(u, x, 0.4); }
  }
  attack(u: Unit, e: Enemy, mult: number): void {
    const d = u.def, splash = Math.max(d.splash ?? 0, u.s.wide);
    if (d.kind === 'slash') { this.ev.push({ t: 'slash', x: u.x, z: u.z, x2: e.x, z2: e.z, uid: u.uid, r: d.arc }); this.hit(u, e, mult, { proc: true }); const r = Math.max(d.arc ?? 0.6, u.s.wide) * (1 + u.s.area); for (const o of [...this.enemies]) if (o !== e && !o.dead && this.targetable(o) && Math.hypot(o.x - e.x, o.z - e.z) < r + o.r * 0.5 && !(o.def.traits.includes('fly') && o.z > WALL + 1.5)) this.hit(u, o, mult * 0.65); return; }
    if (d.kind === 'chain') { this.ev.push({ t: 'bolt', x: u.x, z: u.z, x2: e.x, z2: e.z }); this.hit(u, e, mult, { el: 'volt', proc: true }); this.arc(u, e, u.atk * mult * 0.55, 2); return; }
    this.shoot(u, e, mult, d.kind, { el: d.el, splash, pierce: d.pierce ?? 0, proc: true });
  }
  shoot(u: Unit, e: Enemy, mult: number, kind: AtkKind, o: { el?: Element; splash?: number; pierce?: number; proc?: boolean; skill?: boolean } = {}): void {
    const dist = Math.hypot(e.x - u.x, e.z - u.z), v = { arrow: 21, dart: 19, orb: 12, bomb: 9.5, coin: 14, slash: 30, chain: 30 }[kind];
    this.shots.push({ id: this.sid++, kind, x: u.x, z: u.z, tx: e.x, tz: e.z, target: e.id, t: 0, dur: Math.max(0.08, dist / v), u, mult, el: o.el, splash: (o.splash ?? 0) * (1 + u.s.area), pierce: o.pierce ?? 0, proc: !!o.proc, skill: !!o.skill }); this.ev.push({ t: 'shoot', id: kind, x: u.x, z: u.z, el: o.el });
  }
  private fly(): void {
    if (!this.shots.length) return; const land: Shot[] = [];
    for (const s of this.shots) { s.t += DT; const e = this.enemies.find((x) => x.id === s.target); if (e && !e.dead) { s.tx = e.x; s.tz = e.z; } if (s.t >= s.dur) land.push(s); }
    if (!land.length) return; this.shots = this.shots.filter((s) => s.t < s.dur);
    for (const s of land) {
      let e = this.enemies.find((x) => x.id === s.target && !x.dead);
      if (s.splash > 0) { if (e) this.hit(s.u, e, s.mult, { el: s.el, proc: s.proc, skill: s.skill }); for (const o of [...this.enemies]) if (o !== e && !o.dead && !o.burrow && Math.hypot(o.x - s.tx, o.z - s.tz) < s.splash + o.r) this.hit(s.u, o, s.mult * 0.7, { el: s.el, skill: s.skill }); this.ev.push({ t: 'land', id: s.kind, x: s.tx, z: s.tz, r: s.splash, el: s.el }); continue; }
      if (!e) e = this.enemies.find((x) => this.targetable(x) && Math.hypot(x.x - s.tx, x.z - s.tz) < 1.1); if (!e) continue; this.hit(s.u, e, s.mult, { el: s.el, proc: s.proc, skill: s.skill }); this.ev.push({ t: 'land', id: s.kind, x: s.tx, z: s.tz, r: 0, el: s.el });
      if (s.pierce) { const dx = s.tx - s.x, dz = s.tz - s.z, L = Math.hypot(dx, dz) || 1; const o = this.enemies.filter((x) => x !== e && !x.dead && this.targetable(x)).map((x) => ({ x, p: ((x.x - s.x) * dx + (x.z - s.z) * dz) / L, q: Math.abs((x.x - s.x) * dz - (x.z - s.z) * dx) / L })).filter((k) => k.p > L && k.q < 0.4 + k.x.r).sort((a, b) => a.p - b.p).slice(0, s.pierce); for (const k of o) this.hit(s.u, k.x, s.mult * 0.8, { el: s.el }); }
    }
  }
}
export type { Origin, Role };
