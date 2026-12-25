import type { L } from '../core/i18n';
import type { Rng } from '../core/rng';
import { effect } from '../data/fortress';
import { AFFIXES, AFFIX_BY, BASE, BASES, RARITY, SET, SETS, UNIQUE, UNIQUES, type Slot } from '../data/gear';
import type { Role } from '../data/mercs';
import type { Op } from '../data/skills';
import { BAG, type GearItem, type Save } from './save';

const ROLE: Role[] = ['guard', 'blade', 'shot', 'mage', 'helper'], round = (x: number): number => Math.round(x * 1000) / 1000;
export const grow = (o: Op, k: number): Op => ({ ...o, v: o.op === '*' ? round(1 + (o.v - 1) * k) : round(o.v * k) });
/** 장비 하나가 주는 값. 물건 등급(ilv), 희귀도, 강화가 모두 곱해진다. 전설의 고유 효과는 강화로만 자란다. */
export function itemOps(g: GearItem): { base: Op[]; aff: Op[]; uniq: Op[] } {
  const k = (1 + 0.09 * g.ilv) * RARITY[g.rar].mul * (1 + 0.07 * g.up);
  return { base: BASE[g.base].ops.map((o) => grow(o, k)), aff: g.aff.map((a) => { const [lo, hi] = AFFIX_BY[a.k].v; return { k: a.k, op: '+' as const, v: round((lo + (hi - lo) * a.r) * k) }; }), uniq: g.uniq ? UNIQUE[g.uniq].ops.map((o) => grow(o, 1 + 0.05 * g.up)) : [] };
}
export const itemName = (g: GearItem): L => { if (g.uniq) return UNIQUE[g.uniq].name; const b = BASE[g.base].name; if (g.set) return [`${SET[g.set].name[0]}: ${b[0]}`, `${b[1]} of ${SET[g.set].name[1]}`]; const a = g.rar ? AFFIX_BY[g.aff[0]?.k]?.name : null; return a ? [`${a[0]} ${b[0]}`, `${a[1]} ${b[1]}`] : b; };
export const slotOf = (g: GearItem): Slot => BASE[g.base].slot;
export const fits = (g: GearItem, r: Role): boolean => !BASE[g.base].role || BASE[g.base].role === r;
/** 한눈에 견주기 위한 점수. 값마다 무게가 달라 정확한 세기는 아니다. */
export function score(g: GearItem): number { const w: Record<string, number> = { 's.atk': 1, 's.spd': 1, 's.crit': 1, 's.critDmg': 0.35, 's.skill': 0.55, 's.cdr': 1, 's.range': 0.07, 's.boss': 0.4, 's.low': 0.45, 's.full': 0.35, 's.burn': 0.6, 's.chill': 0.6, 's.poison': 4, 's.shock': 0.7, 's.stun': 2, 's.pen': 0.4, 's.area': 0.4, 's.twin': 0.9, 's.aura': 1.4, 's.auraSpd': 1.4, 's.extra': 0.25, wallMax: 0.7, goldMul: 1, workDmg: 0.3, grudgeGain: 0.2 }; const o = itemOps(g); return Math.round([...o.base, ...o.aff, ...o.uniq].reduce((s, x) => s + (x.op === '*' ? Math.abs(x.v - 1) * 0.6 : Math.abs(x.v) * (w[x.k] ?? 0.6)), 0) * 1000 * (g.set ? 1.15 : 1)); }
export const wornOf = (s: Save, r: Role): GearItem[] => (['weapon', 'armor', 'charm'] as Slot[]).flatMap((sl) => { const g = s.gear.find((x) => x.uid === s.worn[r][sl]); return g ? [g] : []; });
export const wearer = (s: Save, uid: number): Role | null => ROLE.find((r) => Object.values(s.worn[r]).includes(uid)) ?? null;
export const setCount = (s: Save, r: Role): Record<string, number> => { const n: Record<string, number> = {}; for (const g of wornOf(s, r)) if (g.set) n[g.set] = (n[g.set] ?? 0) + 1; return n; };
/** 걸친 장비가 역할마다 주는 능력치와, 부대 전체에 거는 값 */
export function gearConf(s: Save): { gear: Partial<Record<Role, Op[]>>; mods: Op[] } {
  const gear: Partial<Record<Role, Op[]>> = {}, mods: Op[] = [];
  for (const r of ROLE) { const l: Op[] = []; for (const g of wornOf(s, r)) { const o = itemOps(g); l.push(...o.base, ...o.aff, ...o.uniq); } for (const [id, n] of Object.entries(setCount(s, r))) { if (n >= 2) l.push(...SET[id].two); if (n >= 3) l.push(...SET[id].three); } gear[r] = l.filter((o) => o.k.startsWith('s.')); mods.push(...l.filter((o) => !o.k.startsWith('s.'))); }
  return { gear, mods };
}
export function wear(s: Save, uid: number, r: Role): boolean { const g = s.gear.find((x) => x.uid === uid); if (!g || !fits(g, r)) return false; const o = wearer(s, uid), sl = slotOf(g); if (o) delete s.worn[o][sl]; s.worn[r][sl] = uid; return true; }
export function unwear(s: Save, uid: number): void { const r = wearer(s, uid), g = s.gear.find((x) => x.uid === uid); if (r && g) delete s.worn[r][slotOf(g)]; }
/** 빈칸을 채우거나 점수가 더 높은 것으로 바꾼다. */
export function wearBest(s: Save, r: Role): number { let n = 0; for (const sl of ['weapon', 'armor', 'charm'] as Slot[]) { const now = s.gear.find((g) => g.uid === s.worn[r][sl]), b = s.gear.filter((g) => slotOf(g) === sl && fits(g, r) && (!wearer(s, g.uid) || wearer(s, g.uid) === r)).sort((x, y) => score(y) - score(x))[0]; if (b && b !== now && (!now || score(b) > score(now))) { s.worn[r][sl] = b.uid; n++; } } return n; }

