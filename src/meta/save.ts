import { BRANDS, GREATS } from '../data/brands';
import { COMMANDER } from '../data/command';
import { BASE, SET, UNIQUE, type Slot } from '../data/gear';
import { ROSTER, START_ROSTER, type Role } from '../data/mercs';
import { RELICS } from '../data/relics';
import type { BattleConf, Cmd } from '../sim/battle';
import type { Contract } from './contracts';
import type { Expedition } from './expedition';

export interface MercSave { lv: number; t5: 0 | 1 | 2; t15: 0 | 1 | 2 }
/** goals는 난도마다 하나씩, 이룬 목표를 비트로 적는다. */
export interface StageSave { goals: [number, number, number]; best: number }
export interface GearItem { uid: number; base: string; rar: number; ilv: number; up: number; aff: { k: string; r: number }[]; uniq?: string; set?: string; lock?: boolean }
export interface Settings { lang: 'ko' | 'en'; music: number; sfx: number; shake: number; numbers: boolean; flash: boolean; speed: number; quality: number; fullscreen: boolean; autoPause: boolean }
export type Mode = 'stage' | 'abyss' | 'endless' | 'daily' | 'gauntlet' | 'exp';
/** 하던 판. 판을 만든 값과 조작 기록만 있으면 그대로 되살릴 수 있다. */
export interface Suspended { mode: Mode; id: string; diff: number; conf: BattleConf; log: [number, Cmd][]; tick: number; build: number; day?: string }
export type Worn = Record<Role, Partial<Record<Slot, number>>>;
export interface Save {
  v: 2; silver: number; seal: number; iron: number; mercs: Record<string, MercSave>; decks: string[][]; deck: number; commander: string; tactics: string[]; tree: Record<string, Record<string, number>>;
  stages: Record<string, StageSave>; town: Record<string, number>; gear: GearItem[]; worn: Worn; nextGear: number; stats: Record<string, number>; ach: string[]; seen: string[]; story: string[];
  /** 아직 고르지 않은 지원자 명단 */ offers: string[][]; abyss: number; endless: number; gauntlet: number; daily: { day: string; score: number; done: boolean };
  contracts: { day: string; week: string; list: Contract[] }; exp: Expedition | null; settings: Settings; run: Suspended | null; created: number;
}
/** 규칙이 바뀌어 옛 기록을 그대로 되살릴 수 없게 되면 올린다. */
export const BUILD = 100;
export const BAG = 150;
const noWorn = (): Worn => ({ guard: {}, blade: {}, shot: {}, mage: {}, helper: {} });
export const newSave = (lang: 'ko' | 'en' = 'ko'): Save => ({
  v: 2, silver: 0, seal: 0, iron: 0, mercs: Object.fromEntries(START_ROSTER.map((id) => [id, { lv: 1, t5: 0 as const, t15: 0 as const }])), decks: [[...START_ROSTER], [], [], []], deck: 0, commander: 'valen', tactics: ['bolt', 'freeze'], tree: {},
  stages: {}, town: {}, gear: [], worn: noWorn(), nextGear: 1, stats: {}, ach: [], seen: [], story: [], offers: [], abyss: 0, endless: 0, gauntlet: 0, daily: { day: '', score: 0, done: false }, contracts: { day: '', week: '', list: [] }, exp: null,
  settings: { lang, music: 0.8, sfx: 0.9, shake: 1, numbers: true, flash: true, speed: 1, quality: 1, fullscreen: false, autoPause: true }, run: null, created: Date.now(),
});
const int = (x: unknown, lo = 0, hi = 1e12): number => Math.min(hi, Math.max(lo, Math.floor(Number(x) || 0))), pick012 = (x: unknown): 0 | 1 | 2 => ([0, 1, 2].includes(x as number) ? (x as 0 | 1 | 2) : 0), obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** 읽어 온 저장을 지금 형식에 맞춘다. 없는 칸은 채우고 이상한 값은 버린다. */
export function migrate(raw: unknown): Save {
  const n = newSave(), r = obj(raw) as Partial<Save>; if (!raw || r.v !== 2) return n; const s: Save = { ...n, ...r, settings: { ...n.settings, ...obj(r.settings) }, daily: { ...n.daily, ...obj(r.daily) }, v: 2 };
  s.mercs = {}; for (const [id, m] of Object.entries(obj(r.mercs)) as [string, MercSave][]) if (ROSTER.includes(id) && m) s.mercs[id] = { lv: int(m.lv, 1, 20), t5: pick012(m.t5), t15: pick012(m.t15) }; for (const id of START_ROSTER) s.mercs[id] ??= { lv: 1, t5: 0, t15: 0 };
  s.decks = [0, 1, 2, 3].map((i) => [...new Set((Array.isArray(r.decks?.[i]) ? r.decks![i] : []).filter((id) => s.mercs[id]))].slice(0, 8)); if (s.decks[0].length < 8) s.decks[0] = [...START_ROSTER]; s.deck = s.decks[int(s.deck, 0, 3)]?.length === 8 ? int(s.deck, 0, 3) : 0;
  if (!COMMANDER[s.commander]) s.commander = 'valen'; if (!Array.isArray(s.tactics) || s.tactics.length !== 2) s.tactics = n.tactics; s.tree = obj(s.tree) as Save['tree']; s.town = obj(s.town) as Save['town']; s.stats = obj(s.stats) as Save['stats'];
  s.stages = {}; for (const [id, x] of Object.entries(obj(r.stages)) as [string, StageSave][]) { const g = Array.isArray(x?.goals) ? x.goals : [0, 0, 0]; s.stages[id] = { goals: [int(g[0], 0, 7), int(g[1], 0, 7), int(g[2], 0, 7)], best: int(x?.best, 0, 100) }; }
  s.gear = (Array.isArray(r.gear) ? r.gear : []).filter((g) => g && BASE[g.base] && (!g.uniq || UNIQUE[g.uniq]) && (!g.set || SET[g.set]) && Array.isArray(g.aff)).slice(0, BAG + 40); const have = new Set(s.gear.map((g) => g.uid)), w = obj(r.worn) as Worn; s.worn = noWorn(); for (const k of Object.keys(s.worn) as Role[]) for (const sl of ['weapon', 'armor', 'charm'] as Slot[]) { const id = w[k]?.[sl]; if (id && have.has(id)) s.worn[k][sl] = id; } s.nextGear = Math.max(int(s.nextGear, 1), ...s.gear.map((g) => g.uid + 1));
  for (const k of ['silver', 'seal', 'iron', 'abyss', 'endless', 'gauntlet'] as const) s[k] = int(s[k]); for (const k of ['ach', 'seen', 'story', 'offers'] as const) if (!Array.isArray(s[k])) (s as unknown as Record<string, unknown>)[k] = []; if (!s.contracts || !Array.isArray(s.contracts.list)) s.contracts = n.contracts;
  if (s.run && s.run.build !== BUILD) s.run = null; if (s.exp && s.exp.build !== BUILD) s.exp = null; return s;
}
export interface Store { load(): Promise<string | null>; save(text: string): Promise<void> }
const KEY = 'branded-company';
/** 브라우저에서는 localStorage, 데스크톱 앱에서는 파일에 저장한다. 직전 저장도 한 벌 남겨 깨졌을 때 되돌린다. */
export const browserStore: Store = {
  load: async () => { for (const k of [KEY, `${KEY}.bak`]) { try { const t = localStorage.getItem(k); if (t) { JSON.parse(t); return t; } } catch { /* 다음 사본을 본다 */ } } return null; },
  save: async (t) => { try { const o = localStorage.getItem(KEY); if (o) localStorage.setItem(`${KEY}.bak`, o); localStorage.setItem(KEY, t); } catch { /* 저장 공간이 막힌 환경에서도 게임은 계속된다 */ } },
};
export const BRAND_ORDER = [...GREATS.flatMap((f) => [f.a, f.b]), ...BRANDS.map((p) => p.id)].filter((x, i, a) => a.indexOf(x) === i);
export const RELIC_ORDER = RELICS.map((r) => r.id);
