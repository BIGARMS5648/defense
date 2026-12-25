import { BRAND, fusionOf } from '../data/brands';
import { TACTIC } from '../data/command';
import { BOND_V, MERC } from '../data/mercs';
import { WORK, type WorkId } from '../data/works';
import type { Battle, BrandHave, Unit } from './battle';
import { CELLS, COLS, GROW, ORDER, ROWS, WALL, melee, workCost } from './battle';

type Rough = { id: string; star: number; brands: BrandHave[] };
const GOOD = new Set(['strong', 'hasty', 'twin', 'lucky', 'nosy', 'loyal', 'giant', 'hunt', 'pike']);
/** 난이도를 재는 자동 플레이어. skill 0은 손 가는 대로, 1은 보통 사람, 2는 인연과 특별한 칸까지 계산하는 고수를 흉내 낸다. */
export class Bot {
  private wait = 0; private sig = ''; private best: [Unit, Unit] | null = null; private spent = 0; private wishAt = '';
  /** 끄면 그 판단을 하지 않는다. 어떤 결정이 승패에 얼마나 먹히는지 재는 데 쓴다(tools/dev/ablate.ts). */
  /** 이만큼 모일 때까지는 얻는 것이 분명한 계승만 한다. */ keep = 5;
  readonly o = { call: true, arrange: true, inherit: true, wish: true, brands: true, tactics: true, works: true, relics: true, levy: true, bonds: false, tiles: false, dodge: true, quick: true, aim: false };
  constructor(readonly skill = 1, o: Partial<Bot['o']> = {}) { if (skill > 1) Object.assign(this.o, { bonds: true, tiles: true, aim: true }); if (skill <= 0.5) Object.assign(this.o, { call: false, arrange: false, inherit: false, brands: false, works: false, quick: false, dodge: false, relics: false, levy: false }); Object.assign(this.o, o); }
  think(b: Battle): void {
    if (--this.wait > 0) return; this.wait = this.o.quick ? 9 : 26;
    for (let i = 0; b.pending.length && i < 12; i++) this.pick(b);
    const bound = b.units.find((u) => u.seize > 0); if (bound) { b.do({ k: 'peel', a: bound.uid }); this.wait = 6; return; }
    if (this.o.tactics) this.command(b); if (this.o.dodge && this.dodge(b)) return;
    if (this.o.wish) this.wishFor(b);
    if (b.units.length > this.keep || !b.freeCell()) { const m = this.o.bonds ? this.bestMerge(b) : this.pair(b); if (m) { b.do({ k: 'merge', a: m[0].uid, b: m[1].uid }); this.sig = ''; this.wait = 4; return; } }
    if (this.o.works && this.works(b)) return;
    if (this.o.levy && b.levyCost && b.wave >= 0 && b.count.drafts > 9 + b.levy * 7 && b.gold >= b.levyCost) { b.do({ k: 'levy' }); return; }
    if (this.o.levy && b.levyCost && b.wave >= 1 + b.levy * 1.6 && b.count.drafts > 10 + b.levy * 7 && b.units.length > 6 && b.gold < b.levyCost && !b.enemies.some((e) => e.z < WALL + 2)) return;
    if (b.gold >= b.cost && b.freeCell()) { b.do({ k: 'summon' }); this.wait = 4; return; }
    if (!b.freeCell() && b.unlockCost && b.gold >= b.unlockCost + 5) { const i = ORDER.find((k) => !b.open[k]); if (i !== undefined) { b.do({ k: 'unlock', c: i % COLS, r: Math.floor(i / COLS) }); return; } }
    if (this.o.tiles && this.useTiles(b)) return; if (this.o.arrange && this.arrange(b)) return;
    if (this.o.aim) for (const u of b.units) { const want = u.s.boss > 0.4 || u.def.kind === 'bullet' ? 'support' : 'first'; if (u.aim !== want) { b.do({ k: 'aim', a: u.uid, m: want }); break; } }
    if (this.o.call && b.spawned && !b.enemies.length && b.wave >= 0 && b.nextIn > 1) b.do({ k: 'call' });
  }
  /** 쓸 만한 때가 온 지휘 기술을 쓴다. */
  private command(b: Battle): void {
    const near = b.enemies.filter((e) => e.z < WALL + 5 && !e.dead), big = b.enemies.find((e) => (e.boss || e.elite) && e.z < 14); if (!near.length && !big) return;
    for (let i = 0; i < b.tactics.length; i++) {
      if (b.tacCd[i] > 0) continue; const d = TACTIC[b.tactics[i]]; if (d.id === 'mortar' && b.wall > b.wallMax * 0.7) continue; if (d.id === 'cull' && b.enemies.filter((e) => e.hp < e.max * 0.3).length < 5) continue;
      if (d.id === 'c_levy' || d.id === 'double') { if (!b.freeCell()) continue; } else if (near.length < 6 && !(big && big.z < WALL + 6)) continue;
      const c = [...near].sort((p, q) => q.hp - p.hp)[0] ?? big!, u = [...b.units].sort((p, q) => q.star - p.star)[0]; if (d.id === 'exchange') continue;
      if (d.aim === 'unit') { const t = d.id === 'double' ? [...b.units].filter((x) => x.star <= 4).sort((p, q) => q.star - p.star)[0] : u; if (t) b.do({ k: 'tactic', i, uid: t.uid }); } else b.do({ k: 'tactic', i, x: c.x, z: c.z });
    }
  }
  private wishFor(b: Battle): void {
    if (b.units.length < 3 || (b.wish && !b.units.some((u) => u.id === b.wish))) return; const sig = b.units.map((u) => u.uid).join(); if (sig === this.wishAt) return; this.wishAt = sig;
    const st = Math.max(1, Math.max(...b.units.map((u) => u.star)) - 1); let k = 0, id: string | null = null; for (const d of b.conf.deck) { if (b.units.some((u) => u.id === d.id)) continue; const v = this.worth([...b.units, { id: d.id, star: st, brands: [] }]); if (v > k) { k = v; id = d.id; } } if (id && id !== b.wish) b.do({ k: 'wish', id });
  }
  private works(b: Battle): boolean {
    if (b.wave < 1 || b.units.length < 6 || this.spent > b.count.earned * 0.2) return false; const free = b.works.findIndex((w) => !w), have = b.works.filter((w) => w).map((w) => w!.id), can = (id: WorkId): boolean => (!b.conf.works || b.conf.works.includes(id)) && !have.includes(id) && !!WORK[id];
    const pool = b.conf.stage.pool, want: WorkId[] = []; if (b.units.some((u) => u.def.el === 'fire' || u.brands.some((h) => h.id === 'ember'))) want.push('oil'); if (pool.some((p) => ['nightblade', 'wraith', 'worm', 'icewraith'].includes(p))) want.push('beacon'); if (pool.some((p) => ['skeleton', 'necromancer', 'mummy'].includes(p))) want.push('requiem'); want.push('thorns', 'ballista', 'chain', 'beacon', 'oil');
    const c0 = workCost(b, 0), id = want.find(can); if (free >= 0 && id && have.length < 3 && b.gold >= c0) { this.spent += c0; return b.do({ k: 'build', i: free, id }); }
    const up = b.works.findIndex((w) => !!w && w.lv < 3); if (up >= 0) { const c = workCost(b, b.works[up]!.lv); if (b.gold >= c + b.cost) { this.spent += c; return b.do({ k: 'raise', i: up }); } } return false;
  }
  private pair(b: Battle): [Unit, Unit] | null {
    let best: [Unit, Unit] | null = null, k = -1; const us = b.units;
    for (const x of us) for (const y of us) { if (x === y || !b.canMerge(x, y)) continue; let v = 20 - x.star * 2; if (this.o.inherit) { if (x.id === y.id) v += 3; const h = b.inherit(x, y, x.star + 1); v += h.fused.length * 6 + h.up.length * 3 - h.lost.length * 2; } if (v > k) { k = v; best = [x, y]; } } return best;
  }
  /** 명단 전체의 세기를 어림한다: 별, 낙인, 인연을 함께 본다. */
  private worth(us: Rough[]): number {
    const n: Record<string, Set<string>> = {}; for (const u of us) { const d = MERC[u.id]; (n[d.role] ??= new Set()).add(u.id); (n[d.origin] ??= new Set()).add(u.id); }
    const v = (k: keyof typeof BOND_V): number => { const c = n[k]?.size ?? 0; return c < 2 ? 0 : BOND_V[k][Math.min(2, c - 2)]; }, role = { guard: v('guard'), blade: v('blade'), shot: v('shot'), mage: v('mage') * 0.55, helper: 0 };
    let t = 0; for (const u of us) { const d = MERC[u.id]; let p = (d.atk / d.period) * (d.splash ? 1.5 : 1) * (d.legend ? 2.2 : 1) * Math.pow(GROW, u.star - 1); for (const q of u.brands) p *= 1 + (BRAND[q.id].great ? 1.1 : 0.22) * q.lv; t += p * (1 + role[d.role]); }
    return t * (1 + v('crown')) * (1 + v('outlaw') * 0.9) * (1 + v('wild')) * (1 + v('heretic') * 0.5) * (1 + v('order') * 0.35) * (1 + v('dead') * 0.8) * (1 + v('helper') * 0.006);
  }
  private bestMerge(b: Battle): [Unit, Unit] | null {
    const rich = !(b.freeCell() && b.gold < b.cost * 2), sig = `${b.units.map((u) => u.uid).join()}|${b.wish}|${rich}`; if (sig === this.sig) return this.best && this.best.every((u) => b.units.includes(u)) ? this.best : null; this.sig = sig;
    const now = this.worth(b.units), us = b.units; let best: [Unit, Unit] | null = null, k = rich ? -0.12 : 0.01; const seen = new Set<string>(), tag = (u: Unit): string => u.id + u.star + u.brands.map((h) => h.id + h.lv).sort().join();
    for (const x of us) for (const y of us) { if (x === y || !b.canMerge(x, y)) continue; const key = [tag(x), tag(y)].sort().join('/') + (b.tile(y) === 'fortune' ? '!' : ''); if (seen.has(key)) continue; seen.add(key); const rest = us.filter((u) => u !== x && u !== y), keep = b.inherit(x, y, x.star + 1).keep; let e = 0, q = 0; for (const o of b.odds(x, y).slice(0, 4)) { e += o.p * this.worth([...rest, { id: o.id, star: x.star + 1, brands: keep }]); q += o.p; } const v = e / q / now - 1 + b.ascendChance(y) * 0.05; if (v > k) { k = v; best = [x, y]; } } return (this.best = best);
  }
  private goodRow(u: Unit, r: number): boolean { return melee(u.def.kind) ? r === ROWS - 1 || (r === ROWS - 2 && u.def.range > 3.2) : r < ROWS - 1; }
  /** 예고된 칸과 나쁜 날씨가 걸린 칸에서는 비키고, 도깨비불에는 센 사람을 세운다. */
  private dodge(b: Battle): boolean {
    const boss = b.enemies.find((e) => e.act && e.cells.length && e.act !== 'breath' && e.act !== 'slam'), rank = [...b.units].sort((p, q) => b.power(q) - b.power(p)), h = b.haz, idx = (u: Unit): number => u.row * COLS + u.col;
    const wall = b.enemies.find((e) => (e.act === 'breath' || e.act === 'slam') && e.cells.length); if (wall && this.skill >= 1) { const on = b.units.filter((u) => wall.cells.includes(idx(u)) && u.def.role === 'guard'), off = b.units.find((u) => u.def.role === 'guard' && !wall.cells.includes(idx(u))); if (on.length < 2 && off) { const i = wall.cells.find((c) => b.open[c] && b.at(c % COLS, Math.floor(c / COLS))?.def.role !== 'guard'); if (i !== undefined) return b.do({ k: 'move', a: off.uid, c: i % COLS, r: Math.floor(i / COLS) }); } }
    if (h && h.cells.length && (h.id === 'wisp' || h.id === 'rift')) { for (const i of h.cells) { const c = i % COLS, r = Math.floor(i / COLS), o = b.at(c, r), u = rank.find((x) => !h.cells.includes(idx(x)) && this.goodRow(x, r)); if (u && b.isOpen(c, r) && (!o || b.power(o) < b.power(u) * 0.6)) return b.do({ k: 'move', a: u.uid, c, r }); } }
    const bad = new Set<number>([...(boss?.cells ?? []), ...(h && h.id !== 'wisp' && h.id !== 'rift' && !((h.id === 'icicle' || h.id === 'roots') && h.warn <= 0) ? h.cells : [])]); if (!bad.size) return false;
    for (const u of rank.slice(0, 7)) { if (!bad.has(idx(u))) continue; for (const i of ORDER) { const c = i % COLS, r = Math.floor(i / COLS); if (!b.open[i] || bad.has(i) || !this.goodRow(u, r)) continue; const o = b.at(c, r); if (!o || b.power(o) < b.power(u) * 0.5) return b.do({ k: 'move', a: u.uid, c, r }); } } return false;
  }
  /** 특별한 칸에 가장 센 사람을 세운다. */
  private useTiles(b: Battle): boolean {
    const rank = [...b.units].sort((p, q) => b.power(q) - b.power(p)), taken = new Set<Unit>();
    for (const kind of ['power', 'wind', 'lookout', 'focus'] as const) for (let i = 0; i < CELLS; i++) { if (b.tileKind[i] !== kind) continue; const c = i % COLS, r = Math.floor(i / COLS); if (!b.isOpen(c, r) || (b.haz && b.haz.id !== 'wisp' && b.haz.id !== 'rift' && b.haz.cells.includes(i))) continue; const u = rank.find((x) => !taken.has(x) && this.goodRow(x, r) && !(kind === 'focus' && x.def.role === 'blade')); if (!u) continue; taken.add(u); if (u.col !== c || u.row !== r) return b.do({ k: 'move', a: u.uid, c, r }); }
    return false;
  }
  private arrange(b: Battle): boolean {
    for (const u of b.units) { if (this.goodRow(u, u.row)) continue; const m = melee(u.def.kind); for (const i of m ? ORDER : [...ORDER].reverse()) { const c = i % COLS, r = Math.floor(i / COLS), o = b.at(c, r); if (!b.open[i] || (m ? r !== ROWS - 1 : r === ROWS - 1)) continue; if (this.o.tiles && (b.tileKind[i] || b.tile(u))) continue; if (!o || this.goodRow(o, u.row) || !this.goodRow(o, o.row)) return b.do({ k: 'move', a: u.uid, c, r }); } } return false;
  }
  private pick(b: Battle): void {
    const p = b.pending[0]; if (p.k === 'relic') { let o = 0; if (this.o.relics) { const r = ['epic', 'rare', 'common']; void r; } b.do({ k: 'choose', i: 0, o }); return; }
    if (p.k === 'pick') { const id = b.wish && p.opts.includes(b.wish) ? b.wish : p.opts[0]; b.do({ k: 'choose', i: 0, o: p.opts.indexOf(id) }); return; }
    const u = p.uid ? b.unit(p.uid) : [...b.units].sort((x, y) => y.star - x.star || y.atk - x.atk)[0]; if (!u) { b.do({ k: 'choose', i: 0, o: -1 }); return; }
    let o = 0, k = -1; p.opts.forEach((id, i) => { let v = 0; if (u.brands.some((h) => h.id === id && h.lv < 3)) v += 5; if (u.brands.some((h) => fusionOf(h.id, id))) v += 4; if (GOOD.has(id)) v += 2; if (v > k) { k = v; o = i; } }); b.do({ k: 'choose', i: 0, o: this.o.brands ? o : 0, uid: u.uid });
  }
}
