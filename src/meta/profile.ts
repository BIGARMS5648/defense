// Everything that changes the profile goes through these functions, so UI code never edits numbers directly.
import { ACHIEVEMENTS, EXPEDITIONS, MAESTRO_BY, TOWN, TOWN_MAX, campSlots, townCost, type AchView } from '../data/meta';
import { PETS } from '../data/pets';
import { deckSlots, maestroSlots, relicSlots } from '../data/progress';
import { RELIC, RELICS } from '../data/relics';
import { STAGE, STAGES, levelCap, stageConfig, stageIndex, type StageDef } from '../data/stages';
import type { Battle } from '../sim/battle';
import { Rng, hash } from '../sim/rng';
import type { BattleConfig, CardSpec, ModSource } from '../sim/types';
import { newPet, type Save } from './save';

export const clearedCount = (s: Save) => STAGES.filter(x => (s.stages[x.id]?.s ?? 0) & 1).length;
export const clearedRegions = (s: Save) => [1, 2, 3, 4, 5, 6, 7, 8].filter(r => (s.stages[`${r}-10`]?.s ?? 0) & 1).length;
export const isOpen = (s: Save, st: StageDef, hard = false) => hard ? ((s.stages['8-10']?.s ?? 0) & 1) === 1 || (clearedRegions(s) >= Math.min(8, st.region + 1) && ((s.stages[st.id]?.s ?? 0) & 1) === 1) : stageIndex(st) === 0 || ((s.stages[STAGES[stageIndex(st) - 1].id]?.s ?? 0) & 1) === 1;
export const countStars = (n: number) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export const totalStars = (s: Save) => Object.values(s.stages).reduce((a, x) => a + countStars(x.s) + countStars(x.h), 0);
export const cap = (s: Save) => levelCap(clearedCount(s));
export const slots = (s: Save) => { const c = clearedCount(s); return { cards: deckSlots(c), maestro: maestroSlots(c), relics: relicSlots(c) }; };
export const levelPrice = (lv: number) => Math.round(30 + 16 * lv);
export const EVO_PRICE = 6, AWAKEN_PRICE = 12, EVO_LV = 12, AWAKEN_LV = 30;

export function levelUp(s: Save, id: string, times = 1) { let n = 0; const p = s.pets[id]; if (!p) return 0; while (n < times && p.lv < cap(s) && s.coins >= levelPrice(p.lv)) { s.coins -= levelPrice(p.lv); p.lv++; n++; } return n; }
export function evolve(s: Save, id: string, evo: 1 | 2): 'ok' | 'level' | 'scores' { const p = s.pets[id]; if (p.own[evo - 1]) { p.evo = p.evo === evo ? 0 : evo; return 'ok'; } if (p.lv < EVO_LV) return 'level'; if (s.scores < EVO_PRICE) return 'scores'; s.scores -= EVO_PRICE; p.own[evo - 1] = true; p.evo = evo; return 'ok'; }
export function awaken(s: Save, id: string): 'ok' | 'level' | 'scores' { const p = s.pets[id]; if (p.lv < AWAKEN_LV || p.awaken) return 'level'; if (s.scores < AWAKEN_PRICE) return 'scores'; s.scores -= AWAKEN_PRICE; p.awaken = true; return 'ok'; }
export function learnMaestro(s: Save, id: string) { const m = MAESTRO_BY[id]; if (!m || s.maestro.includes(id) || s.notes < m.price) return false; s.notes -= m.price; s.maestro.push(id); return true; }
export function upgradeTown(s: Save, id: string) { const lv = s.town[id] ?? 0, c = townCost(id, lv), d = TOWN.find(t => t.id === id)!; if (lv >= TOWN_MAX || clearedCount(s) < d.unlock || s.coins < c.coins || s.notes < c.notes) return false; s.coins -= c.coins; s.notes -= c.notes; s.town[id] = lv + 1; return true; }
export const townMods = (s: Save): ModSource[] => TOWN.map(t => (s.town[t.id] ?? 0) > 0 ? t.mod(s.town[t.id]) : null).filter((m): m is ModSource => !!m);
export const relicMods = (ids: string[]): ModSource[] => ids.map(i => RELIC[i]).filter(Boolean).map(r => ({ eff: r.eff, rules: r.rules, sect: r.sect }));

/** Keeps the active deck legal after unlocks or edits, filling gaps with owned pets. */
export function cleanDeck(s: Save, i = s.deck) { const d = s.decks[i], k = slots(s); d.cards = [...new Set(d.cards)].filter(c => s.pets[c]).slice(0, k.cards); d.relics = [...new Set(d.relics)].filter(r => s.relics.includes(r)).slice(0, k.relics); d.maestro = [...new Set(d.maestro)].filter(m => s.maestro.includes(m)).slice(0, k.maestro); return d; }
export const cardOf = (s: Save, id: string): CardSpec => { const p = s.pets[id] ?? newPet(); return { id, level: p.lv, evo: p.evo, awaken: p.awaken }; };

