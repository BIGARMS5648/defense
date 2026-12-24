import type { Battle, Enemy, Unit } from './battle';
import { WALL } from './battle';

const pickN = (b: Battle, u: Unit, n: number): Enemy[] => { const t = b.enemies.filter((e) => b.inRange(u, e)); if (!t.length) return []; return Array.from({ length: n }, () => b.rngs.fight.pick(t)); };
/** 가장 많이 맞는 곳을 찾는다. */
function cluster(b: Battle, u: Unit, r: number): { x: number; z: number; e: Enemy } | null {
  let best: Enemy | null = null, k = 0; const t = b.enemies.filter((e) => b.inRange(u, e));
  for (const e of t.slice(0, 40)) { let n = e.boss ? 3 : e.elite ? 1.5 : 0; for (const o of b.enemies) if (!o.dead && Math.hypot(o.x - e.x, o.z - e.z) < r + o.r) n++; if (n > k) { k = n; best = e; } } return best ? { x: best.x, z: best.z, e: best } : null;
}
const strongest = (b: Battle, u: Unit): Enemy | null => b.enemies.filter((e) => b.inRange(u, e)).sort((x, y) => y.hp - x.hp)[0] ?? null;
function lineHit(b: Battle, u: Unit, tx: number, tz: number, half: number, mult: number, boss = 1): void {
  const dx = tx - u.x, dz = tz - u.z, L = Math.hypot(dx, dz) || 1;
  for (const e of [...b.enemies]) { if (!b.targetable(e)) continue; const p = ((e.x - u.x) * dx + (e.z - u.z) * dz) / L, q = Math.abs((e.x - u.x) * dz - (e.z - u.z) * dx) / L; if (p > 0 && q < half + e.r) b.hit(u, e, mult * (e.boss ? boss : 1), { skill: true }); }
  b.ev.push({ t: 'fx', id: 'line', x: u.x, z: u.z, x2: u.x + (dx / L) * 13, z2: u.z + (dz / L) * 13, r: half, uid: u.uid });
}
const fx = (b: Battle, id: string, x: number, z: number, r: number, uid?: number): void => { b.ev.push({ t: 'fx', id, x, z, r, uid }); };

