// Profile save: versioned, checksummed, mirrored to a backup slot. A damaged file is never silently replaced.
import { MAESTRO } from '../data/meta';
import { START_PETS } from '../data/progress';
import type { TourRun } from './tour';
export interface PetSave { lv: number; evo: 0 | 1 | 2; own: [boolean, boolean]; awaken: boolean; used: number }
export interface DeckSave { name: string; cards: string[]; relics: string[]; maestro: string[] }
export interface Settings { master: number; music: number; sfx: number; shake: number; quality: 0 | 1 | 2; lang: 'ko' | 'en'; slow: boolean; colorblind: boolean; numbers: boolean; speed: number; pauseBlur: boolean; uiScale: number; keys: Record<string, string> }
export interface ExpedState { id: string; pets: string[]; left: number }
export interface Save {
  v: number; created: number; coins: number; scores: number; notes: number; pets: Record<string, PetSave>; decks: DeckSave[]; deck: number;
  stages: Record<string, { s: number; h: number; best?: number; tries: number }>; relics: string[]; maestro: string[]; recipes: Record<string, number>; foes: Record<string, number>;
  town: Record<string, number>; exped: ExpedState[]; ach: Record<string, number>; story: string[]; seen: string[]; offer: string[] | null;
  stats: { kills: number; falls: number; towers: number; wins: number; battles: number; perfect: number; floors: number; exped: number; unison: number; coins: number; time: number };
  tour: { run: TourRun | null; asc: number; wins: number; bestAsc: number; acts: number }; daily: { day: string; score: number; done: number }; endless: number; trials: string[]; settings: Settings;
}
export const SAVE_VERSION = 2;
export const DEFAULT_KEYS: Record<string, string> = { card1: 'Digit1', card2: 'Digit2', card3: 'Digit3', card4: 'Digit4', card5: 'Digit5', card6: 'Digit6', card7: 'Digit7', card8: 'Digit8', skill1: 'KeyQ', skill2: 'KeyW', skill3: 'KeyE', upgrade: 'KeyR', pause: 'Space', speed: 'KeyF', laneUp: 'ArrowUp', laneDown: 'ArrowDown', confirm: 'Enter' };
export function newSave(lang: 'ko' | 'en' = 'ko'): Save {
  return {
    v: SAVE_VERSION, created: Date.now(), coins: 120, scores: 0, notes: 0, pets: Object.fromEntries(START_PETS.map(p => [p, newPet()])), decks: [0, 1, 2, 3].map(i => ({ name: '', cards: i === 0 ? [...START_PETS] : [], relics: [], maestro: i === 0 ? ['drumroll'] : [] })), deck: 0,
    stages: {}, relics: [], maestro: MAESTRO.filter(m => m.price === 0).map(m => m.id), recipes: {}, foes: {}, town: {}, exped: [], ach: {}, story: [], seen: [], offer: null,
    stats: { kills: 0, falls: 0, towers: 0, wins: 0, battles: 0, perfect: 0, floors: 1, exped: 0, unison: 0, coins: 0, time: 0 }, tour: { run: null, asc: 0, wins: 0, bestAsc: 0, acts: 0 }, daily: { day: '', score: 0, done: 0 }, endless: 0, trials: [],
    settings: { master: 0.8, music: 0.7, sfx: 0.8, shake: 1, quality: 2, lang, slow: true, colorblind: false, numbers: true, speed: 1, pauseBlur: true, uiScale: 1, keys: { ...DEFAULT_KEYS } },
  };
}
export const newPet = (lv = 1): PetSave => ({ lv, evo: 0, own: [false, false], awaken: false, used: 0 });

const crc = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export const pack = (s: Save) => { const d = JSON.stringify(s); return JSON.stringify({ c: crc(d), d }); };
type Raw = Record<string, unknown>;
/** Step-by-step upgrades: MIGRATE[n] turns a version n save into n+1. */
const MIGRATE: Record<number, (s: Raw) => Raw> = { 1: s => ({ ...s, offer: null, endless: (s.endless as { best?: number } | undefined)?.best ?? 0, v: 2 }) };
function fill<T>(def: T, got: unknown): T {
  if (Array.isArray(def)) return (Array.isArray(got) ? got : def) as T; if (def === null || typeof def !== 'object') return (got === undefined || (def !== null && typeof got !== typeof def) || (typeof got === 'number' && !Number.isFinite(got)) ? def : got) as T;
  const g = (got && typeof got === 'object' ? got : {}) as Raw, out: Raw = { ...g }; for (const k of Object.keys(def as object)) out[k] = fill((def as Raw)[k], g[k]); return out as T;
}
export function unpack(text: string): Save {
  const box = JSON.parse(text) as { c: string; d: string }; if (typeof box.d !== 'string' || crc(box.d) !== box.c) throw new Error('checksum');
  let s = JSON.parse(box.d) as Raw; if (typeof s.v !== 'number') throw new Error('version'); if (s.v > SAVE_VERSION) throw new Error('newer'); while ((s.v as number) < SAVE_VERSION) s = MIGRATE[s.v as number](s);
  const out = fill(newSave(), s); for (const p of Object.values(out.pets)) { p.lv = Math.max(1, Math.min(50, Math.floor(p.lv) || 1)); p.own ??= [false, false]; } return out;
}
export interface Store { read(slot: 'main' | 'backup' | 'broken'): string | null; /** False means the copy did not reach the disk. */ write(slot: 'main' | 'backup' | 'broken', v: string): boolean | void }
export const webStore: Store = { read: k => { try { return localStorage.getItem('bremen.' + k); } catch { return null; } }, write: (k, v) => { try { localStorage.setItem('bremen.' + k, v); return true; } catch { return false; /* storage may be full or blocked; the session keeps running in memory */ } } };
export type LoadResult = { save: Save; status: 'new' | 'ok' | 'restored' | 'broken' | 'newer' };
export function load(store: Store, lang: 'ko' | 'en' = 'ko'): LoadResult {
  const main = store.read('main'), back = store.read('backup'); if (!main && !back) return { save: newSave(lang), status: 'new' };
  try { if (main) return { save: unpack(main), status: 'ok' }; } catch (e) { store.write('broken', main!); if ((e as Error).message === 'newer') return { save: newSave(lang), status: 'newer' }; }
  try { if (back) return { save: unpack(back), status: 'restored' }; } catch { /* both copies are damaged */ } return { save: newSave(lang), status: 'broken' };
}
/** The last good main copy moves to backup before the new one is written. Returns false when the new copy could not be written. */
export function persist(store: Store, s: Save): boolean { const old = store.read('main'); if (old) { try { unpack(old); store.write('backup', old); } catch { /* never overwrite a good backup with a bad main */ } } return store.write('main', pack(s)) !== false; }
