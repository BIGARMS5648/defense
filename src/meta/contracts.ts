import type { L } from '../core/i18n';
import { hash, sub } from '../core/rng';
import type { Save } from './save';

/** 의뢰. from은 받았을 때의 누적 기록이고, 그 뒤로 쌓인 만큼이 진행이다. */
export interface Contract { id: string; n: number; from: number; week: boolean; done: boolean }
interface Kind { id: string; stat: string; text: L; day: [number, number]; icon: string }
export const KINDS: Kind[] = [
  { id: 'kills', stat: 'kills', text: ['적 {0}명을 쓰러뜨린다', 'Defeat {0} foes'], day: [250, 500], icon: 'crossed-sabres' }, { id: 'merges', stat: 'merges', text: ['{0}번 계승시킨다', 'Merge {0} times'], day: [60, 110], icon: 'two-shadows' }, { id: 'great', stat: 'great', text: ['대낙인을 {0}번 새긴다', 'Forge {0} Great Brands'], day: [2, 4], icon: 'branding-iron' }, { id: 'elites', stat: 'elites', text: ['정예 {0}명을 처치한다', 'Slay {0} elites'], day: [4, 8], icon: 'skull-mask' },
  { id: 'bossKills', stat: 'bossKills', text: ['군주나 부관을 {0}번 쓰러뜨린다', 'Bring down {0} lords or captains'], day: [1, 2], icon: 'crowned-skull' }, { id: 'reactions', stat: 'reactions', text: ['속성 반응을 {0}번 일으킨다', 'Trigger {0} reactions'], day: [60, 140], icon: 'bubbling-flask' }, { id: 'built', stat: 'built', text: ['시설을 {0}번 짓는다', 'Build {0} works'], day: [4, 8], icon: 'war-pick' }, { id: 'calls', stat: 'calls', text: ['웨이브를 {0}번 일찍 부른다', 'Call {0} waves early'], day: [8, 16], icon: 'horn-call' },
  { id: 'wins', stat: 'wins', text: ['{0}번 이긴다', 'Win {0} battles'], day: [2, 4], icon: 'stone-wall' }, { id: 'tactics', stat: 'tactics', text: ['지휘 기술을 {0}번 쓴다', 'Use {0} commands'], day: [15, 30], icon: 'baton' }, { id: 'ascends', stat: 'ascends', text: ['격상을 {0}번 이룬다', 'Ascend {0} times'], day: [5, 10], icon: 'falling-star' }, { id: 'expNodes', stat: 'expNodes', text: ['원정에서 {0}마디를 지난다', 'Pass {0} expedition stops'], day: [3, 6], icon: 'treasure-map' },
];
export const KIND: Record<string, Kind> = Object.fromEntries(KINDS.map((k) => [k.id, k]));
export const progressOf = (s: Save, c: Contract): number => Math.min(c.n, Math.max(0, (s.stats[KIND[c.id].stat] ?? 0) - c.from));
export const payOf = (s: Save, c: Contract): { silver: number; iron: number; seal: number } => { const k = 1 + Object.keys(s.stages).length * 0.06; return c.week ? { silver: Math.round(420 * k), iron: Math.round(40 * k), seal: 2 } : { silver: Math.round(110 * k), iron: Math.round(9 * k), seal: 0 }; };
export const weekOf = (day: string): string => { const d = new Date(`${day}T00:00:00Z`), t = Math.floor(d.getTime() / 864e5) + 3; return `w${Math.floor(t / 7)}`; };
/** 날이나 주가 바뀌었으면 새 의뢰를 건다. 아직 원정이 열리지 않았으면 원정 의뢰는 빼고 뽑는다. */
export function refresh(s: Save, day: string, expedition: boolean): boolean {
  const week = weekOf(day), make = (key: string, w: boolean): Contract[] => { const r = sub(hash(key), 'contract'); return r.shuffle(KINDS.filter((k) => expedition || k.id !== 'expNodes')).slice(0, 3).map((k) => { const n = k.day[0] + Math.round((k.day[1] - k.day[0]) * r.next()); return { id: k.id, n: w ? Math.round(n * 5) : n, from: s.stats[k.stat] ?? 0, week: w, done: false }; }); };
  let ch = false; const c = s.contracts; if (c.day !== day) { c.day = day; c.list = [...c.list.filter((x) => x.week), ...make(`day:${day}`, false)]; ch = true; } if (c.week !== week) { c.week = week; c.list = [...c.list.filter((x) => !x.week), ...make(`week:${week}`, true)]; ch = true; } return ch;
}
export function claim(s: Save, i: number): boolean { const c = s.contracts.list[i]; if (!c || c.done || progressOf(s, c) < c.n) return false; const p = payOf(s, c); c.done = true; s.silver += p.silver; s.iron += p.iron; s.seal += p.seal; s.stats.contracts = (s.stats.contracts ?? 0) + 1; return true; }
