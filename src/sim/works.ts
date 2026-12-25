import { SITES, WORK, WORK_COST, type WorkId } from '../data/works';
import type { Battle } from './battle';
import { DT, unitX } from './field';
import type { Work } from './types';

export const workCost = (b: Battle, lv: number): number => Math.round((WORK_COST[lv] ?? 0) * b.mods.workCost);
export function build(b: Battle, i: number, id: WorkId): boolean {
  if (!SITES[i] || b.works[i] || !WORK[id] || (b.conf.works && !b.conf.works.includes(id)) || b.works.some((w) => w?.id === id)) return false; const c = workCost(b, 0); if (b.gold < c) return false;
  b.gold -= c; put(b, i, id, 1, c); b.count.built++; return true;
}
export function put(b: Battle, i: number, id: WorkId, lv: number, spent: number): void { const [x, z] = SITES[i]; b.works[i] = { id, lv, site: i, x, z, cd: 1, down: 0, at: b.time, spent }; tally(b); b.ev.push({ t: 'work', id, x, z, n: lv }); b.touch(); }
const tally = (b: Battle): void => { b.count.works = Math.max(b.count.works, b.works.reduce((n, w) => n + (w?.lv ?? 0), 0)); };
export function raise(b: Battle, i: number, free = false): boolean { const w = b.works[i]; if (!w || w.lv >= 3) return false; const c = free ? 0 : workCost(b, w.lv); if (b.gold < c) return false; b.gold -= c; w.lv++; w.spent += c; w.at = b.time; tally(b); b.ev.push({ t: 'work', id: w.id, x: w.x, z: w.z, n: w.lv }); b.touch(); return true; }
export function raze(b: Battle, i: number): boolean { const w = b.works[i]; if (!w) return false; b.works[i] = null; b.earn(Math.floor(w.spent * 0.5), w.x, w.z); b.ev.push({ t: 'raze', x: w.x, z: w.z }); b.touch(); return true; }
export const workR = (b: Battle, w: Work): number => WORK[w.id].r * b.mods.workArea;
const near = (b: Battle, w: Work, r: number): Battle['enemies'] => b.enemies.filter((e) => !e.dead && !e.burrow && Math.hypot(e.x - w.x, e.z - w.z) < r + e.r);
/** 봉화가 밝히는 열인가 */
export const litCol = (b: Battle, col: number): Work | null => b.works.find((w): w is Work => !!w && w.id === 'beacon' && w.down <= 0 && Math.abs(unitX(col) - w.x) <= 2.01) ?? null;
/** 진혼비 곁이면 죽은 것이 다시 일어나지 못한다. */
export const hallowed = (b: Battle, x: number, z: number): Work | null => b.works.find((w): w is Work => !!w && w.id === 'requiem' && w.down <= 0 && Math.hypot(w.x - x, w.z - z) < workR(b, w)) ?? null;
export function ignite(b: Battle, w: Work): void {
  if (w.id !== 'oil' || w.cd > 0 || w.down > 0) return; w.cd = 9; w.at = b.time; const r = workR(b, w) * 1.35;
  b.area(null, w.x, w.z, r, 0, { flat: b.top() * 5 * (WORK.oil.v[w.lv - 1] / 100) * b.mods.workDmg, el: 'fire', burn: true }); b.ev.push({ t: 'fx', id: 'blaze', x: w.x, z: w.z, r, big: true });
}
export function worksStep(b: Battle): void {
  for (const w of b.works) {
    if (!w) continue; if (w.down > 0) { w.down -= DT; if (w.down <= 0) { b.touch(); b.ev.push({ t: 'work', id: w.id, x: w.x, z: w.z, n: w.lv }); } continue; }
    const d = WORK[w.id], r = workR(b, w), v = d.v[w.lv - 1]; w.cd -= DT;
    if (w.id === 'beacon') { if (b.tick % 6 === 0) for (const e of near(b, w, r)) { e.lit = true; if (e.hidden) { e.hidden = false; b.ev.push({ t: 'reveal', x: e.x, z: e.z }); } } continue; }
    if (w.id === 'requiem') continue;
    if (w.id === 'oil') { if (w.cd <= 0 && b.tick % 5 === 0 && near(b, w, r * 0.8).some((e) => e.burnT > 0)) ignite(b, w); continue; }
    if (w.cd > 0) continue;
    if (w.id === 'thorns') { w.cd = 0.5; for (const e of near(b, w, r)) { if (e.def.traits.includes('fly') || e.boss?.fly) continue; e.snare = Math.max(e.snare, (v / 100) * (e.boss ? 0.5 : 1)); e.snareT = 0.7; b.damage(null, e, b.top() * (0.05 + 0.04 * w.lv) * b.mods.workDmg, { dot: true }); } continue; }
    if (w.id === 'ballista') {
      const t = near(b, w, r).filter((e) => b.targetable(e)).sort((p, q) => q.hp - p.hp)[0]; if (!t) { w.cd = 0.3; continue; } w.cd = [3.2, 2.8, 2.4][w.lv - 1]; w.at = b.time; const n = b.top() * 2.2 * (v / 100) * b.mods.workDmg, dx = t.x - w.x, dz = t.z - w.z, L = Math.hypot(dx, dz) || 1;
      b.ev.push({ t: 'snipe', id: 'ballista', x: w.x, z: w.z, x2: t.x, z2: t.z }); b.damage(null, t, n, { pen: 1, heavy: true }); for (const e of [...b.enemies]) { if (e === t || !b.targetable(e)) continue; const p = ((e.x - w.x) * dx + (e.z - w.z) * dz) / L, q = Math.abs((e.x - w.x) * dz - (e.z - w.z) * dx) / L; if (p > 0 && p < r + 3 && q < 0.35 + e.r) b.damage(null, e, n * 0.6, { pen: 1 }); } continue;
    }
    if (w.id === 'chain') { const t = near(b, w, r).filter((e) => e.stun <= 0 && !e.phase).sort((p, q) => rank(q) - rank(p)).slice(0, 4); if (!t.length) { w.cd = 0.4; continue; } w.cd = 6; w.at = b.time; for (const e of t) { b.stun(e, v); b.ev.push({ t: 'chain', x: w.x, z: w.z, x2: e.x, z2: e.z }); } }
  }
}
const rank = (e: Battle['enemies'][number]): number => (e.charge > 0 || e.act === 'charge' ? 50 : 0) + (b2(e) ? 20 : 0) + (e.boss ? 10 : e.elite ? 5 : 0) - e.z * 0.1;
const b2 = (e: Battle['enemies'][number]): boolean => e.def.traits.some((t) => t === 'banner' || t === 'mend' || t === 'raise' || t === 'haste');
