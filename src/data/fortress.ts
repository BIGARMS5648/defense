import type { L } from '../core/i18n';
/** 요새의 건물. desc의 {0}은 지금 단계의 효과 값이다. key가 전투 값이면 그대로 걸리고, 아니면 밖에서 쓴다. */
export interface Building { id: string; name: L; icon: string; model: string; desc: L; lore: L; per: number[]; cost: number[]; unlock: number }
const COST = [80, 160, 300, 500, 800, 1200, 1750, 2500, 3500, 4800];
const f = (id: string, ko: string, en: string, icon: string, model: string, dk: string, de: string, per: number[], k: number, unlock: number, lk: string, le: string): Building => ({ id, name: [ko, en], icon, model, desc: [dk, de], per, cost: COST.slice(0, per.length).map((x) => Math.round((x * k) / 10) * 10), unlock, lore: [lk, le] });
export const FORTRESS: Building[] = [
  f('wall', '바깥 성벽', 'Outer Wall', 'stone-wall', 'wall_a', '성벽 최대 체력 +{0}%', 'Wall max HP +{0}%', [6, 12, 19, 27, 36, 46, 58, 72, 88, 106], 1, 0, '무덤돌을 빼다 쌓았다. 항의하는 사람은 없었다.', 'Built with headstones. No one complained.'),
  f('yard', '훈련장', 'Drill Yard', 'crossed-swords', 'k_dummy', '모든 용병 공격력 +{0}%', 'All attack +{0}%', [4, 8, 13, 18, 24, 30, 37, 45, 54, 64], 1.1, 0, '허수아비에 왕관을 씌워 두면 다들 열심히 한다.', 'Put a crown on the dummy and everyone tries harder.'),
  f('vault', '군자금 금고', 'War Chest', 'locked-chest', 'k_chest_wood', '시작 금화 +{0}', '+{0} starting gold', [5, 10, 15, 20, 26, 32, 39, 47], 0.9, 1, '열쇠는 셋, 열쇠지기도 셋. 서로 말을 안 한다.', 'Three keys, three keepers. They do not speak.'),
  f('altar', '낙인 제단', 'Branding Altar', 'branded-hand', 'altar', '격상 확률 +{0}%', 'Ascension chance +{0}%', [0.6, 1.2, 1.9, 2.6, 3.4, 4.2, 5.1, 6], 1.2, 2, '비명은 계단 아래까지만 들린다.', 'The screams carry only as far as the stairs.'),
  f('forge', '인두 화로', 'Iron Brazier', 'flame', 'brazier', '징집한 용병이 낙인을 달고 올 확률 +{0}%', '+{0}% chance for drafts to carry a brand', [2, 4, 7, 10, 13, 16, 20, 24], 1, 3, '식은 적이 없다.', 'It has never gone cold.'),
  f('market', '암시장', 'Black Market', 'swap-bag', 'k_stall_cart_empty', '전투에서 얻는 은화 +{0}%', '+{0}% silver from battles', [5, 10, 16, 22, 29, 36, 44, 52], 1, 4, '훔친 물건만 판다. 그래서 값이 정직하다.', 'Everything is stolen, so the prices are honest.'),
  f('smithy', '대장간', 'Smithy', 'anvil', 'k_anvil_log', '좋은 장비가 나올 확률 +{0}%, 강화 한도 +1', '+{0}% better gear, enhancement cap +1', [8, 16, 25, 35, 46, 58, 71, 85, 100, 120], 1.15, 5, '대장장이는 눈이 멀었다. 소리만 듣고 두드린다.', 'The smith is blind and works by ear.'),
  f('bell', '경종탑', 'Alarm Bell', 'ringing-bell', 'bell', '지휘 기술 대기 시간 -{0}%', 'Command cooldowns -{0}%', [4, 8, 12, 16, 20, 24, 28, 32], 0.9, 6, '한 번 울리면 온 성이 깬다. 두 번 울리면 다들 기도한다.', 'One toll wakes the keep. Two, and they pray.'),
  f('sappers', '공병 막사', "Sappers' Barracks", 'war-pick', 'k_workbench', '시설의 위력 +{0}%, 시설 비용 -{1}%', 'Works +{0}% power, -{1}% cost', [8, 16, 25, 35, 46, 58, 71, 85], 1, 8, '문에 "두드리지 마시오"라고 적혀 있다. 이유도 적혀 있다.', 'The door says do not knock. It also says why.'),
  f('stakes', '목책', 'Palisade', 'wooden-fence', 'palisade', '잠긴 자리 {0}개를 열고 시작한다', 'Start with {0} locked cell(s) opened', [1, 2, 3, 4], 3.2, 10, '숲에서 베어 왔다. 숲은 아직 화가 나 있다.', 'Cut from the wood. The wood is still angry.'),
  f('archive', '필사실', 'Scriptorium', 'open-book', 'k_candlestick_triple', '유물을 다시 고를 기회 +{0}, 시작 원한 +{1}', '+{0} relic reroll(s), +{1} starting Grudge', [1, 1, 2, 2, 3], 2, 12, '쓰러진 이름을 모두 적는다. 잉크가 늘 모자란다.', 'They write down every fallen name. There is never enough ink.'),
  f('crypt', '납골당', 'Ossuary', 'tombstone', 'crypt', '원정에서 받는 전리품 +{0}%, 야영에서 회복하는 성벽 +{1}%', '+{0}% expedition spoils, camps repair {1}% more', [10, 20, 32, 45, 60], 1.6, 16, '돌아온 사람은 여기서 잔다. 돌아오지 못한 사람도.', 'Those who return sleep here. So do those who did not.'),
];
export const BUILDING: Record<string, Building> = Object.fromEntries(FORTRESS.map((x) => [x.id, x]));
export const effect = (town: Record<string, number>, id: string): number => { const l = town[id] ?? 0; return l ? BUILDING[id].per[l - 1] : 0; };
/** desc의 {1}에 들어가는 두 번째 값 */
export const second = (id: string, l: number): number => (id === 'sappers' ? l * 3 : id === 'archive' ? l * 8 : id === 'crypt' ? l * 5 : 0);
