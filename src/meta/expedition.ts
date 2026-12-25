import type { L } from '../core/i18n';
import { Rng, hash, sub } from '../core/rng';
import { BRAND } from '../data/brands';
import { BOSSES } from '../data/enemies';
import { EVENT, EVENTS, type Choice } from '../data/events';
import { effect, second } from '../data/fortress';
import { RELIC, type Rarity } from '../data/relics';
import { REGIONS, STAGES, type StageDef } from '../data/stages';
import { Battle, CELLS, LEVY_COST, MAXSTAR, ORDER, SLOT, startsOpen, type BattleConf, type Carry } from '../sim/battle';
import { luckOf, roll, stash } from './gear';
import { baseConf, brandsOf, bump, relicsOf } from './progress';
import { BUILD, type GearItem, type Save } from './save';

export type NodeKind = 'battle' | 'elite' | 'event' | 'merchant' | 'camp' | 'treasure' | 'boss';
export interface MapNode { k: NodeKind; to: number[]; /** 0~1, 지도에서의 세로 자리 */ y: number; region: number; seed: number }
export interface Goods { k: 'relic' | 'brand' | 'repair' | 'levy' | 'merc'; id: string; cost: number; sold: boolean }
export interface Expedition {
  build: number; seed: number; act: number; row: number; at: number; map: MapNode[][]; regions: number[]; carry: Carry; deck: string[]; done: boolean; over: 'win' | 'lose' | null; steps: number; loot: { silver: number; iron: number; seal: number; gear: GearItem[] };
  /** 지금 마디에서 할 일이 남아 있으면 그 종류 */ open: NodeKind | null; event?: string; result?: L; goods?: Goods[]; relics?: string[]; bonus?: number; tier: number;
}
export const ROWS = 7, ACTS = 3;
export const NODE: Record<NodeKind, { name: L; icon: string; line: L }> = {
  battle: { name: ['전투', 'Battle'], icon: 'crossed-sabres', line: ['웨이브 넷을 막는다', 'Hold four waves'] }, elite: { name: ['정예 부대', 'Elite Host'], icon: 'crowned-skull', line: ['더 거세지만 유물을 떨군다', 'Harder, but drops a relic'] }, event: { name: ['알 수 없는 일', 'Unknown'], icon: 'uncertainty', line: ['무엇이 있을지 모른다', 'Anything could be there'] }, merchant: { name: ['떠돌이 상인', 'Merchant'], icon: 'swap-bag', line: ['금화로 유물과 낙인을 산다', 'Spend gold on relics and brands'] },
  camp: { name: ['야영지', 'Camp'], icon: 'campfire', line: ['성벽을 고치거나 용병을 다듬는다', 'Repair the wall or train someone'] }, treasure: { name: ['버려진 보급품', 'Abandoned Supplies'], icon: 'locked-chest', line: ['유물 하나를 고른다', 'Choose a relic'] }, boss: { name: ['군주', 'Lord'], icon: 'dragon-head', line: ['막의 끝을 지키는 자', 'It guards the end of the act'] },
};
const rng = (x: Expedition, k: string): Rng => sub(hash(`${x.seed}:${x.act}:${x.row}:${x.at}`), k);
function makeMap(seed: number, act: number, regions: number[]): MapNode[][] {
  const r = sub(seed + act * 7919, 'map'), out: MapNode[][] = []; const pick = (row: number): NodeKind => (row === 0 ? 'battle' : row === 3 ? 'treasure' : row === ROWS - 2 ? 'camp' : row === ROWS - 1 ? 'boss' : r.weighted(['battle', 'elite', 'event', 'merchant'] as NodeKind[], (k) => ({ battle: 4.2, elite: row > 1 ? 2.4 : 0, event: 3.2, merchant: row > 1 ? 1.6 : 0.6 } as Record<string, number>)[k]));
  for (let row = 0; row < ROWS; row++) { const n = row === ROWS - 1 ? 1 : row === 3 ? 2 : 2 + r.int(2); const kinds = Array.from({ length: n }, () => pick(row)); if (row === 2 && !kinds.includes('battle') && !kinds.includes('elite')) kinds[0] = 'battle'; if (row === 4 && !kinds.includes('elite')) kinds[r.int(n)] = 'elite'; out.push(kinds.map((k, i) => ({ k, to: [], y: (i + 1) / (n + 1) + (n > 1 ? (r.next() - 0.5) * 0.08 : 0), region: r.pick(regions), seed: r.int(2 ** 30) }))); }
  for (let row = 0; row < ROWS - 1; row++) { const a = out[row], b = out[row + 1]; a.forEach((n, i) => { const c = Math.round((i / Math.max(1, a.length - 1)) * (b.length - 1)); n.to = [...new Set([a.length === 1 ? 0 : c, ...(r.chance(0.55) ? [Math.min(b.length - 1, Math.max(0, c + (r.chance(0.5) ? 1 : -1)))] : [])])].sort(); if (a.length === 1) n.to = b.map((_, k) => k); }); b.forEach((_, k) => { if (!a.some((n) => n.to.includes(k))) a[Math.round((k / Math.max(1, b.length - 1)) * (a.length - 1))].to.push(k); }); } return out;
}
/** 원정을 떠난다. 들고 가는 것은 지금 부대의 명단과 지휘관뿐이고, 용병은 싸우면서 모은다. */
export function depart(s: Save, seed: number, tier = 0): Expedition {
  const r = sub(seed, 'regions'), top = Math.max(3, Math.min(REGIONS.length, 1 + Math.floor(Object.keys(s.stages).length / 8))), regions = r.shuffle(Array.from({ length: top }, (_, i) => i)).slice(0, 3).sort((a, b) => a - b), base = baseConf(s), open = Array.from({ length: CELLS }, (_, i) => i).filter((i) => startsOpen(i % 9, Math.floor(i / 9)) && true); for (const i of ORDER) { if (open.length >= 21 + (base.cells ?? 0)) break; if (!open.includes(i)) open.push(i); }
  const x: Expedition = { build: BUILD, seed, act: 0, row: -1, at: 0, map: [], regions, carry: { units: [], relics: [], wall: 1, gold: 100 + (base.gold ?? 0), open, works: [], grudge: base.grudge ?? 0, drafts: 0, levy: 0 }, deck: [...s.decks[s.deck]], done: true, over: null, steps: 0, loot: { silver: 0, iron: 0, seal: 0, gear: [] }, open: null, tier }; x.map = makeMap(seed, 0, [regions[0]]); return (s.exp = x);
}
export const canGo = (x: Expedition, i: number): boolean => !x.over && x.done && x.row < ROWS - 1 && (x.row < 0 ? !!x.map[0][i] : x.map[x.row][x.at].to.includes(i));
export function go(s: Save, x: Expedition, i: number): boolean {
  if (!canGo(x, i)) return false; x.row++; x.at = i; x.done = false; x.steps++; x.result = undefined; x.goods = x.relics = undefined; x.event = undefined; x.bonus = 0; const n = x.map[x.row][i], r = rng(x, 'node'); x.open = n.k; bump(s, 'expNodes', 1);
  if (n.k === 'event') { const used = s.stats, l = EVENTS.filter((e) => !(x as { past?: string[] }).past?.includes(e.id)); void used; x.event = r.pick(l.length ? l : EVENTS).id; ((x as { past?: string[] }).past ??= []).push(x.event); }
  if (n.k === 'treasure') x.relics = offerRelics(s, x, r, 3); if (n.k === 'merchant') x.goods = stock(s, x, r); return true;
}
const W: Record<Rarity, number> = { common: 10, rare: 6, epic: 2.5 };
function offerRelics(s: Save, x: Expedition, r: Rng, n: number, epic = false): string[] { const src = relicsOf(s).filter((id) => !x.carry.relics.includes(id) && RELIC[id].now !== 'legend' && (!epic || RELIC[id].rarity === 'epic')), out: string[] = []; while (out.length < n && out.length < src.length) out.push(r.weighted(src.filter((id) => !out.includes(id)), (id) => W[RELIC[id].rarity])); return out; }
function stock(s: Save, x: Expedition, r: Rng): Goods[] { const k = 1 + x.act * 0.9, rel = offerRelics(s, x, r, 3), price: Record<Rarity, number> = { common: 55, rare: 80, epic: 125 }; return [...rel.map((id): Goods => ({ k: 'relic', id, cost: Math.round(price[RELIC[id].rarity] * k), sold: false })), { k: 'brand', id: r.pick(brandsOf(s)), cost: Math.round(45 * k), sold: false }, { k: 'merc', id: r.pick(x.deck), cost: Math.round(60 * k), sold: false }, { k: 'repair', id: '', cost: Math.round(40 * k), sold: false }, ...(x.carry.levy < LEVY_COST.length ? [{ k: 'levy' as const, id: '', cost: Math.round(LEVY_COST[x.carry.levy] * 0.8), sold: false }] : [])]; }
const top = (c: Carry): Carry['units'][number] | undefined => [...c.units].sort((a, b) => b.star - a.star || b.worth - a.worth)[0];
function brandOn(u: Carry['units'][number], id: string, lv: number): void { const o = u.brands.find((h) => h.id === id); if (o) o.lv = Math.min(3, o.lv + lv); else if (u.brands.length < SLOT(u.star)) u.brands.push({ id, lv }); else { const w = [...u.brands].filter((h) => !BRAND[h.id].great).sort((a, b) => a.lv - b.lv)[0]; if (w && w.lv <= lv) u.brands[u.brands.indexOf(w)] = { id, lv }; } }
function join(c: Carry, id: string, star: number, brands: Carry['units'][number]['brands'] = []): boolean { const used = new Set(c.units.map((u) => u.r * 9 + u.c)), i = ORDER.find((k) => c.open.includes(k) && !used.has(k)); if (i === undefined) return false; c.units.push({ id, star, brands: brands.map((b) => ({ ...b })), grow: 0, worth: 12 * 2 ** (star - 1), c: i % 9, r: Math.floor(i / 9) }); return true; }
const heal = (c: Carry, v: number): void => { c.wall = Math.max(0.05, Math.min(1, c.wall + v)); };
/** 사건의 결과를 군대에 적용한다. */
export function apply(s: Save, x: Expedition, fx: string, r: Rng): void {
  const c = x.carry, k = 1 + x.act * 0.8; for (const t of fx.split(' ').filter(Boolean)) {
    const [w, v = ''] = t.split(':'), n = +v; const some = c.units.length ? r.pick(c.units) : null;
    switch (w) {
      case 'gold': c.gold += Math.round(n * k); break; case 'silver': x.loot.silver += Math.round(n * k); break; case 'iron': x.loot.iron += Math.round(n * k); break; case 'wall': heal(c, n); break; case 'grudge': c.grudge = Math.max(0, Math.min(100, c.grudge + n)); break; case 'levy': c.levy = Math.min(LEVY_COST.length, c.levy + 1); break; case 'freeze': c.drafts = Math.max(0, Math.round(c.drafts * 0.75)); break;
      case 'relic': { const o = offerRelics(s, x, r, 1, v === 'epic')[0]; if (o) gain(x, o, r); break; } case 'brand': if (some) brandOn(some, r.pick(brandsOf(s)), n || 1); break; case 'brandall': for (const u of r.shuffle([...c.units]).slice(0, 5)) brandOn(u, r.pick(brandsOf(s)), 1); break;
      case 'promote': { const l = c.units.filter((u) => u.star < MAXSTAR); if (l.length) r.pick(l).star++; break; } case 'promotetop': { const u = top({ ...c, units: c.units.filter((q) => q.star < MAXSTAR) }); if (u) u.star++; break; } case 'demote': { const u = top(c); if (u && u.star > 1) u.star--; break; }
      case 'recruit': join(c, r.pick(x.deck), Math.min(MAXSTAR, n + x.act)); break; case 'lose': if (some && c.units.length > 3) c.units.splice(c.units.indexOf(some), 1); break; case 'loselow': if (c.units.length > 3) c.units.splice(c.units.indexOf([...c.units].sort((a, b) => a.star - b.star)[0]), 1); break; case 'copy': { const u = c.units.filter((q) => q.star <= 5); if (u.length) { const p = r.pick(u); join(c, p.id, p.star, p.brands); } break; }
      case 'gear': x.loot.gear.push(roll(s, r, ilvOf(x), luckOf(s) * 1.4, 1)); break; case 'fight': x.open = 'elite'; x.bonus = 1; break;
    }
  }
}
/** 원정 중에 얻은 유물. 바로 효과가 나는 것은 여기서 처리한다. */
export function gain(x: Expedition, id: string, r: Rng): void { const c = x.carry, d = RELIC[id]; c.relics.push(id); if (d.now === 'gold') c.gold += 80 + x.act * 60; if (d.now === 'cells') for (const i of ORDER.filter((k) => !c.open.includes(k)).slice(0, 3)) c.open.push(i); if (d.now === 'grudge') c.grudge = 100; if (d.now === 'promote') { const u = top({ ...c, units: c.units.filter((q) => q.star < MAXSTAR) }); if (u) u.star++; } if (d.now === 'repair') heal(c, 0.15); if (d.now === 'work') for (const w of c.works) w.lv = Math.min(3, w.lv + 1); if (d.now === 'brands') { const pool = Object.values(BRAND).filter((b) => !b.great); for (const u of r.shuffle([...c.units]).slice(0, 3)) brandOn(u, r.pick(pool).id, 1); } }
export function choose(s: Save, x: Expedition, i: number): L | null {
  const e = EVENT[x.event ?? ''], ch: Choice | undefined = e?.choices[i]; if (x.open !== 'event' || !ch || x.result || (ch.cost ?? 0) * (1 + x.act * 0.8) > x.carry.gold) return null; const r = rng(x, `ev${i}`), ok = ch.p === undefined || r.chance(ch.p); x.carry.gold -= Math.round((ch.cost ?? 0) * (1 + x.act * 0.8)); apply(s, x, ok ? ch.fx : (ch.bad ?? ''), r); x.result = (ok ? ch.say : ch.sayBad) ?? ['', '']; if (x.open === 'event') x.done = true; bump(s, 'events', 1); return x.result;
}
export function takeRelic(x: Expedition, i: number): boolean { const id = x.relics?.[i]; if (!id) return false; gain(x, id, rng(x, 'gain')); x.relics = undefined; x.done = true; return true; }
export function buy(s: Save, x: Expedition, i: number): boolean { const g = x.goods?.[i], c = x.carry; if (!g || g.sold || c.gold < g.cost) return false; const r = rng(x, `buy${i}`); if (g.k === 'merc' && !join(c, g.id, 3 + x.act)) return false; if (g.k === 'brand') { const u = top(c); if (!u) return false; brandOn(u, g.id, 2); } if (g.k === 'relic') gain(x, g.id, r); if (g.k === 'repair') heal(c, 0.35); if (g.k === 'levy') c.levy++; c.gold -= g.cost; g.sold = true; bump(s, 'bought', 1); return true; }
export const campHeal = (s: Save): number => 0.35 + second('crypt', s.town.crypt ?? 0) / 100;
export function camp(s: Save, x: Expedition, k: 'rest' | 'train' | 'iron'): boolean { if (x.open !== 'camp' || x.done) return false; const r = rng(x, 'camp'); if (k === 'rest') heal(x.carry, campHeal(s)); if (k === 'train') apply(s, x, 'promotetop', r); if (k === 'iron') apply(s, x, 'brand:2 brand:2', r); x.done = true; return true; }
export const leave = (x: Expedition): void => { if (!x.over) x.done = true; };
export const ilvOf = (x: Expedition): number => 5 + x.act * 6 + x.regions.reduce((a, b) => a + b, 0) * 0.6 + x.tier * 12;
/** 마디가 깊어질수록 적이 불어나는 비율. 야영과 상인을 지나는 동안 군대도 함께 자란다. */
export const EXP = { base: 0.62, grow: 1.4, act: 1.55, boss: 0.8, tier: 2.6 };
/** 이번 마디의 싸움. 군대와 성벽, 유물은 carry로 이어진다. */
export function expConf(s: Save, x: Expedition): BattleConf {
  const n = x.map[x.row][x.at], r = rng(x, 'stage'), kind = x.open ?? n.k, boss = n.k === 'boss', elite = kind === 'elite', step = x.act * ROWS + x.row, region = n.region, src = STAGES.filter((q) => q.region === region), pool = r.shuffle([...new Set(src.flatMap((q) => q.pool))].filter((p) => p !== 'ram')).slice(0, 4), lord = BOSSES[region * 2 + (x.act === 0 ? 0 : 1)].id, from = Math.min(14, 1 + Math.floor(step * 0.7));
  const stage: StageDef = { ...r.pick(src), id: `exp:${n.seed}`, region, index: boss ? 7 : 0, name: NODE[n.k].name, pool, goals: [], rules: [], waves: 4, boss: boss ? lord : null, hp: (EXP.base * EXP.grow ** step * EXP.act ** x.act * EXP.tier ** x.tier * (boss ? EXP.boss : elite ? 1.12 : 1)) / power(from) };
  const b = baseConf(s); return { ...b, seed: n.seed, stage, deck: b.deck.length ? x.deck.filter((id) => s.mercs[id]).map((id) => ({ id, ...s.mercs[id] })) : b.deck, diff: 0, abyss: 0, rules: elite ? ['hunted'] : [], carry: x.carry, from };
}
/** 전투 규칙이 웨이브 번호로 곱하는 체력을 되돌려, 마디마다 정한 세기만 남긴다. */
const power = (w: number): number => (w < 10 ? 1.55 ** w : 1.55 ** 9 * 1.32 ** (w - 9));
export interface ExpPay { gold: number; relics: string[]; end: boolean }
/** 원정의 싸움이 끝난 뒤. 이기면 군대를 이어받고 다음 막으로 넘어가거나 끝난다. */
export function after(s: Save, x: Expedition, b: Battle): ExpPay {
  const kind = x.open, r = rng(x, 'loot'), k = 1 + effect(s.town, 'crypt') / 100, tier = 1 + x.tier * 0.8, step = x.act * ROWS + x.row; if (b.over !== 'win') { x.over = 'lose'; x.done = true; x.open = null; return { gold: 0, relics: [], end: true }; }
  x.carry = b.carry(); const gold = Math.round((22 + x.act * 18) * (kind === 'battle' ? 1 : 1.6)); x.carry.gold += gold; x.loot.silver += Math.round((26 + step * 9) * k * tier * (kind === 'battle' ? 1 : 1.5)); x.loot.iron += Math.round((2 + step * 0.7) * k * tier); if (kind !== 'battle' || r.chance(0.35)) x.loot.gear.push(roll(s, r, ilvOf(x), luckOf(s) * (kind === 'boss' ? 2 : 1.3), kind === 'boss' ? 2 : 0));
  const relics = kind === 'boss' || kind === 'elite' ? offerRelics(s, x, r, 3) : []; if (kind === 'boss') { x.loot.seal += 1 + x.tier; bump(s, 'expAct', x.act + 1, true); if (x.act === ACTS - 1) { x.over = 'win'; x.done = true; x.open = null; x.loot.seal += 2; bump(s, 'expWins', 1); bump(s, 'expTier', x.tier + 1, true); return { gold, relics: [], end: true }; } }
  if (relics.length) { x.relics = relics; x.open = 'treasure'; x.bonus = (x.bonus ?? 0) + (kind === 'boss' ? 10 : 0); } else { x.done = true; x.open = null; } return { gold, relics, end: false };
}
/** 막의 군주를 잡고 유물까지 골랐으면 다음 막의 지도를 편다. */
export function nextAct(x: Expedition): boolean { if (x.over || !x.done || x.row !== ROWS - 1) return false; x.act++; x.row = -1; x.at = 0; x.open = null; x.result = undefined; x.map = makeMap(x.seed, x.act, [x.regions[x.act] ?? x.regions[2]]); heal(x.carry, 0.25); return true; }
/** 원정을 끝내고 모은 것을 챙긴다. 지거나 그만두면 은화와 쇳조각은 셋 중 둘만 가져온다. */
export function cashOut(s: Save): Expedition['loot'] | null { const x = s.exp; if (!x) return null; const k = x.over === 'win' ? 1 : 0.66, l = { silver: Math.round(x.loot.silver * k), iron: Math.round(x.loot.iron * k), seal: x.loot.seal, gear: x.loot.gear }; s.silver += l.silver; s.iron += l.iron; s.seal += l.seal; for (const g of l.gear) stash(s, g); bump(s, 'expSteps', x.steps, true); s.exp = null; return l; }
