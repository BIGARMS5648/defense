import type { L } from '../core/i18n';
import { modsText } from './mods';
import { ops, type Op } from './skills';

/** 적 쪽에 걸리는 배율. 난도, 심연 단계, 전장 규칙이 함께 바꾼다. */
export interface Foe { hp: number; spd: number; n: number; armor: number; dmg: number; gold: number; affix: number; boss: number; act: number }
export const baseFoe = (): Foe => ({ hp: 1, spd: 1, n: 1, armor: 1, dmg: 1, gold: 1, affix: 0, boss: 1, act: 1 });
export type Flag = 'night' | 'narrow' | 'ambush' | 'elites' | 'march' | 'norelic' | 'fury';
export interface Rule { id: string; name: L; icon: string; ops: Op[]; foe: Partial<Foe>; flags: Flag[]; desc: L; /** 플레이어에게 이로운 쪽이면 1, 불리하면 -1 */ side: -1 | 0 | 1 }
export function applyFoe(f: Foe, x: Partial<Foe>): void { for (const [k, v] of Object.entries(x) as [keyof Foe, number][]) f[k] = k === 'affix' ? f[k] + v : f[k] * v; }
const FW: Record<keyof Foe, [string, string]> = { hp: ['적의 체력', 'Enemy HP'], spd: ['적의 속도', 'Enemy speed'], n: ['적의 수', 'Enemy numbers'], armor: ['적의 갑옷', 'Enemy armour'], dmg: ['성벽이 받는 피해', 'Wall damage'], gold: ['적이 주는 금화', 'Gold from foes'], affix: ['정예의 특성', 'Elite traits'], boss: ['부관과 군주의 체력', 'Boss HP'], act: ['군주가 기술을 쓰는 빈도', 'Lord skill rate'] };
const FLAG: Record<Flag, L> = {
  night: ['밤이라 먼 사거리가 25% 준다. 봉화가 밝힌 열은 괜찮다', 'Night cuts long range by 25%, except in columns lit by a beacon'], narrow: ['모든 적이 가운데 문으로만 온다', 'Every foe comes through the middle gate'], ambush: ['웨이브마다 빠른 적 한 무리가 다른 문으로 늦게 온다', 'A late pack of fast foes hits another gate each wave'], elites: ['웨이브마다 정예가 하나 더 온다', 'An extra elite every wave'], march: ['웨이브 사이의 쉬는 시간이 절반이다', 'Half the time between waves'], norelic: ['유물이 두 번에 한 번만 나온다', 'Relics come half as often'], fury: ['군주가 처음부터 분노해 있다', 'Lords start enraged'],
};
export const foeText = (x: Partial<Foe>): L => { const t = (Object.entries(x) as [keyof Foe, number][]).map(([k, v]): L => { if (k === 'affix') return [`${FW[k][0]} +${v}`, `${FW[k][1]} +${v}`]; const d = Math.round((v - 1) * 100); return [`${FW[k][0]} ${d < 0 ? '-' : '+'}${Math.abs(d)}%`, `${FW[k][1]} ${d < 0 ? '-' : '+'}${Math.abs(d)}%`]; }); return [t.map((a) => a[0]).join(', '), t.map((a) => a[1]).join(', ')]; };
const rule = (id: string, ko: string, en: string, icon: string, side: Rule['side'], foe: Partial<Foe>, o = '', flags: Flag[] = []): Rule => {
  const list = ops(o), parts: L[] = [...flags.map((f) => FLAG[f]), ...(Object.keys(foe).length ? [foeText(foe)] : []), ...(list.length ? [modsText(list)] : [])];
  return { id, name: [ko, en], icon, ops: list, foe, flags, side, desc: [parts.map((x) => x[0]).join('. '), parts.map((x) => x[1]).join('. ')] };
};
/** 전장, 원정, 오늘의 전장에 걸리는 규칙 */
export const RULES: Rule[] = [
  rule('night', '긴 밤', 'Long Night', 'moon', -1, {}, '', ['night']), rule('narrow', '외길', 'One Road', 'road', 0, { hp: 0.92 }, '', ['narrow']), rule('ambush', '기습', 'Ambush', 'hidden', -1, {}, '', ['ambush']), rule('march', '강행군', 'Forced March', 'walk', -1, { gold: 1.2 }, '', ['march']),
  rule('swarm', '쇄도', 'The Flood', 'ant', 0, { n: 1.6, hp: 0.64, gold: 0.66 }), rule('titans', '거인들', 'Titans', 'giant', 0, { n: 0.5, hp: 2, armor: 1.4, gold: 2 }), rule('frenzied', '피에 취한 자들', 'Blood-Drunk', 'burning-embers', -1, { spd: 1.25, hp: 0.9 }), rule('hunted', '정예 사냥', 'Elite Hunt', 'crowned-skull', 0, { gold: 1.1 }, '', ['elites']),
  rule('famine', '기근', 'Famine', 'wheat', -1, { gold: 0.7 }, 'freeDraft+1'), rule('silence', '침묵의 땅', 'Silent Ground', 'silenced', 0, {}, 'cdr+-0.3 atk+0.25'), rule('glass', '금 간 성벽', 'Cracked Wall', 'broken-wall', 0, {}, 'wallMax+-0.35 atk+0.3'), rule('feud', '오래된 원한', 'Old Grudges', 'despair', 1, {}, 'grudgeGain+1 brandN+1'),
  rule('works', '공병의 전장', "Sapper's Field", 'war-pick', 1, { armor: 1.15 }, 'workCost*0.6 workDmg*1.3'), rule('omen', '붉은 달', 'Red Moon', 'evil-moon', 1, { hp: 1.12 }, 'ascend+0.12'),
];
export const RULE: Record<string, Rule> = Object.fromEntries(RULES.map((x) => [x.id, x]));
export const DIFFS: { id: string; name: L; color: string; desc: L; foe: Partial<Foe>; flags: Flag[] }[] = [
  { id: 'normal', name: ['일반', 'Normal'], color: '#b9b2a2', desc: ['처음 지나는 길이다', 'The road, for the first time'], foe: {}, flags: [] },
  { id: 'nightmare', name: ['악몽', 'Nightmare'], color: '#b8863c', foe: { hp: 2.4, spd: 1.06, armor: 1.15, affix: 1, act: 1.2, dmg: 1.4 }, flags: [], desc: ['더 단단하고 빠르다. 정예의 특성이 하나 늘고 군주가 기술을 자주 쓴다. 더 좋은 장비가 나온다', 'Tougher and faster. Elites gain a trait and lords act more. Better gear drops'] },
  { id: 'hell', name: ['지옥', 'Hell'], color: '#a8322a', foe: { hp: 6.5, spd: 1.12, armor: 1.3, affix: 2, act: 1.45, dmg: 2 }, flags: ['fury'], desc: ['군주가 처음부터 분노해 있다. 세트와 전설 장비는 여기서 가장 잘 나온다', 'Lords start enraged. The best place for set and legendary gear'] },
];
/** 심연 균열의 단계. 앞 단계의 조건이 모두 쌓인다. */
export const ABYSS: Rule[] = [
  rule('a1', '', '', '', -1, { hp: 1.15 }), rule('a2', '', '', '', -1, { spd: 1.05 }), rule('a3', '', '', '', -1, {}, 'costMul*1.1'), rule('a4', '', '', '', -1, { affix: 1 }), rule('a5', '', '', '', -1, { act: 1.25, boss: 1.15 }),
  rule('a6', '', '', '', -1, { hp: 1.18 }), rule('a7', '', '', '', -1, {}, 'wallMax+-0.12'), rule('a8', '', '', '', -1, { gold: 0.9 }), rule('a9', '', '', '', -1, { armor: 1.25 }), rule('a10', '', '', '', -1, {}, '', ['elites']),
  rule('a11', '', '', '', -1, { hp: 1.2 }), rule('a12', '', '', '', -1, { n: 1.12 }), rule('a13', '', '', '', -1, {}, 'tacCd*1.25'), rule('a14', '', '', '', -1, { spd: 1.06, dmg: 1.2 }), rule('a15', '', '', '', -1, { boss: 1.25 }, '', ['fury']),
  rule('a16', '', '', '', -1, { hp: 1.25 }), rule('a17', '', '', '', -1, {}, 'refund*0.5 grudgeGain*0.75'), rule('a18', '', '', '', -1, {}, '', ['norelic']), rule('a19', '', '', '', -1, {}, '', ['ambush']), rule('a20', '', '', '', -1, { hp: 1.35, dmg: 1.3 }),
];