/** 스킬을 쓴다. 지금 쓸 만한 상대가 없으면 false를 돌려주고 충전된 채로 기다린다. */
export function castSkill(b: Battle, u: Unit): boolean {
  const s = u.star, near = b.enemies.filter((e) => b.targetable(e) && e.z < WALL + 2.9);
  switch (u.id) {
    case 'gatekeeper': if (near.length < 2 && !near.some((e) => e.boss || e.elite || e.atWall)) return false; for (const e of near) { b.hit(u, e, 2.6, { skill: true }); if (!e.dead) { b.push(e, 2.3); if (u.awk) b.stun(e, 1.2); } } fx(b, 'push', u.x, WALL, 3.4, u.uid); return true;
    case 'swordmaster': { const t = b.enemies.filter((e) => b.inRange(u, e)); if (!t.length) return false; const spin = (): void => { for (const e of [...b.enemies]) if (b.inRange(u, e)) b.hit(u, e, 3, { skill: true }); fx(b, 'spin', u.x, u.z, u.range, u.uid); }; spin(); if (u.awk) b.after(0.3, spin); return true; }
    case 'arbalist': { const e = b.find(u); if (!e) return false; lineHit(b, u, e.x, e.z, 0.42, 3.6); if (u.awk) for (const k of [-1, 1]) lineHit(b, u, e.x + k * 1.6, e.z, 0.36, 2.6); return true; }
    case 'chef': if (!b.enemies.length) return false; b.haste = 6; b.hasteV = Math.max(b.hasteV, 0.32 + 0.06 * s); if (u.awk) b.hasteAtk = 0.15; fx(b, 'rally', 0, 1, 4, u.uid); b.recompute(); return true;
    case 'axeman': { const n = u.awk ? 2 : 1; let c = cluster(b, u, 1.4); if (!c) { const far = b.enemies.find((e) => b.targetable(e) && e.z < u.z + 6.5); if (!far) return false; c = { x: far.x, z: far.z, e: far }; } for (let i = 0; i < n; i++) { const { x, z } = c; b.after(0.25 + i * 0.3, () => { b.area(u, x, z, 1.45, 4.6, { skill: true }); fx(b, 'axe', x, z, 1.45, u.uid); }); } b.ev.push({ t: 'throw', id: 'axe', x: u.x, z: u.z, x2: c.x, z2: c.z }); return true; }
    case 'bandit_boss': if (!near.length) return false; for (const e of near) { b.hit(u, e, 1.6, { skill: true }); if (!e.dead) { b.stun(e, 1.5 + 0.12 * s); if (u.awk) { e.vuln = Math.max(e.vuln, 0.2); e.vulnT = 4; } } } fx(b, 'roar', u.x, u.z + 1, 3.2, u.uid); return true;
    case 'pickpocket': { const e = b.find(u); if (!e) return false; for (let i = 0; i < 8; i++) b.after(i * 0.07, () => { const t = e.dead ? b.find(u) : e; if (t) { b.hit(u, t, 0.85, { skill: true }); b.ev.push({ t: 'slash', x: u.x, z: u.z, x2: t.x, z2: t.z, uid: u.uid, r: 0.4 }); } }); b.earn((1.5 + s * 0.8) * (u.awk ? 2 : 1), u.x, u.z); return true; }
    case 'bomber': { const t = pickN(b, u, u.awk ? 7 : 4); if (!t.length) return false; t.forEach((e, i) => b.after(i * 0.09, () => { b.shoot(u, e, 2.2, 'bomb', { splash: 1.1, skill: true }); })); return true; }
    case 'panda': { if (!b.enemies.length) return false; const v = b.wallMax * (0.03 + 0.012 * s) * (1 + u.s.skill * 0.5), over = v - (b.wallMax - b.wall); if (b.wall < b.wallMax) b.heal(v); if (over > 0) b.guard(over, 7, 0); if (u.awk) for (const e of near) { e.chill = Math.max(e.chill, 0.4); e.chillT = 3; } fx(b, 'heal', u.x, u.z, 1.6, u.uid); return true; }
    case 'penguin': { const c = cluster(b, u, 2); if (!c) return false; b.area(u, c.x, c.z, 2, 1.7, { el: 'ice', stun: 1.5 + 0.1 * s + (u.awk ? 1 : 0), skill: true }); fx(b, 'ice', c.x, c.z, 2 * (1 + u.s.area), u.uid); return true; }
    case 'bee': { const t = pickN(b, u, u.awk ? 10 : 6); if (!t.length) return false; t.forEach((e, i) => b.after(i * 0.05, () => b.shoot(u, e, 1.25, 'dart', { el: 'poison', skill: true }))); return true; }
    case 'pig': b.earn((3 + s * 1.9) * (u.awk ? 1.5 : 1), u.x, u.z); fx(b, 'coins', u.x, u.z, 1, u.uid); return true;
    case 'bone_guard': if (!near.some((e) => e.atWall)) return false; b.guard(b.wallMax * (0.09 + 0.03 * s) * (1 + u.s.skill * 0.5), 8, u.awk ? u.atk * 4 : 0); fx(b, 'shield', 0, WALL, 4, u.uid); return true;
    case 'bone_blade': case 'bone_king': { const king = u.id === 'bone_king', n = king ? 12 : u.awk ? 8 : 5; if (!b.enemies.some((e) => b.inRange(u, e))) return false; for (let i = 0; i < n; i++) b.after(i * 0.08, () => { const t = b.enemies.filter((e) => b.targetable(e) && e.z < WALL + (king ? 8 : 4.5)); if (!t.length) return; const e = b.rngs.fight.pick(t); fx(b, 'cut', e.x, e.z, king ? 1.2 : 0.7, u.uid); if (king) b.area(u, e.x, e.z, 1, 2.4, { skill: true }); else b.hit(u, e, 2.1, { skill: true }); }); return true; }
    case 'bone_mage': { const c = cluster(b, u, 2.2); if (!c) return false; b.area(u, c.x, c.z, 2.2, 1.6, { skill: true, vuln: u.awk ? 0.4 : 0.25 }); fx(b, 'curse', c.x, c.z, 2.2 * (1 + u.s.area), u.uid); return true; }
    case 'bone_archer': { const n = b.units.filter((x) => x.def.origin === 'bone').length, t = pickN(b, u, 4 + n * (u.awk ? 3 : 1)); if (!t.length) return false; t.forEach((e, i) => b.after(i * 0.05, () => b.shoot(u, e, 1.3, 'arrow', { skill: true }))); return true; }
    case 'debt_knight': { const e = strongest(b, u); if (!e) return false; const k = 1 + Math.min(1.6, b.gold / 110) * (u.awk ? 2 : 1); fx(b, 'smash', e.x, e.z, 1.1, u.uid); b.hit(u, e, 6.6 * k, { skill: true }); return true; }
    case 'gambler': { const c = cluster(b, u, 1.3); if (!c) return false; let total = 0; for (let i = 0; i < 5; i++) { const d = u.awk ? 3 + b.rngs.fight.int(4) : 1 + b.rngs.fight.int(6); total += d; b.ev.push({ t: 'dice', n: d, x: u.x, z: u.z, uid: u.uid }); if (d < 6) break; } b.area(u, c.x, c.z, 1.3, 1.25 * total, { skill: true }); fx(b, 'dice', c.x, c.z, 1.3, u.uid); return true; }
    case 'pawnbroker': { const e = strongest(b, u); if (!e) return false; b.ev.push({ t: 'snipe', x: u.x, z: u.z, x2: e.x, z2: e.z }); if (u.awk && !e.boss && !e.elite && e.hp < e.max * 0.25) b.damage(u, e, e.hp + 1, { dot: true }); else b.hit(u, e, 7.5, { skill: true }); if (e.dead) b.earn(4 + s, e.x, e.z); return true; }
    case 'loanshark': { const r = u.awk ? 3 : 1.8, c = cluster(b, u, r); if (!c) return false; for (const e of b.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.z - c.z) < r + e.r) { e.tag = 8; e.tagV = 0.16 + 0.02 * s; } b.area(u, c.x, c.z, r, 1.4, { skill: true }); fx(b, 'tag', c.x, c.z, r, u.uid); return true; }
    case 'pyro': { const c = cluster(b, u, 1.7); if (!c) return false; for (let i = 0; i < (u.awk ? 2 : 1); i++) b.after(0.15 + i * 0.6, () => { b.area(u, c.x, c.z, 1.7, 3.8, { el: 'fire', skill: true }); fx(b, 'fire', c.x, c.z, 1.7 * (1 + u.s.area), u.uid); }); return true; }
    case 'volt': { const e = b.find(u); if (!e) return false; b.ev.push({ t: 'bolt', x: u.x, z: u.z, x2: e.x, z2: e.z, big: true }); b.hit(u, e, 3.2, { el: 'volt', skill: true }); b.arc(u, e, u.atk * 2.5 * (1 + u.s.skill), u.awk ? 12 : 7); return true; }
    case 'rune': { const e = b.find(u); if (!e) return false; lineHit(b, u, e.x, e.z + 0.01, u.awk ? 1.3 : 0.65, 3.4); return true; }
    case 'tutor': { let n = 0; for (const o of b.units) if (o !== u && Math.abs(o.col - u.col) <= 1 && Math.abs(o.row - u.row) <= 1 && o.id !== 'tutor') { o.skillT = Math.min(o.skillCd, o.skillT + (3.4 + 0.5 * s) * (u.awk ? 1.5 : 1)); n++; } if (!n) return false; fx(b, 'study', u.x, u.z, 1.6, u.uid); return true; }
    case 'hero': { const e = strongest(b, u) ?? b.enemies.find((x) => b.targetable(x)); if (!e) return false; lineHit(b, u, e.x, e.z, 1.1, 7, 2); return true; }
    case 'golden_chicken': { const c = cluster(b, u, 1.8); if (!c) return false; b.after(0.3, () => { b.area(u, c.x, c.z, 1.8, 5.5, { skill: true }); fx(b, 'egg', c.x, c.z, 1.8, u.uid); }); b.earn(5 + s, u.x, u.z); return true; }
    case 'deer': if (!b.enemies.length) return false; b.rally = 6; b.rallyV = 0.35; b.heal(b.wallMax * 0.04); fx(b, 'rally', 0, 1, 4, u.uid); b.recompute(); return true;
    case 'baby_drake': { const t = pickN(b, u, 3); if (!t.length) return false; t.forEach((e, i) => b.after(0.2 + i * 0.22, () => { b.area(u, e.x, e.z, 1.5, 3.6, { el: 'fire', skill: true }); fx(b, 'fire', e.x, e.z, 1.5, u.uid); })); return true; }
    case 'landlord': { const t = b.enemies.filter((e) => b.inRange(u, e)); if (!t.length) return false; let k = 0; for (const e of t.slice(0, 25)) { if (k < 5 && !e.boss && !e.elite && e.hp < e.max * 0.35) { k++; b.ev.push({ t: 'exec', x: e.x, z: e.z }); b.damage(u, e, e.hp + 1, { dot: true }); } else b.hit(u, e, 2.6, { skill: true }); } fx(b, 'evict', u.x, 7, 4, u.uid); return true; }
  }
  return false;
}