export type Session =
  | { kind: 'stage'; stage: string; hard: boolean; cfg: BattleConfig } | { kind: 'trial'; id: string; cfg: BattleConfig } | { kind: 'daily'; day: string; cfg: BattleConfig }
  | { kind: 'endless'; cfg: BattleConfig } | { kind: 'tour'; cfg: BattleConfig };
export function stageSession(s: Save, id: string, hard: boolean): Session { const d = cleanDeck(s), base = stageConfig(STAGE[id], hard, (Date.now() & 0xfffffff) >>> 0); return { kind: 'stage', stage: id, hard, cfg: { ...base, deck: d.cards.map(c => cardOf(s, c)), maestro: [...d.maestro], mods: [...townMods(s), ...relicMods(d.relics)] } }; }

export function starOk(st: StageDef, b: Battle): boolean { const [k, v] = st.star, x = b.stats; switch (k) { case 'time': return b.t <= v; case 'recipe': return x.recipes.size >= v; case 'lost': return x.lost <= v; case 'nomaestro': return x.maestro === 0; case 'tower': return x.towers >= v; case 'perfect': return b.baseHp >= b.baseMax * 0.95; case 'deploy': return x.deployed <= v; case 'flag': return x.flags >= v; case 'floors': return x.maxFloors >= v; } }
export interface Reward { win: boolean; stars: number; newStars: number; coins: number; scores: number; notes: number; pet?: string; relicOffer?: string[]; recipes: string[]; ach: string[]; exped: { id: string; coins: number; scores: number; relic?: string }[]; first: boolean; best?: boolean }
export const stageCoins = (i: number) => 150 + 40 * i;

export function offerRelics(s: Save, r: Rng, n = 3, minTier = 1, skip: string[] = []): string[] { const left = RELICS.filter(x => !s.relics.includes(x.id) && !skip.includes(x.id) && x.tier >= minTier), out: string[] = []; while (out.length < n && left.length) { const w = left.map(x => [0, 10, 5, 1.6 + clearedRegions(s) * 0.4][x.tier]); let t = r.next() * w.reduce((a, b) => a + b, 0), i = 0; while ((t -= w[i]) > 0 && i < left.length - 1) i++; out.push(left.splice(i, 1)[0].id); } return out; }
export function takeRelic(s: Save, id: string) { if (!s.relics.includes(id)) s.relics.push(id); s.offer = null; const d = s.decks[s.deck]; if (d.relics.length < slots(s).relics) d.relics.push(id); }

