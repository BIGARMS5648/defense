// World Tour: a seeded roguelite run kept apart from the profile. Same battle core, its own deck and boons.
import { MUTATORS } from '../data/meta';
import { L } from '../data/dsl';
import { PETS, PET_LIST } from '../data/pets';
import { ENCORE, ENCORES } from '../data/relics';
import { REGIONS, STAGES, compose, expectedLevel, stageConfig, stageIndex } from '../data/stages';
import { levelMul, type Battle } from '../sim/battle';
import { Rng, hash } from '../sim/rng';
import type { BattleConfig, Goal, L10n, ModSource } from '../sim/types';
import type { Save } from './save';
import dailyPower from '../data/daily.json';

export type NodeKind = 'battle' | 'elite' | 'event' | 'shop' | 'rest' | 'boss';
export interface TourNode { id: number; row: number; col: number; kind: NodeKind; next: number[]; region: number }
export interface TourCard { id: string; lv: number; evo: 0 | 1 | 2 }
export type Offer = { k: 'pet'; id: string; lv: number } | { k: 'encore'; id: string } | { k: 'gold'; n: number };
export interface TourRun { seed: number; asc: number; act: number; nodes: TourNode[]; at: number; done: number[]; deck: TourCard[]; encores: string[]; gold: number; gate: number; phase: 'map' | 'battle' | 'reward' | 'event' | 'shop' | 'rest' | 'over'; offer: Offer[]; event: string; shop: { item: Offer; price: number; sold: boolean }[]; battles: number; won: boolean; maestro: string[]; band: string }
export const ROWS = 7, DECK_MAX = 8;

export const BANDS: { id: string; name: L10n; cards: string[]; encore: string; maestro: string[] }[] = [
  { id: 'street', name: L('거리의 악사들', 'Street Buskers'), cards: ['cat', 'dog', 'chick', 'pig'], encore: 'e_tip', maestro: ['drumroll', 'encore'] },
  { id: 'march', name: L('행진 악대', 'Marching Band'), cards: ['donkey', 'monkey', 'wolf', 'bunny'], encore: 'e_presto', maestro: ['drumroll', 'gather'] },
  { id: 'winter', name: L('겨울 삼중주', 'Winter Trio'), cards: ['penguin', 'fox', 'dog', 'cow'], encore: 'e_andante', maestro: ['hymn', 'rubato'] },
  { id: 'jungle', name: L('정글 퍼커션', 'Jungle Percussion'), cards: ['hog', 'parrot', 'caterpillar', 'cat'], encore: 'e_drum', maestro: ['firework', 'metronome'] },
  { id: 'night', name: L('야상곡 클럽', 'Nocturne Club'), cards: ['crow', 'wolf', 'bee', 'panda'], encore: 'e_staccato', maestro: ['lullaby', 'spotlight'] },
  { id: 'tall', name: L('고음부 합창', 'High Register'), cards: ['giraffe', 'chick', 'donkey', 'bee'], encore: 'e_key', maestro: ['flip', 'solo'] },
];
export const RANKS: L10n[] = [
  L('기본 난도', 'Standard'), L('적 능력치 +6%', 'Foe stats +6%'), L('시작 골드 감소', 'Less starting gold'), L('정예에게 변주 1개', 'Elites gain a mutator'), L('휴식 회복량 감소', 'Weaker rests'), L('모든 전투에 변주 1개', 'Every battle has a mutator'),
  L('상점 가격 +25%', 'Shop prices +25%'), L('성문이 80%로 시작', 'Gate starts at 80%'), L('보상 선택지 −1', 'One fewer reward choice'), L('보스에게 변주 2개', 'Bosses gain two mutators'), L('적 능력치 추가 +15%', 'Foe stats +15% more'),
];

