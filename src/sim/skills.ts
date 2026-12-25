import type { Skill } from '../data/skills';
import type { Battle } from './battle';
import { LANES, WALL, laneOf, laneX } from './field';
import type { Enemy, Unit } from './types';

const inRange = (b: Battle, u: Unit): Enemy[] => b.enemies.filter((e) => b.inRange(u, e));
/** 가장 많이 맞는 곳을 찾는다. 근접 용병도 기술은 조금 멀리 던진다. */
function cluster(b: Battle, u: Unit, r: number): { x: number; z: number } | null {
  let t = inRange(b, u); if (!t.length) t = b.enemies.filter((e) => b.targetable(e) && e.z < u.z + 6.5 && Math.abs(e.x - u.x) < 5); let best: Enemy | null = null, k = 0;
  for (const e of t.slice(0, 40)) { let n = e.boss ? 3 : e.elite ? 1.5 : 0; for (const o of b.enemies) if (!o.dead && Math.hypot(o.x - e.x, o.z - e.z) < r + o.r) n++; if (n > k) { k = n; best = e; } }
  return best && { x: best.x, z: best.z };
}
const strongest = (b: Battle, u: Unit): Enemy | null => inRange(b, u).sort((x, y) => y.hp - x.hp)[0] ?? null;
/** 기술에 맞은 적 하나에게 피해와 딸린 효과를 준다. */
export function strike(b: Battle, u: Unit, s: Skill, e: Enemy, mult = s.mult): void {
  if (e.dead) return; if (s.strip && e.shield > 0) { e.shield = 0; b.ev.push({ t: 'unshield', x: e.x, z: e.z }); }
  if (s.vuln) { e.vuln = Math.max(e.vuln, s.vuln); e.vulnT = 6; } if (s.mark) { e.mark = Math.max(e.mark, s.mark); e.markT = 8; }
  let m = mult; if (e.boss || e.elite) m *= s.boss; if (s.low && e.hp < e.max * 0.5) m *= 1 + s.low;
  if (m > 0) b.hit(u, e, m, { el: s.el, skill: true }); if (e.dead) return;
  if (s.exec && !e.boss && !e.elite && e.hp < e.max * s.exec) { b.ev.push({ t: 'exec', x: e.x, z: e.z }); b.damage(u, e, e.hp + 1, { dot: true, final: true }); return; }
  if (s.push) b.push(e, s.push); if (s.stun) b.stun(e, s.stun, s.el === 'ice'); if (s.chill) b.applyChill(u, e, s.chill, 3, 0);
}
function blast(b: Battle, u: Unit, s: Skill, x: number, z: number, r: number, mult = s.mult): void { const R = r * (1 + u.s.area); for (const e of [...b.enemies]) if (!e.dead && !e.burrow && Math.hypot(e.x - x, e.z - z) < R + e.r) strike(b, u, s, e, mult); if (s.el === 'fire') b.heatAt(x, z, R); b.ev.push({ t: 'fx', id: s.fx, x, z, r: R, uid: u.uid }); }
function line(b: Battle, u: Unit, s: Skill, tx: number, tz: number, mult: number): void {
  const dx = tx - u.x, dz = tz - u.z, L = Math.hypot(dx, dz) || 1, reach = u.def.kind === 'slash' || u.def.kind === 'thrust' ? 7.5 : 14, half = Math.max(0.35, s.r) * (1 + u.s.area);
  for (const e of [...b.enemies]) { if (!b.targetable(e)) continue; const p = ((e.x - u.x) * dx + (e.z - u.z) * dz) / L, q = Math.abs((e.x - u.x) * dz - (e.z - u.z) * dx) / L; if (p > 0 && p < reach + e.r && q < half + e.r) strike(b, u, s, e, mult); }
  if (s.el === 'fire') for (let k = 2; k < reach; k += 2) b.heatAt(u.x + (dx / L) * k, u.z + (dz / L) * k, half);
  b.ev.push({ t: 'fx', id: s.fx === 'beam' ? 'beam' : 'line', x: u.x, z: u.z, x2: u.x + (dx / L) * reach, z2: u.z + (dz / L) * reach, r: half, uid: u.uid, el: s.el });
}
/** 기술을 한 번 쓴다. 쓸 만한 상대가 없으면 false를 돌려주고 충전된 채로 기다린다. */
function once(b: Battle, u: Unit, s: Skill): boolean {
  const n = Math.round(s.n + (s.kin ? s.kin * b.units.filter((x) => x.def.origin === 'dead').length : 0)), live = (): boolean => b.units.includes(u), rnd = (): Enemy | null => { const t = inRange(b, u); return t.length ? b.rngs.fight.pick(t) : null; };
  switch (s.to) {
    case 'near': { const t = b.enemies.filter((e) => b.targetable(e) && e.z < WALL + 2.9 * (1 + u.s.area * 0.5) * (s.r || 1)); if (t.length < 2 && !t.some((e) => e.boss || e.elite || e.atWall)) return false; for (const e of t) strike(b, u, s, e); b.ev.push({ t: 'fx', id: s.fx, x: 0, z: WALL, r: 4.4, uid: u.uid }); return true; }
    case 'spin': { const R = u.range * (s.r || 1), t = b.enemies.filter((e) => b.targetable(e) && Math.hypot(e.x - u.x, e.z - u.z) < R + e.r); if (!t.length) return false; for (const e of t) strike(b, u, s, e); b.ev.push({ t: 'fx', id: s.fx, x: u.x, z: u.z, r: R, uid: u.uid }); return true; }
    case 'line': { const e = b.find(u); if (!e) return false; line(b, u, s, e.x, e.z + 0.01, s.mult); for (let i = 1; i < n; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2); line(b, u, s, e.x + k * 1.7, e.z + 0.01, s.mult * 0.7); } return true; }
    case 'cluster': { const c = cluster(b, u, s.r); if (!c) return false; b.ev.push({ t: 'throw', id: s.fx, x: u.x, z: u.z, x2: c.x, z2: c.z, uid: u.uid }); b.after(0.22, () => { if (live()) blast(b, u, s, c.x, c.z, s.r); }); return true; }
    case 'rain': { if (!rnd()) return false; for (let i = 0; i < n; i++) b.after(0.15 + i * 0.13, () => { const e = live() ? rnd() : null; if (e) blast(b, u, s, e.x, e.z, s.r); }); return true; }
    case 'single': { const e = strongest(b, u); if (!e) return false; b.ev.push(u.def.kind === 'slash' || u.def.kind === 'thrust' ? { t: 'fx', id: s.fx, x: e.x, z: e.z, r: 1, uid: u.uid } : { t: 'snipe', id: s.fx, x: u.x, z: u.z, x2: e.x, z2: e.z, uid: u.uid }); strike(b, u, s, e); return true; }
    case 'flurry': { const e = b.find(u); if (!e) return false; for (let i = 0; i < n; i++) b.after(i * 0.07, () => { const t = !live() ? null : e.dead ? b.find(u) : e; if (t) { strike(b, u, s, t); b.ev.push({ t: 'fx', id: s.fx, x: t.x, z: t.z, r: 0.5, uid: u.uid }); } }); return true; }
    case 'cut': { if (!inRange(b, u).length) return false; for (let i = 0; i < n; i++) b.after(i * 0.08, () => { const t = b.enemies.filter((e) => b.targetable(e) && e.z < WALL + 7); if (!t.length || !live()) return; const e = b.rngs.fight.pick(t); if (s.r) blast(b, u, s, e.x, e.z, s.r); else { strike(b, u, s, e); b.ev.push({ t: 'fx', id: s.fx, x: e.x, z: e.z, r: 0.7, uid: u.uid }); } }); return true; }
    case 'chain': { const e = b.find(u); if (!e) return false; const seen = new Set<number>(); let p: Enemy = e, x = u.x, z = u.z; for (let i = 0; i < n; i++) { b.ev.push({ t: 'bolt', x, z, x2: p.x, z2: p.z, big: !i }); seen.add(p.id); strike(b, u, s, p, s.mult * (i ? 0.8 : 1) * b.mods.shockMul); x = p.x; z = p.z; let q: Enemy | null = null, d = 3; for (const o of b.enemies) if (!seen.has(o.id) && b.targetable(o)) { const k = Math.hypot(o.x - x, o.z - z); if (k < d) { d = k; q = o; } } if (!q) break; p = q; } return true; }
    case 'shots': { if (!rnd()) return false; const kind = u.def.kind === 'slash' || u.def.kind === 'thrust' || u.def.kind === 'chain' ? 'dart' : u.def.kind; for (let i = 0; i < n; i++) b.after(i * 0.05, () => { const e = live() ? rnd() : null; if (e) b.shoot(u, e, s.mult, kind, { el: s.el, splash: s.r, skill: s }); }); return true; }
    case 'field': { const c = cluster(b, u, s.r); if (!c) return false; b.zone({ x: c.x, z: c.z, r: s.r * (1 + u.s.area), dur: s.dur + b.mods.fieldDur, mult: s.mult, u, el: s.el, chill: s.chill, vuln: s.vuln, fx: s.fx }); if (s.stun) for (const e of b.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.z - c.z) < s.r + e.r) b.stun(e, s.stun, s.el === 'ice'); return true; }
    case 'pull': { const c = cluster(b, u, s.r); if (!c) return false; const R = s.r * (1 + u.s.area); for (const e of b.enemies) { if (e.dead || e.burrow || e.boss || e.def.traits.includes('siege') || e.affix.includes('anchor') || Math.hypot(e.x - c.x, e.z - c.z) > R + e.r) continue; const k = e.elite ? 0.5 : 0.85; e.lane = laneOf(e.x + (c.x - e.x) * k); e.x += (c.x - e.x) * k; e.z = Math.max(e.z, e.z + (c.z - e.z) * k); e.atWall = false; } blast(b, u, s, c.x, c.z, s.r); return true; }
    case 'raise': { const t = b.enemies.filter((e) => !e.dead && e.z < 14); if (!t.length) return false; const lead = [...t].sort((p, q) => p.z - q.z)[0], k = n + b.mods.raiseN, z0 = Math.max(WALL + 1.6, Math.min(8, lead.z - 1.2)); for (let i = 0; i < k; i++) b.enlist(u, Math.max(0, Math.min(LANES - 1, lead.lane + Math.round((i - (k - 1) / 2) * 2))), z0 + (i % 2) * 0.35, s.dur, s.mult); b.ev.push({ t: 'fx', id: s.fx, x: laneX(lead.lane), z: z0, r: 1.6, uid: u.uid }); return true; }
    case 'self': { if (!b.enemies.length) return false; if (s.gold || s.haste || s.rally || s.charge) return true; return s.heal ? b.wall < b.wallMax * 0.97 || !!s.shield || !!s.cleanse : s.shield ? b.enemies.some((e) => e.atWall) : s.adj ? b.units.some((o) => o !== u && Math.abs(o.col - u.col) <= 1 && Math.abs(o.row - u.row) <= 1 && o.id !== u.id) : true; }
  }
}
/** 부대 전체에 걸리는 부분. 기술을 한 번 쓸 때 한 번만 준다. */
function around(b: Battle, u: Unit, s: Skill): void {
  const k = 1 + u.s.skill * 0.5, power = 1 + 0.08 * (u.star - 1), dur = s.to === 'field' || s.to === 'raise' || !s.dur ? 6 : s.dur;
  if (s.heal) { const v = b.wallMax * s.heal * power * k, over = v - (b.wallMax - b.wall); b.heal(v); if (over > 0 && s.to === 'self') b.barrier(over * 0.6, 7, 0); }
  if (s.shield) b.barrier(b.wallMax * s.shield * power * k, 8, s.burst * u.atk * (1 + u.s.skill)); if (s.gold) b.earn(s.gold + s.star * (u.star - 1), u.x, u.z);
  if (s.charge) for (const o of b.units) if (o !== u && o.id !== u.id) b.charge(o, s.charge); if (s.adj) for (const o of b.units) if (o !== u && Math.abs(o.col - u.col) <= 1 && Math.abs(o.row - u.row) <= 1 && o.id !== u.id) b.charge(o, s.adj * power);
  if (s.haste) { b.haste = Math.max(b.haste, dur); b.hasteV = Math.max(b.hasteV, s.haste * power); } if (s.rally) { b.rally = Math.max(b.rally, dur); b.rallyV = Math.max(b.rallyV, s.rally * power); }
  if (s.cleanse) for (const o of b.units) { o.stun = o.seize = o.mute = o.sick = 0; } if (s.blood) b.hurtWall(b.wallMax * s.blood, undefined, true);
  if (s.to === 'self') b.ev.push({ t: 'fx', id: s.fx, x: u.x, z: u.z, r: s.adj ? 1.6 : 4, uid: u.uid }); if (s.haste || s.rally) b.touch();
}
export function castSkill(b: Battle, u: Unit): boolean {
  const s = u.skill; if (!once(b, u, s)) return false; around(b, u, s);
  for (let i = 1; i < s.times; i++) b.after(0.35 * i, () => { if (b.units.includes(u)) once(b, u, s); });
  if (u.def.role === 'mage' && b.bond('mage') >= 3 && b.rngs.fight.chance(b.recast)) b.after(0.45, () => { if (b.units.includes(u) && once(b, u, s)) b.ev.push({ t: 'recast', x: u.x, z: u.z, uid: u.uid }); });
  return true;
}