export function finish(s: Save, ses: Session, b: Battle): Reward {
  const r: Reward = { win: b.win, stars: 0, newStars: 0, coins: 0, scores: 0, notes: 0, recipes: [], ach: [], exped: [], first: false }, rng = new Rng(hash('loot', s.stats.battles, s.created));
  s.stats.battles++; s.stats.kills += b.stats.kills; s.stats.falls += b.stats.falls; s.stats.towers += b.stats.towers; s.stats.floors = Math.max(s.stats.floors, b.stats.maxFloors); s.stats.time += b.t; if (b.win) { s.stats.wins++; if (b.stats.perfect) s.stats.perfect++; }
  for (const [id, n] of Object.entries(b.stats.used)) if (s.pets[id]) s.pets[id].used += n;
  for (const id of b.stats.recipes) { if (!s.recipes[id]) { r.recipes.push(id); r.notes++; } s.recipes[id] = (s.recipes[id] ?? 0) + 1; }
  const boxed = 1 + 0.05 * (s.town.box ?? 0);
  if (ses.kind === 'stage') {
    const st = STAGE[ses.stage], i = stageIndex(st), rec = s.stages[st.id] ??= { s: 0, h: 0, tries: 0 }; rec.tries++; const key = ses.hard ? 'h' : 's', had = rec[key], base = stageCoins(i) * (ses.hard ? 1.8 : 1);
    if (b.win) {
      const got = 1 | (b.baseHp >= b.baseMax * 0.6 ? 2 : 0) | (starOk(st, b) ? 4 : 0); r.stars = got; r.newStars = got & ~had; rec[key] = had | got; r.first = !(had & 1); r.best = !rec.best || b.t < rec.best; if (r.best) rec.best = b.t;
      r.coins = base * (r.first ? 1 : 0.45); r.scores = countStars(r.newStars) + (r.first && (st.n === 5 || st.n === 10) ? 3 : 0); if (r.first && st.n === 10) r.notes += 4; else if (r.first && st.n === 5) r.notes += 2; else if (r.first) r.notes += 1;
      if (r.first && !ses.hard && st.pet && !s.pets[st.pet]) { r.pet = st.pet; s.pets[st.pet] = newPet(Math.max(1, Math.min(cap(s), Math.round(i * 0.5)))); const d = s.decks[s.deck]; if (d.cards.length < slots(s).cards) d.cards.push(st.pet); }
      if (r.first && (st.n === 5 || st.n === 10)) r.relicOffer = offerRelics(s, rng, 3, st.n === 10 && st.region > 2 ? 2 : 1);
    } else r.coins = base * 0.16 * Math.min(1, b.t / 90);
  } else if (ses.kind === 'trial') { if (b.win) { r.first = !s.trials.includes(ses.id); r.coins = r.first ? 900 : 120; if (r.first) { s.trials.push(ses.id); r.scores = 4; r.notes += 2; r.relicOffer = offerRelics(s, rng, 3, 2); } } }
  else if (ses.kind === 'daily') { const score = Math.round((b.win ? 5000 : 0) + b.stats.kills * 20 + (b.win ? Math.max(0, 300 - b.t) * 10 + b.baseHp / b.baseMax * 2000 : b.t * 5)); const fresh = s.daily.day !== ses.day; if (fresh) { s.daily.done++; r.first = true; r.coins = 500 + clearedCount(s) * 25; r.scores = b.win ? 3 : 1; r.notes += b.win ? 2 : 1; } r.best = fresh || score > s.daily.score; s.daily = { ...s.daily, day: ses.day, score: fresh ? score : Math.max(s.daily.score, score) }; }
  else if (ses.kind === 'endless') { r.best = b.t > s.endless; r.coins = Math.min(9000, b.t * (4 + clearedCount(s) * 0.18)); if (r.best) { r.scores = Math.floor(b.t / 60) - Math.floor(s.endless / 60); s.endless = Math.round(b.t); } r.win = true; }
  for (const f of new Set(b.cfg.waves.map(w => w.id))) if (b.t > 1) s.foes[f] = (s.foes[f] ?? 0) + 1;
  for (const e of [...s.exped]) { if (--e.left > 0) continue; const d = EXPEDITIONS.find(x => x.id === e.id)!, m = 1 + 0.08 * (s.town.camp ?? 1) + 0.15 * e.pets.filter(p => PETS[p]?.sect === d.sect).length, out = { id: d.id, coins: Math.round(d.coins * m * (1 + clearedCount(s) * 0.015)), scores: d.scores, relic: rng.chance(d.relic * m) ? offerRelics(s, rng, 1, 1, [...(r.relicOffer ?? []), ...(s.offer ?? [])])[0] : undefined }; if (out.relic) s.relics.push(out.relic); s.coins += out.coins; s.scores += out.scores; s.stats.exped++; r.exped.push(out); s.exped = s.exped.filter(x => x !== e); }
  r.coins = Math.round(r.coins * boxed); s.coins += r.coins; s.stats.coins += r.coins; s.scores += r.scores; s.notes += r.notes; if (r.relicOffer?.length) s.offer = r.relicOffer; else r.relicOffer = undefined; r.ach = checkAch(s); return r;
}
export function sendExped(s: Save, id: string, pets: string[]) { const d = EXPEDITIONS.find(e => e.id === id); if (!d || s.exped.length >= campSlots(s.town.camp ?? 0) || s.exped.some(e => e.id === id) || pets.length !== d.size || pets.some(p => !s.pets[p] || s.exped.some(e => e.pets.includes(p)))) return false; s.exped.push({ id, pets, left: d.battles }); return true; }
export function achView(s: Save): AchView { const p = Object.values(s.pets), t = Object.values(s.town); return { cleared: clearedCount(s), hard: Object.values(s.stages).filter(x => x.h & 1).length, stars: totalStars(s), regions: clearedRegions(s), pets: p.length, evos: p.reduce((a, x) => a + +x.own[0] + +x.own[1], 0), awakened: p.filter(x => x.awaken).length, maxLv: Math.max(...p.map(x => x.lv)), recipes: Object.keys(s.recipes).length, relics: s.relics.length, maestro: s.maestro.length, town: t.reduce((a, b) => a + b, 0), townMax: t.filter(x => x >= TOWN_MAX).length, kills: s.stats.kills, falls: s.stats.falls, towers: s.stats.towers, wins: s.stats.wins, perfect: s.stats.perfect, tourWins: s.tour.wins, tourAsc: s.tour.bestAsc, tourActs: s.tour.acts, trials: s.trials.length, daily: s.daily.done, endless: s.endless, foes: Object.keys(s.foes).length, exped: s.stats.exped, floors: s.stats.floors, unison: s.stats.unison, coins: s.stats.coins }; }
export function checkAch(s: Save): string[] { const v = achView(s), out: string[] = []; for (const a of ACHIEVEMENTS) if (!s.ach[a.id] && a.of(v) >= a.n) { s.ach[a.id] = Date.now(); s.notes += a.notes; out.push(a.id); } return out; }