export function makeMap(seed: number, act: number): TourNode[] {
  const r = new Rng(hash(seed, 'map', act)), nodes: TourNode[] = [], rows: TourNode[][] = [], pool = [[1, 2, 3], [4, 5, 6], [6, 7, 8]][act]; let id = 0;
  for (let y = 0; y < ROWS; y++) { const n = y === 0 ? 3 : 2 + r.int(3), row: TourNode[] = []; for (let c = 0; c < n; c++) { const k = r.next(); const kind: NodeKind = y === 0 ? 'battle' : y === ROWS - 1 ? 'rest' : y === 3 && c === 0 ? 'shop' : y === 4 && c === n - 1 ? 'elite' : k < 0.5 ? 'battle' : k < 0.72 ? 'event' : k < 0.86 && y > 1 ? 'elite' : k < 0.94 ? 'shop' : 'rest'; const nd = { id: id++, row: y, col: n === 1 ? 0.5 : c / (n - 1), kind, next: [], region: r.pick(pool) }; row.push(nd); nodes.push(nd); } rows.push(row); }
  const boss: TourNode = { id: id++, row: ROWS, col: 0.5, kind: 'boss', next: [], region: pool[pool.length - 1 - (act < 2 ? r.int(2) : 0)] }; nodes.push(boss); rows.push([boss]);
  for (let y = 0; y < ROWS; y++) { const a = rows[y], b = rows[y + 1]; for (const n of a) { const near = [...b].sort((p, q) => Math.abs(p.col - n.col) - Math.abs(q.col - n.col)); n.next = near.slice(0, b.length > 1 && r.chance(0.55) ? 2 : 1).map(x => x.id); } for (const m of b) if (!a.some(n => n.next.includes(m.id))) [...a].sort((p, q) => Math.abs(p.col - m.col) - Math.abs(q.col - m.col))[0].next.push(m.id); }
  return nodes;
}
export function startTour(seed: number, asc: number, bandId: string): TourRun {
  const b = BANDS.find(b => b.id === bandId)!; return { seed, asc, act: 0, nodes: makeMap(seed, 0), at: -1, done: [], deck: b.cards.map(id => ({ id, lv: 12, evo: 0 })), encores: [b.encore], gold: asc >= 2 ? 40 : 90, gate: asc >= 7 ? 0.8 : 1, phase: 'map', offer: [], event: '', shop: [], battles: 0, won: false, maestro: b.maestro, band: b.id };
}
export const reachable = (t: TourRun) => t.at < 0 ? t.nodes.filter(n => n.row === 0).map(n => n.id) : t.nodes[t.at].next;
const sub = (t: TourRun, k: string) => new Rng(hash(t.seed, t.act, t.at, k, t.battles));

/** Average tuned foe power for a region, converted to a given card level. */
export function regionPower(region: number, level: number) { const s = STAGES.filter(s => s.region === region && !s.boss && s.goal.k === 'siege'), p = s.map(x => stageConfig(x, false).power.hp * levelMul(level) / levelMul(expectedLevel(stageIndex(x)))); return Math.exp(p.reduce((a, b) => a + Math.log(b), 0) / p.length); }
const FOES_OF = (region: number) => [...new Set(STAGES.filter(s => s.region === region).flatMap(s => s.foes))];
const depth = (t: TourRun) => t.act * (ROWS + 1) + Math.max(0, t.nodes[t.at]?.row ?? 0);
export function tourMutators(t: TourRun): string[] { const n = t.nodes[t.at], k = (t.asc >= 5 ? 1 : 0) + (t.asc >= 3 && n.kind === 'elite' ? 1 : 0) + (t.asc >= 9 && n.kind === 'boss' ? 1 : 0) + (n.kind === 'elite' ? 1 : 0); return sub(t, 'mut').shuffle(MUTATORS.map(m => m.id)).slice(0, k); }
export function tourConfig(t: TourRun): BattleConfig {
  const n = t.nodes[t.at], r = sub(t, 'cfg'), d = depth(t), lv = 11 + d * 1.35, reg = REGIONS[n.region - 1], boss = n.kind === 'boss', lanes = boss ? 2 : 1 + r.int(d < 3 ? 2 : 3), foes = r.shuffle(FOES_OF(n.region)).slice(0, boss ? 3 : 3 + r.int(2)), theme = boss ? 'boss' : r.pick(['pack', 'mixed', 'split', 'elite', 'air', 'bomb']);
  const p = regionPower(n.region, lv) * ([0.36, 0.56, 0.95][t.act] + n.row * [0.025, 0.028, 0.065][t.act]) * (n.kind === 'elite' ? 1.18 : 1) * (t.asc >= 1 ? 1.06 : 1) * (t.asc >= 10 ? 1.15 : 1), like = STAGES.filter(s => s.region === n.region && s.gim.length && s.lanes >= lanes), gim = like.length && r.chance(0.6) ? r.pick(like).gim.filter(g => !('lane' in g) || g.lane < lanes) : [];
  const goal: Goal = boss ? { k: 'boss' } : r.chance(0.2) ? { k: 'survive', t: 100 } : { k: 'siege' }, muts = tourMutators(t).map(id => MUTATORS.find(m => m.id === id)!), len = 32;
  const mods: ModSource[] = [...t.encores.map(e => ENCORE[e]).map(e => ({ eff: e.eff, rules: e.rules, sect: e.sect })), ...muts.flatMap(m => m.mod ?? [])];
  return { seed: hash(t.seed, t.act, t.at, 'battle'), region: n.region, lanes, len, baseHp: Math.round(700 + d * 90), enemyHp: Math.round((760 + d * 62) * p * (n.kind === 'elite' ? 1.3 : 1)), power: { hp: p, atk: Math.pow(p, 0.85) }, waves: compose(foes, theme, lanes, hash(t.seed, t.act, t.at, 'w'), { boss: boss ? reg.boss : undefined, dur: goal.k === 'survive' ? 100 : 110, goal, density: 1.05 + d * 0.02 }), gim: [...gim, ...muts.flatMap(m => m.gim ?? [])], flags: lanes > 1 && r.chance(0.5) ? [{ lane: r.int(lanes), x: 16, kind: 'stage', v: 3 }] : [], goal, deck: t.deck.map(c => ({ id: c.id, level: c.lv, evo: c.evo })), maestro: t.maestro, mods, gate: t.gate };
}
const pickEncores = (t: TourRun, r: Rng, n: number, min = 1) => { const left = ENCORES.filter(e => !t.encores.includes(e.id) && e.tier >= min), out: string[] = []; while (out.length < n && left.length) { const w = left.map(e => e.tier === 1 ? 10 : e.tier === 2 ? 6 : 1.5 + t.act * 1.5); let x = r.next() * w.reduce((a, b) => a + b, 0), i = 0; while ((x -= w[i]) > 0 && i < left.length - 1) i++; out.push(left.splice(i, 1)[0].id); } return out; };
const petOffer = (t: TourRun, r: Rng): Offer => { const pool = PET_LIST.filter(p => p.cost <= 170 + t.act * 90), own = t.deck.map(c => c.id), p = t.deck.length >= DECK_MAX ? r.pick(own) : r.pick(pool).id; return { k: 'pet', id: p, lv: 11 + Math.round(depth(t) * 1.1) }; };