/** 물건 하나를 굴린다. luck이 높을수록 좋은 등급이 잘 나온다. */
export function roll(s: Save, r: Rng, ilv: number, luck = 1, min = 0): GearItem {
  const w = [52, 32, 13 * luck, 1.5 * luck * luck, 1.1 * luck * luck].map((x, i) => (i < min ? 0 : x)), rar = r.weighted([0, 1, 2, 3, 4], (i) => w[i]), uniq = rar === 3 ? r.pick(UNIQUES) : null, base = uniq ? BASE[uniq.base] : r.pick(BASES), pool = AFFIXES.filter((a) => a.k !== 's.range' || base.role !== 'blade'), aff: GearItem['aff'] = [];
  while (aff.length < RARITY[rar].aff) { const a = r.weighted(pool.filter((x) => !aff.some((y) => y.k === x.k)), (x) => x.w); aff.push({ k: a.k, r: round(r.next()) }); }
  return { uid: s.nextGear++, base: base.id, rar, ilv: Math.max(1, Math.round(ilv)), up: 0, aff, ...(uniq ? { uniq: uniq.id } : {}), ...(rar === 4 ? { set: r.pick(SETS).id } : {}) };
}
/** 가방에 넣는다. 가득 찼으면 바로 녹여 쇳조각으로 받는다. */
export function stash(s: Save, g: GearItem): boolean { if (s.gear.length >= BAG) { s.iron += scrapOf(g); return false; } s.gear.push(g); return true; }
export const upCap = (s: Save): number => Math.min(12, 2 + (s.town.smithy ?? 0));
export const luckOf = (s: Save): number => 1 + effect(s.town, 'smithy') / 100;
export const scrapOf = (g: GearItem): number => Math.round(RARITY[g.rar].dust * (1 + g.ilv * 0.08) + g.up * (g.up + 1) * 2);
export const upCost = (g: GearItem): { silver: number; iron: number } => ({ silver: Math.round((18 + g.ilv * 4) * (g.up + 1)), iron: Math.round((3 + g.ilv * 0.45) * (g.up + 1) * (g.rar >= 3 ? 1.6 : 1)) });
export function enhance(s: Save, uid: number): boolean { const g = s.gear.find((x) => x.uid === uid); if (!g || g.up >= upCap(s)) return false; const c = upCost(g); if (s.silver < c.silver || s.iron < c.iron) return false; s.silver -= c.silver; s.iron -= c.iron; g.up++; return true; }
export const reforgeCost = (g: GearItem): { silver: number; iron: number } => ({ silver: 30 + g.ilv * 7, iron: Math.round((6 + g.ilv * 0.7) * (g.rar + 1) * 0.6) });
/** 옵션 하나를 다른 것으로 다시 굴린다. */
export function reforge(s: Save, uid: number, i: number, r: Rng): boolean { const g = s.gear.find((x) => x.uid === uid); if (!g?.aff[i]) return false; const c = reforgeCost(g); if (s.silver < c.silver || s.iron < c.iron) return false; s.silver -= c.silver; s.iron -= c.iron; const a = r.weighted(AFFIXES.filter((x) => !g.aff.some((y) => y.k === x.k)), (x) => x.w); g.aff[i] = { k: a.k, r: round(0.25 + r.next() * 0.75) }; return true; }
export function salvage(s: Save, uids: number[]): number { let n = 0; for (const id of uids) { const g = s.gear.find((x) => x.uid === id); if (!g || g.lock || wearer(s, id)) continue; n += scrapOf(g); s.gear.splice(s.gear.indexOf(g), 1); } s.iron += n; return n; }
