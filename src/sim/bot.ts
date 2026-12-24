import { PALJA, fusionOf } from '../data/palja';
import type { Battle, Unit } from './battle';
import { GROW, WALL } from './battle';
import { BOND_V, MERC } from '../data/mercs';

/** 난이도를 재는 자동 플레이어. skill 0은 손 가는 대로, 1은 보통 사람, 2는 인연과 특별한 칸까지 계산하는 고수를 흉내 낸다. */
export class Bot {
  private wait = 0;
  /** 끄면 그 판단을 하지 않는다. 어떤 결정이 승패에 얼마나 먹히는지 재는 데 쓴다(tools/dev/ablate.ts). */
  readonly o = { call: true, arrange: true, inherit: true, wish: true, palja: true, kings: true, bonds: false, tiles: false, dodge: true, quick: true, hold: false };
  constructor(readonly skill = 1, o: Partial<Bot['o']> = {}) { if (skill > 1) Object.assign(this.o, { bonds: true, tiles: true }); if (skill <= 0.5) Object.assign(this.o, { call: false, arrange: false, inherit: false, palja: false, quick: false, dodge: false }); Object.assign(this.o, o); }
  think(b: Battle): void {
    if (--this.wait > 0) return; this.wait = this.o.quick ? 9 : 26; const r = b.rngs.spawn; void r;
    while (b.pending.length) this.pick(b);
    for (const u of b.units) if (u.seize > 0) { b.do({ k: 'peel', a: u.uid }); return; }
    if (this.o.kings) for (let i = 0; i < b.conf.kings.length; i++) if (b.kingCd[i] <= 0) { const near = b.enemies.filter((e) => e.z < WALL + 5); if (near.length > 7 || near.some((e) => e.boss || e.elite) || (b.conf.kings[i] === 'patch' && b.wall < b.wallMax * 0.7)) { const c = near.sort((p, q) => q.hp - p.hp)[0]; const id = b.conf.kings[i]; if (id !== 'reroll' && id !== 'copy' && c) b.do({ k: 'king', i, x: c.x, z: c.z }); } }
    if (this.o.wish && b.units.length > 2 && (!b.wish || b.units.some((u) => u.id === b.wish))) { const st = Math.max(1, Math.max(...b.units.map((u) => u.star)) - 1); let k = 0, id: string | null = null; for (const d of b.conf.deck) { if (b.units.some((u) => u.id === d.id)) continue; const v = this.worth([...b.units, { id: d.id, star: st, palja: [] }]); if (v > k) { k = v; id = d.id; } } if (id && id !== b.wish) b.do({ k: 'wish', id }); }
    const m = this.o.bonds ? this.bestMerge(b) : this.pair(b); if (m && b.units.length > 4) { b.do({ k: 'merge', a: m[0].uid, b: m[1].uid }); return; }
    if (b.gold >= b.cost && b.freeCell()) { b.do({ k: 'summon' }); return; }
    if (!b.freeCell() && b.unlockCost && b.gold >= b.unlockCost + 5) for (let i = 0; i < 21; i++) if (!b.open[i]) { b.do({ k: 'unlock', c: i % 7, r: Math.floor(i / 7) }); return; }
    if (this.o.dodge && this.dodge(b)) return;
    if (this.o.tiles && this.useTiles(b)) return; if (this.o.arrange) this.arrange(b);
    if (this.o.call && b.spawned && !b.enemies.length && b.wave >= 0 && b.nextIn > 1) b.do({ k: 'call' });
  }
  private pair(b: Battle): [Unit, Unit] | null {
    let best: [Unit, Unit] | null = null, k = -1; const us = b.units;
    for (const x of us) for (const y of us) { if (x === y || !b.canMerge(x, y)) continue; let v = 20 - x.star * 2; if (this.o.inherit) { if (x.id === y.id) v += 3; const h = b.inherit(x, y, x.star + 1); v += h.fused.length * 6 + h.up.length * 3 - h.lost.length * 2; } if (v > k) { k = v; best = [x, y]; } } return best;
  }
  /** 명단 전체의 세기를 어림한다: 별, 팔자, 인연을 함께 본다. */
  private worth(us: { id: string; star: number; palja: { id: string; lv: number }[] }[]): number {
    const n: Record<string, Set<string>> = {}; for (const u of us) { const d = MERC[u.id]; (n[d.role] ??= new Set()).add(u.id); (n[d.origin] ??= new Set()).add(u.id); }
    const v = (k: keyof typeof BOND_V): number => { const c = n[k]?.size ?? 0; return c < 2 ? 0 : BOND_V[k][Math.min(2, c - 2)]; };
    let t = 0; for (const u of us) { const d = MERC[u.id]; let p = (d.atk / d.period) * (d.splash ? 1.5 : 1) * (d.legend ? 2.2 : 1) * Math.pow(GROW, u.star - 1); for (const q of u.palja) p *= 1 + (PALJA[q.id].fused ? 1.1 : 0.22) * q.lv; if (d.role === 'mage') p *= 1 + v('mage') * 0.55; else if (d.role !== 'helper') p *= 1 + v(d.role); t += p; }
    return t * (1 + v('palace')) * (1 + v('bandit') * 0.9) * (1 + v('beast')) * (1 + v('study') * 0.5) * (1 + v('debt') * 0.35) * (1 + v('bone') * 0.8) * (1 + v('helper') * 0.006);
  }
  private bestMerge(b: Battle): [Unit, Unit] | null {
    const now = this.worth(b.units), us = b.units; let best: [Unit, Unit] | null = null, k = b.freeCell() && b.gold < b.cost * 2 ? 0.01 : -0.12;
    for (const x of us) for (const y of us) { if (x === y || !b.canMerge(x, y)) continue; const rest = us.filter((u) => u !== x && u !== y), keep = b.inherit(x, y, x.star + 1).keep; let e = 0, q = 0; for (const o of b.odds(x, y).slice(0, 6)) { e += o.p * this.worth([...rest, { id: o.id, star: x.star + 1, palja: keep }]); q += o.p; } const v = e / q / now - 1 + b.jackpotChance(y) * 0.05; if (v > k) { k = v; best = [x, y]; } } return best;
  }
  /** 나쁜 날씨가 걸린 칸에서는 비키고, 도깨비불에는 센 사람을 세운다. */
  private dodge(b: Battle): boolean {
    const h = b.haz; if (!h || !h.cells.length || (h.id === 'icicle' && h.warn <= 0)) return false; const at = (u: Unit): boolean => h.cells.includes(u.row * 7 + u.col), rank = [...b.units].sort((p, q) => b.power(q) - b.power(p));
    if (h.id === 'wisp') { for (const i of h.cells) { const c = i % 7, r = Math.floor(i / 7), o = b.at(c, r), u = rank.find((x) => !at(x) && (x.def.kind !== 'slash' || r === 2)); if (u && b.isOpen(c, r) && (!o || b.power(o) < b.power(u) * 0.6)) return b.do({ k: 'move', a: u.uid, c, r }); } return false; }
    for (const u of rank.slice(0, 6)) { if (!at(u)) continue; for (let i = 0; i < 21; i++) { const c = i % 7, r = Math.floor(i / 7); if (!b.isOpen(c, r) || h.cells.includes(i) || (u.def.kind === 'slash' && r !== u.row)) continue; const o = b.at(c, r); if (!o || b.power(o) < b.power(u) * 0.5) return b.do({ k: 'move', a: u.uid, c, r }); } } return false;
  }
  /** 특별한 칸에 가장 센 사람을 세운다. */
  private useTiles(b: Battle): boolean {
    const rank = [...b.units].sort((p, q) => b.power(q) - b.power(p)); const taken = new Set<Unit>();
    for (const kind of ['power', 'wind', 'lookout', 'focus'] as const) for (let i = 0; i < 21; i++) { if (b.tileKind[i] !== kind) continue; const c = i % 7, r = Math.floor(i / 7); if (!b.isOpen(c, r) || (b.haz && b.haz.id !== 'wisp' && b.haz.cells.includes(i))) continue; const u = rank.find((x) => !taken.has(x) && (x.def.kind !== 'slash' || r === 2 || (r === 1 && x.def.range > 3.5)) && !(kind === 'focus' && x.def.role === 'blade')); if (!u) continue; taken.add(u); if (u.col !== c || u.row !== r) return b.do({ k: 'move', a: u.uid, c, r }); }
    return false;
  }
  private arrange(b: Battle): void {
    for (const u of b.units) { const melee = u.def.kind === 'slash', want = melee ? 2 : 0; if (u.row === want) continue; if (melee && u.row === 1) continue; for (const c of [3, 2, 4, 1, 5, 0, 6]) { const o = b.at(c, want); if (!b.isOpen(c, want)) continue; if (this.o.tiles && (b.tileKind[want * 7 + c] || b.tileKind[u.row * 7 + u.col])) continue; if (!o || (o.def.kind === 'slash') !== melee) { b.do({ k: 'move', a: u.uid, c, r: want }); return; } } }
  }
  private pick(b: Battle): void {
    const p = b.pending[0]; if (p.k === 'relic') { b.do({ k: 'choose', i: 0, o: 0 }); return; }
    if (p.k === 'pick') { const id = b.wish && p.opts.includes(b.wish) ? b.wish : p.opts[0]; b.do({ k: 'choose', i: 0, o: p.opts.indexOf(id) }); return; }
    const u = p.uid ? b.unit(p.uid) : [...b.units].sort((x, y) => y.star - x.star)[0]; if (!u) { b.do({ k: 'choose', i: 0, o: -1 }); return; }
    let o = 0, k = -1; p.opts.forEach((id, i) => { let v = 0; if (u.palja.some((h) => h.id === id && h.lv < 3)) v += 5; if (u.palja.some((h) => fusionOf(h.id, id))) v += 4; if (['strong', 'hasty', 'twin', 'lucky', 'nosy', 'loyal'].includes(PALJA[id].id)) v += 2; if (v > k) { k = v; o = i; } }); b.do({ k: 'choose', i: 0, o: this.o.palja ? o : 0, uid: u.uid });
  }
}