export function enter(t: TourRun, id: number): boolean {
  if (t.phase !== 'map' || !reachable(t).includes(id)) return false; t.at = id; const k = t.nodes[id].kind, r = sub(t, 'node');
  if (k === 'battle' || k === 'elite' || k === 'boss') t.phase = 'battle'; else if (k === 'event') { t.phase = 'event'; t.event = r.pick(EVENTS.filter(e => !t.done.includes(-e.n))).id; } else if (k === 'rest') t.phase = 'rest';
  else { t.phase = 'shop'; const up = t.asc >= 6 ? 1.25 : 1, pr = (o: Offer) => Math.round((o.k === 'encore' ? [0, 60, 95, 150][ENCORE[o.id].tier] : 65) * up); t.shop = [...pickEncores(t, r, 3).map((id): Offer => ({ k: 'encore', id })), petOffer(t, r), petOffer(t, r)].map(item => ({ item, price: pr(item), sold: false })); } return true;
}
function leave(t: TourRun) { t.done.push(t.at); const n = t.nodes[t.at]; if (n.kind === 'boss') { if (t.act >= 2) { t.phase = 'over'; t.won = true; return; } t.act++; t.nodes = makeMap(t.seed, t.act); t.at = -1; t.done = t.done.filter(x => x < 0); } t.phase = 'map'; }
export function battleDone(t: TourRun, b: Battle) {
  t.battles++; if (!b.win) { t.phase = 'over'; t.gate = 0; return; } t.gate = Math.min(1, Math.max(0.05, b.baseHp / b.baseMax)); const n = t.nodes[t.at], r = sub(t, 'loot'), c = 3 - (t.asc >= 8 ? 1 : 0);
  t.gold += Math.round((n.kind === 'elite' ? 55 : n.kind === 'boss' ? 90 : 32) + r.int(12)); if (n.kind === 'boss') t.gate = Math.min(1, t.gate + 0.35);
  if (n.kind === 'boss') t.offer = pickEncores(t, r, c, 3).map(id => ({ k: 'encore', id })); else if (n.kind === 'elite') t.offer = pickEncores(t, r, c, 2).map(id => ({ k: 'encore', id })); else { const e = pickEncores(t, r, 2); t.offer = [petOffer(t, r), ...e.map((id): Offer => ({ k: 'encore', id }))].slice(0, c); }
  if (!t.offer.length) t.offer = [{ k: 'gold', n: 80 }]; t.phase = 'reward';
}
export function gainOffer(t: TourRun, o: Offer) { if (o.k === 'gold') t.gold += o.n; else if (o.k === 'encore') { if (!t.encores.includes(o.id)) t.encores.push(o.id); } else { const c = t.deck.find(c => c.id === o.id); if (c) { c.lv += 4; if (!c.evo) c.evo = 1 + (hash(t.seed, o.id) & 1) as 1 | 2; } else if (t.deck.length < DECK_MAX) t.deck.push({ id: o.id, lv: o.lv, evo: 0 }); } }
export function takeReward(t: TourRun, i: number) { if (t.phase !== 'reward') return; const o = t.offer[i]; if (o) gainOffer(t, o); else t.gold += 25; t.offer = []; for (const c of t.deck) c.lv += 1; leave(t); }
export function buy(t: TourRun, i: number) { const s = t.shop[i]; if (t.phase !== 'shop' || !s || s.sold || t.gold < s.price) return false; t.gold -= s.price; s.sold = true; gainOffer(t, s.item); return true; }
export const repairPrice = (t: TourRun) => Math.round(45 * (t.asc >= 6 ? 1.25 : 1));
export function repair(t: TourRun) { const p = repairPrice(t); if (t.gold < p || t.gate >= 1) return false; t.gold -= p; t.gate = Math.min(1, t.gate + 0.3); return true; }
export const leaveShop = (t: TourRun) => { if (t.phase === 'shop') leave(t); };
export function rest(t: TourRun, how: 'heal' | 'train', card = 0) { if (t.phase !== 'rest') return; if (how === 'heal') t.gate = Math.min(1, t.gate + (t.asc >= 4 ? 0.28 : 0.4)); else { const c = t.deck[card]; if (c) { c.lv += 6; if (!c.evo) c.evo = 1; } } leave(t); }

