import type { L } from '../core/i18n';
export interface KingSkill { id: string; name: L; icon: string; cd: number; aim: 'none' | 'point' | 'unit'; desc: L; unlock: number }
/** 왕의 참견. unlock은 깬 판 수. */
export const KINGS: KingSkill[] = [
  { id: 'thunder', name: ['벼락 호통', 'Thunderous Scolding'], icon: 'lightning-storm', cd: 26, aim: 'point', unlock: 0, desc: ['고른 곳에 벼락을 떨어뜨려 큰 피해를 주고 기절시킨다.', 'Strikes an area with lightning: heavy damage and a stun.'] },
  { id: 'freeze', name: ['얼음땡', 'Freeze Tag'], icon: 'ice-cube', cd: 38, aim: 'none', unlock: 0, desc: ['모든 괴물이 3초 동안 멈춘다.', 'Every monster stops for 3s.'] },
  { id: 'overtime', name: ['야근 명령', 'Mandatory Overtime'], icon: 'whip', cd: 36, aim: 'none', unlock: 4, desc: ['모든 용병의 공격 속도가 7초 동안 70% 오른다.', 'All attack speed +70% for 7s.'] },
  { id: 'patch', name: ['성벽 땜질', 'Quick Patch'], icon: 'stone-wall', cd: 42, aim: 'none', unlock: 7, desc: ['성벽 체력을 18% 회복한다.', 'Repairs 18% of the wall.'] },
  { id: 'tax', name: ['세금 고지서', 'Tax Notice'], icon: 'receive-money', cd: 40, aim: 'none', unlock: 11, desc: ['8초 동안 괴물이 금화를 두 배로 준다.', 'Monsters drop double gold for 8s.'] },
  { id: 'push', name: ['밀어내기', 'Push Notice'], icon: 'wind-slap', cd: 32, aim: 'none', unlock: 15, desc: ['모든 괴물을 멀리 밀어낸다. 보스는 조금만 밀린다.', 'Pushes every monster far back. Bosses move a little.'] },
  { id: 'reroll', name: ['팔자 뒤집기', 'Flip Fate'], icon: 'cycle', cd: 24, aim: 'unit', unlock: 19, desc: ['용병 한 명을 같은 별의 다른 용병으로 바꾼다. 팔자는 남는다.', 'Turns one mercenary into another of the same star. Fates stay.'] },
  { id: 'copy', name: ['복사 계약', 'Carbon Copy'], icon: 'papers', cd: 60, aim: 'unit', unlock: 24, desc: ['별 4 이하 용병 한 명을 그대로 하나 더 만든다. 빈칸이 필요하다.', 'Duplicates a mercenary of 4 stars or less. Needs a free tile.'] },
];
export const KING: Record<string, KingSkill> = Object.fromEntries(KINGS.map((k) => [k.id, k]));
