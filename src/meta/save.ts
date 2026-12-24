import { ROSTER, START_ROSTER } from '../data/mercs';
import { FUSED, PALJAS } from '../data/palja';
import { RELICS } from '../data/relics';
import type { BattleConf, Cmd } from '../sim/battle';

export interface MercSave { lv: number; perk: 0 | 1 | 2 }
export interface StageSave { goals: number; best: number; hard: number }
export interface Settings { lang: 'ko' | 'en'; music: number; sfx: number; shake: number; numbers: boolean; flash: boolean; speed: number; quality: number; fullscreen: boolean; autoPause: boolean }
/** 하던 판. 씨앗과 조작 기록만 있으면 그대로 되살릴 수 있다. */
export interface Suspended { mode: 'stage' | 'endless' | 'daily'; stage: string; seed: number; hard: number; deck: BattleConf['deck']; kings: string[]; log: [number, Cmd][]; tick: number; build: number; town: Record<string, number> }
export interface Save {
  v: 1; coin: number; letter: number; mercs: Record<string, MercSave>; decks: string[][]; deck: number; kings: string[]; stages: Record<string, StageSave>; town: Record<string, number>; stats: Record<string, number>; ach: string[]; seen: string[]; story: string[];
  /** 아직 고르지 않은 구인 공고 */
  offers: string[][]; endless: number; daily: { day: string; score: number; done: boolean }; recent: string[]; settings: Settings; run: Suspended | null; created: number;
}
/** 규칙이 바뀌어 옛 기록을 그대로 되살릴 수 없게 되면 올린다. */
export const BUILD = 1;
export const newSave = (lang: 'ko' | 'en' = 'ko'): Save => ({
  v: 1, coin: 0, letter: 0, mercs: Object.fromEntries(START_ROSTER.map((id) => [id, { lv: 1, perk: 0 as const }])), decks: [[...START_ROSTER], [], []], deck: 0, kings: ['thunder', 'freeze'], stages: {}, town: {}, stats: {}, ach: [], seen: [], story: [], offers: [], endless: 0, daily: { day: '', score: 0, done: false }, recent: [],
  settings: { lang, music: 0.7, sfx: 0.8, shake: 1, numbers: true, flash: true, speed: 1, quality: 1, fullscreen: false, autoPause: true }, run: null, created: Date.now(),
});
/** 읽어 온 저장을 지금 형식에 맞춘다. 없는 칸은 채우고 이상한 값은 버린다. */
export function migrate(raw: unknown): Save {
  const n = newSave(); if (!raw || typeof raw !== 'object') return n; const r = raw as Partial<Save>, s: Save = { ...n, ...r, settings: { ...n.settings, ...(r.settings ?? {}) }, daily: { ...n.daily, ...(r.daily ?? {}) }, v: 1 };
  const mercs: Save['mercs'] = {}; for (const [id, m] of Object.entries(s.mercs ?? {})) if (ROSTER.includes(id) && m) mercs[id] = { lv: Math.min(10, Math.max(1, Math.floor(+m.lv || 1))), perk: ([0, 1, 2].includes(m.perk) ? m.perk : 0) as 0 | 1 | 2 }; for (const id of START_ROSTER) mercs[id] ??= { lv: 1, perk: 0 }; s.mercs = mercs;
  s.decks = [0, 1, 2].map((i) => [...new Set((Array.isArray(s.decks?.[i]) ? s.decks[i] : []).filter((id) => mercs[id]))].slice(0, 8)); if (s.decks[0].length < 8) s.decks[0] = [...START_ROSTER]; s.deck = [0, 1, 2].includes(s.deck) && s.decks[s.deck].length === 8 ? s.deck : 0;
  s.coin = Math.max(0, Math.floor(+s.coin || 0)); s.letter = Math.max(0, Math.floor(+s.letter || 0)); if (s.run && s.run.build !== BUILD) s.run = null; return s;
}
export interface Store { load(): Promise<string | null>; save(text: string): Promise<void> }
const KEY = 'fate-fixers';
/** 브라우저에서는 localStorage, 데스크톱 앱에서는 파일에 저장한다. 직전 저장도 한 벌 남겨 깨졌을 때 되돌린다. */
export const browserStore: Store = {
  load: async () => { for (const k of [KEY, `${KEY}.bak`]) { try { const t = localStorage.getItem(k); if (t) { JSON.parse(t); return t; } } catch { /* 다음 사본을 본다 */ } } return null; },
  save: async (t) => { try { const o = localStorage.getItem(KEY); if (o) localStorage.setItem(`${KEY}.bak`, o); localStorage.setItem(KEY, t); } catch { /* 저장 공간이 막힌 환경에서도 게임은 계속된다 */ } },
};
export const PALJA_ORDER = [...FUSED.flatMap((f) => [f.a, f.b]), ...PALJAS.map((p) => p.id)].filter((x, i, a) => a.indexOf(x) === i);
export const RELIC_ORDER = RELICS.map((r) => r.id);