export type Out = ['gold', number] | ['gate', number] | ['encore', number] | ['lv', number] | ['pet'] | ['evo'] | ['lose'] | ['risk', number, Out[], Out[]];
export interface EventDef { id: string; n: number; name: L10n; text: L10n; pick: { say: L10n; out: Out[] }[] }
const E = (n: number, id: string, ko: string, en: string, tko: string, ten: string, ...pick: [string, string, Out[]][]): EventDef => ({ n, id, name: L(ko, en), text: L(tko, ten), pick: pick.map(([a, b, out]) => ({ say: L(a, b), out })) });
export const EVENTS: EventDef[] = [
  E(1, 'fan', '열성 팬', 'Devoted Fan', '커다란 꽃다발을 든 고슴도치가 길을 막습니다. "사인 한 장만요!"', 'A hedgehog with a huge bouquet blocks the road. "One autograph, please!"', ['정성껏 사인한다', 'Sign with care', [['gold', 45]]], ['즉석 공연을 한다', 'Play on the spot', [['lv', 2]]]),
  E(2, 'bridge', '낡은 다리', 'Rickety Bridge', '삐걱이는 다리 아래로 악기 상자가 하나 걸려 있습니다.', 'An instrument case dangles beneath a creaking bridge.', ['손을 뻗어 꺼낸다', 'Reach for it', [['risk', 0.6, [['encore', 2]], [['gate', -0.15]]]]], ['돌아서 간다', 'Take the long way', [['gate', 0.08]]]),
  E(3, 'luthier', '떠돌이 악기 장인', 'Wandering Luthier', '"그 악기, 소리가 울고 있구먼." 노인이 돋보기를 듭니다.', '"That instrument is weeping," says an old man, raising his loupe.', ['악기를 맡긴다', 'Hand it over', [['evo']]], ['현을 산다 (골드 40)', 'Buy strings (40 gold)', [['gold', -40], ['lv', 3]]]),
  E(4, 'silence', '조용한 마을', 'The Quiet Village', '아이들이 박수 치는 법을 잊었습니다.', 'The children have forgotten how to clap.', ['밤새 가르친다', 'Teach them all night', [['gate', -0.1], ['encore', 2]]], ['노래 하나만 남긴다', 'Leave them one song', [['gold', 30]]]),
  E(5, 'stray', '길 잃은 연주자', 'Stray Player', '악보를 거꾸로 든 동물이 울상을 짓고 있습니다.', 'An animal holding its sheet music upside down looks ready to cry.', ['함께 가자고 한다', 'Invite them along', [['pet']]], ['길만 알려준다', 'Point the way', [['gold', 35]]]),
  E(6, 'dice', '트럼프 너구리', 'Card-Sharp Raccoon', '"한 판 어때? 이기면 두 배야."', '"Fancy a round? Double if you win."', ['골드 50을 건다', 'Bet 50 gold', [['gold', -50], ['risk', 0.52, [['gold', 120]], []]]], ['구경만 한다', 'Just watch', []]),
  E(7, 'storm', '천둥 치는 밤', 'Thunderous Night', '천막이 날아가려 합니다!', 'The tent is about to blow away!', ['모두 붙잡는다', 'Everyone hold on', [['gate', -0.12], ['lv', 3]]], ['짐을 버리고 피한다', 'Drop the luggage', [['gold', -30]]]),
  E(8, 'mirror', '메아리 우물', 'Echo Well', '우물에 노래하니 더 나은 노래가 돌아옵니다.', 'Sing into the well and a better song comes back.', ['더 크게 부른다', 'Sing louder', [['risk', 0.5, [['encore', 3]], [['gate', -0.22]]]]], ['화음을 맞춘다', 'Harmonise', [['encore', 1]]]),
  E(9, 'picnic', '잔디밭 소풍', 'Picnic on the Green', '오늘은 아무도 쫓아오지 않습니다.', 'Nobody is chasing you today.', ['낮잠을 잔다', 'Take a nap', [['gate', 0.25]]], ['합주 연습을 한다', 'Rehearse', [['lv', 2]]]),
  E(10, 'poster', '포스터 분쟁', 'Poster Dispute', '경쟁 악단이 우리 포스터 위에 자기네 것을 붙였습니다.', 'A rival band pasted their poster over ours.', ['연주로 겨룬다', 'Battle of the bands', [['risk', 0.65, [['gold', 80], ['lv', 1]], [['gold', -25]]]]], ['함께 붙인다', 'Share the wall', [['gold', 25], ['gate', 0.05]]]),
  E(11, 'collector', '수집가의 제안', "The Collector's Offer", '"그 앙코르, 나에게 팔지 않겠나?"', '"Would you sell me one of those encores?"', ['하나 판다', 'Sell one', [['lose'], ['gold', 130]]], ['거절한다', 'Decline', []]),
  E(12, 'moonlight', '달빛 무대', 'Moonlit Stage', '버려진 무대에 아직 조명이 켜집니다.', 'On an abandoned stage the lights still work.', ['마지막 곡을 연주한다', 'Play one last song', [['gate', -0.08], ['encore', 2]]], ['조명을 떼어 판다', 'Sell the lights', [['gold', 70]]]),
];
export type Told = { k: Out[0]; n: number; id?: string };
export function choose(t: TourRun, i: number): Told[] {
  if (t.phase !== 'event') return []; const e = EVENTS.find(e => e.id === t.event)!, c = e.pick[i], r = sub(t, 'pick'), told: Told[] = []; if (!c) return [];
  const go = (o: Out) => { switch (o[0]) {
    case 'gold': { const n = Math.max(-t.gold, o[1]); t.gold += n; told.push({ k: 'gold', n }); break; } case 'gate': { const v = t.gate; t.gate = Math.min(1, Math.max(0.05, t.gate + o[1])); told.push({ k: 'gate', n: t.gate - v }); break; }
    case 'encore': { const id = pickEncores(t, r, 1, o[1])[0]; if (id) { t.encores.push(id); told.push({ k: 'encore', n: 1, id }); } break; } case 'lv': for (const c of t.deck) c.lv += o[1]; told.push({ k: 'lv', n: o[1] }); break;
    case 'pet': { const p = petOffer(t, r); if (p.k === 'pet') { gainOffer(t, p); told.push({ k: 'pet', n: 1, id: p.id }); } break; } case 'evo': { const c = t.deck.find(c => !c.evo) ?? t.deck[0]; if (!c.evo) c.evo = 1 + r.int(2) as 1 | 2; else c.lv += 5; told.push({ k: 'evo', n: 1, id: c.id }); break; }
    case 'lose': { const id = t.encores.splice(r.int(t.encores.length), 1)[0]; told.push({ k: 'lose', n: 1, id }); break; } case 'risk': (r.chance(o[1]) ? o[2] : o[3]).forEach(go); if (!told.length) told.push({ k: 'risk', n: 0 }); break; } };
  c.out.forEach(go); t.done.push(-e.n); leave(t); return told;
}
/** Pays the profile once and clears the run. */
export function settleTour(s: Save): { coins: number; scores: number; notes: number; acts: number } | null {
  const t = s.tour.run; if (!t || t.phase !== 'over') return null; const acts = t.won ? 3 : t.act, coins = Math.round((t.battles * 160 + acts * 700) * (1 + 0.12 * t.asc)), scores = acts * 4 + Math.floor(t.battles / 4) + (t.won ? 4 + t.asc : 0), notes = acts + (t.won ? 3 : 0);
  s.coins += coins; s.scores += scores; s.notes += notes; s.tour.acts = Math.max(s.tour.acts, acts); if (t.won) { s.tour.wins++; s.tour.bestAsc = Math.max(s.tour.bestAsc, t.asc); s.tour.asc = Math.min(10, Math.max(s.tour.asc, t.asc + 1)); } s.tour.run = null; return { coins, scores, notes, acts };
}

