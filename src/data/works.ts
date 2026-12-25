import type { L } from '../core/i18n';
export type WorkId = 'thorns' | 'oil' | 'ballista' | 'beacon' | 'requiem' | 'chain';
export interface WorkDef { id: WorkId; name: L; icon: string; model: string; r: number; desc: L; up: L; v: [number, number, number]; tip: L; unlock: number }
/** 길 위에 짓는 시설. 용병에 쓸 금화와 다툰다. v는 단계별 값이고 desc의 {0}에 들어간다. unlock은 깬 전장 수. */
export const WORKS: WorkDef[] = [
  { id: 'thorns', name: ['가시밭', 'Thornfield'], icon: 'thorny-vine', model: 'thorns', r: 1.35, v: [30, 38, 46], desc: ['지나는 적을 {0}% 느리게 하고 계속 찌른다.', 'Slows foes by {0}% and keeps cutting them.'], up: ['둔화와 피해가 커진다', 'Stronger slow and damage'], tip: ['빠른 적과 떼로 오는 적에게', 'For fast foes and swarms'], unlock: 0 },
  { id: 'ballista', name: ['쇠뇌탑', 'Ballista'], icon: 'ballista', model: 'ballista', r: 6.5, v: [100, 170, 260], desc: ['가장 강한 적을 갑옷째 꿰뚫는다. 위력 {0}%.', 'Pierces armour on the strongest foe. Power {0}%.'], up: ['화살이 더 무겁고 빨라진다', 'Heavier, faster bolts'], tip: ['중갑과 정예, 군주에게', 'For armour, elites and lords'], unlock: 2 },
  { id: 'oil', name: ['기름 구덩이', 'Oil Pit'], icon: 'oil-drum', model: 'oilpit', r: 1.5, v: [100, 160, 240], desc: ['불이 닿으면 크게 타오른다. 위력 {0}%. 불탄 뒤 9초 동안 다시 고인다.', 'Erupts when fire touches it. Power {0}%. Refills in 9s.'], up: ['불길이 더 거세진다', 'A fiercer blaze'], tip: ['화염을 쓰는 용병과 함께', 'With mercenaries who use fire'], unlock: 6 },
  { id: 'beacon', name: ['봉화', 'Beacon'], icon: 'beacon', model: 'beacon', r: 3.6, v: [12, 20, 30], desc: ['숨은 적을 드러내고, 가까운 다섯 열의 공격력 +{0}%, 사거리 +1.', 'Reveals hidden foes. The five nearest columns gain +{0}% attack and +1 range.'], up: ['더 멀리, 더 밝게', 'Farther and brighter'], tip: ['암살자, 망령, 땅굴 벌레에게', 'For assassins, wraiths and tunnellers'], unlock: 10 },
  { id: 'chain', name: ['사슬 말뚝', 'Chain Post'], icon: 'crossed-chains', model: 'chaincol', r: 2.2, v: [1.6, 2.2, 3], desc: ['6초마다 가까운 적 넷을 {0}초 묶는다.', 'Every 6s, binds four nearby foes for {0}s.'], up: ['더 오래 묶는다', 'Binds longer'], tip: ['돌진하는 적과 공성추 앞에', 'For chargers and support foes'], unlock: 18 },
  { id: 'requiem', name: ['진혼비', 'Requiem Stone'], icon: 'tombstone', model: 'obelisk', r: 3.2, v: [0.12, 0.18, 0.26], desc: ['곁에서 쓰러진 적은 다시 일어나지 못하고, 모든 기술이 {0}초씩 앞당겨진다.', 'Foes that die near it never rise, and every skill charges {0}s.'], up: ['더 많은 혼을 재운다', 'Lays more souls to rest'], tip: ['되살아나는 적과 강령술사에게', 'For the undying and necromancers'], unlock: 26 },
];
export const WORK = Object.fromEntries(WORKS.map((w) => [w.id, w])) as Record<WorkId, WorkDef>;
/** 시설을 세울 수 있는 자리 [x, z] */
export const SITES: [number, number][] = [[-3, 7.3], [3, 7.3], [0, 9.9], [-3, 12.6], [3, 12.6]];
export const WORK_COST = [30, 55, 90];
