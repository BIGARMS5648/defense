import { PALJA, fusionOf } from '../data/palja';
import type { Battle, Unit } from './battle';
import { WALL } from './battle';

/** 난이도를 재는 자동 플레이어. skill 1은 능숙한 사람, 0은 손 가는 대로 하는 사람을 흉내 낸다. */
export class Bot {
  private wait = 0;
  constructor(readonly skill = 1) {}
  think(b: Battle): void {
    if (--this.wait > 0) return; this.wait = this.skill > 0.5 ? 9 : 26; const r = b.rngs.spawn; void r;
    while (b.pending.length) this.pick(b);
    for (const u of b.units) if (u.seize > 0) { b.do({ k: 'peel', a: u.uid }); return; }
    for (let i = 0; i < b.conf.kings.length; i++) if (b.kingCd[i] <= 0) { const near = b.enemies.filter((e) => e.z < WALL + 5); if (near.length > 7 || near.some((e) => e.boss || e.elite) || (b.conf.kings[i] === 'patch' && b.wall < b.wallMax * 0.7)) { const c = near.sort((p, q) => q.hp - p.hp)[0]; const id = b.conf.kings[i]; if (id !== 'reroll' && id !== 'copy' && c) b.do({ k: 'king', i, x: c.x, z: c.z }); } }
    if (!b.wish) { const n = new Map<string, number>(); for (const u of b.units) n.set(u.id, (n.get(u.id) ?? 0) + u.star); const t = [...n].filter(([id]) => b.conf.deck.some((d) => d.id === id)).sort((x, y) => y[1] - x[1])[0]; if (t) b.do({ k: 'wish', id: t[0] }); }
    const m = this.pair(b); if (m && b.units.length > 4) { b.do({ k: 'merge', a: m[0].uid, b: m[1].uid }); return; }
    if (b.gold >= b.cost && b.freeCell()) { b.do({ k: 'summon' }); return; }
    if (!b.freeCell() && b.unlockCost && b.gold >= b.unlockCost + 5) for (let i = 0; i < 21; i++) if (!b.open[i]) { b.do({ k: 'unlock', c: i % 7, r: Math.floor(i / 7) }); return; }
    if (this.skill > 0.5) this.arrange(b);
    if (this.skill > 0.8 && b.spawned && !b.enemies.length && b.wave >= 0 && b.nextIn > 1) b.do({ k: 'call' });
  }
  private pair(b: Battle): [Unit, Unit] | null {
    let best: [Unit, Unit] | null = null, k = -1; const us = b.units;
    for (const x of us) for (const y of us) { if (x === y || !b.canMerge(x, y)) continue; let v = 20 - x.star * 2; if (this.skill > 0.5) { if (x.id === y.id) v += 3; const h = b.inherit(x, y, x.star + 1); v += h.fused.length * 6 + h.up.length * 3 - h.lost.length * 2; } if (v > k) { k = v; best = [x, y]; } } return best;
  }
  private arrange(b: Battle): void {
    for (const u of b.units) { const melee = u.def.kind === 'slash', want = melee ? 2 : 0; if (u.row === want) continue; if (melee && u.row === 1) continue; for (const c of [3, 2, 4, 1, 5, 0, 6]) { const o = b.at(c, want); if (!b.isOpen(c, want)) continue; if (!o || (o.def.kind === 'slash') !== melee) { b.do({ k: 'move', a: u.uid, c, r: want }); return; } } }
  }
  private pick(b: Battle): void {
    const p = b.pending[0]; if (p.k === 'relic') { b.do({ k: 'choose', i: 0, o: 0 }); return; }
    if (p.k === 'pick') { const id = b.wish && p.opts.includes(b.wish) ? b.wish : p.opts[0]; b.do({ k: 'choose', i: 0, o: p.opts.indexOf(id) }); return; }
    const u = p.uid ? b.unit(p.uid) : [...b.units].sort((x, y) => y.star - x.star)[0]; if (!u) { b.do({ k: 'choose', i: 0, o: -1 }); return; }
    let o = 0, k = -1; p.opts.forEach((id, i) => { let v = 0; if (u.palja.some((h) => h.id === id && h.lv < 3)) v += 5; if (u.palja.some((h) => fusionOf(h.id, id))) v += 4; if (['strong', 'hasty', 'twin', 'lucky', 'nosy', 'loyal'].includes(PALJA[id].id)) v += 2; if (v > k) { k = v; o = i; } }); b.do({ k: 'choose', i: 0, o: this.skill > 0.5 ? o : 0, uid: u.uid });
  }
}