// ───────── daily show and endless ─────────
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
/** The daily shows are a set list of 180 programmes, each one play-tested by bots (tools/balance/daily.ts) so that no day is unwinnable or a walkover. */
export const DAILY_COUNT = 180;
export const dailyIndex = (day: string) => { const n = Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5); return Number.isFinite(n) ? ((n % DAILY_COUNT) + DAILY_COUNT) % DAILY_COUNT : 0; };
export function dailyConfig(day: string, power?: number): BattleConfig & { mutators: string[] } {
  const no = dailyIndex(day), pw = power ?? (dailyPower as number[])[no] ?? 1, r = new Rng(hash('daily', no)), region = 1 + r.int(8), lanes = 2 + r.int(2), foes = r.shuffle(FOES_OF(region)).slice(0, 4), theme = r.pick(['pack', 'mixed', 'split', 'elite', 'air']), mut = r.shuffle(MUTATORS).slice(0, 2), p = regionPower(region, 25) * 0.88, tank = r.pick(['dog', 'donkey', 'panda', 'elephant', 'hog']);
  const ids = [tank, ...r.shuffle(Object.keys(PETS).filter(x => x !== tank)).slice(0, 7)];
  return { mutators: mut.map(m => m.id), seed: hash('daily', no, 'b'), region, lanes, len: 34, baseHp: 2200, enemyHp: Math.round(4200 * p), power: { hp: p * 0.9 * pw, atk: Math.pow(p * 0.9 * pw, 0.85) }, waves: compose(foes, theme, lanes, hash('daily', no, 'w'), { dur: 140 }), gim: mut.flatMap(m => m.gim ?? []), flags: [{ lane: r.int(lanes), x: 17, kind: 'stage', v: 3 }], goal: { k: 'siege' }, deck: ids.map(id => ({ id, level: 25, evo: (1 + r.int(2)) as 1 | 2 })), maestro: r.shuffle(['drumroll', 'hymn', 'firework', 'flip', 'gather', 'spotlight', 'rubato', 'solo']).slice(0, 3), mods: mut.flatMap(m => m.mod ?? []) };
}
export function endlessConfig(seed: number, level: number, reach = 8): Omit<BattleConfig, 'deck' | 'maestro' | 'mods'> {
  const r = new Rng(seed), region = 1 + r.int(reach), lanes = 3, p = regionPower(region, level) * 0.75, waves = compose(r.shuffle(FOES_OF(region)), 'split', lanes, hash(seed, 'w'), { dur: 900, density: 1.1, goal: { k: 'survive', t: 1 } }); for (const w of waves) if (w.at < 130) w.mul = (w.mul ?? 1) * (0.45 + 0.55 * w.at / 130); REGIONS.forEach((g, i) => waves.push({ id: g.boss, at: 100 + i * 80, lane: r.int(3), n: 1, mul: 0.8 + i * 0.1 }));
  return { seed, region, lanes, len: 34, baseHp: Math.round(900 + level * 60), enemyHp: 1, power: { hp: p, atk: Math.pow(p, 0.85) }, waves, gim: [], flags: [{ lane: 1, x: 15, kind: 'stage', v: 4 }], goal: { k: 'survive', t: 1e9 }, endless: true };
}
