import type { L } from '../core/i18n';
import type { BattleConf } from '../sim/battle';
export interface Building { id: string; name: L; icon: string; model: string; desc: L; per: number[]; cost: number[] }
/** 마을 건물. desc의 {0}은 지금 단계의 효과 값이다. */
export const TOWN: Building[] = [
  { id: 'mason', name: ['성벽 공방', 'Masonry'], icon: 'stone-wall', model: 'p_m_watchtower', desc: ['성벽 최대 체력 +{0}%', 'Wall max HP +{0}%'], per: [6, 12, 19, 27, 36, 46, 58, 72], cost: [60, 120, 220, 360, 560, 820, 1150, 1600] },
  { id: 'gym', name: ['훈련장', 'Training Yard'], icon: 'biceps', model: 'p_m_barracks', desc: ['모든 용병 공격력 +{0}%', 'All attack +{0}%'], per: [4, 8, 13, 18, 24, 30, 37, 45], cost: [70, 140, 250, 400, 620, 900, 1250, 1750] },
  { id: 'vault', name: ['금고', 'Vault'], icon: 'gold-bar', model: 'p_m_mine', desc: ['시작 금화 +{0}', '+{0} starting gold'], per: [5, 10, 15, 20, 26, 32, 39, 47], cost: [50, 100, 190, 320, 500, 740, 1050, 1450] },
  { id: 'seer', name: ['점복이네 점집', "Seer's Hut"], icon: 'crystal-ball', model: 'p_m_well', desc: ['대박 합성 확률 +{0}%', 'Jackpot merge chance +{0}%'], per: [0.6, 1.2, 1.9, 2.6, 3.4, 4.2, 5.1, 6], cost: [80, 160, 280, 450, 680, 980, 1350, 1850] },
  { id: 'agency', name: ['인력 사무소', 'Job Agency'], icon: 'files', model: 'p_m_house', desc: ['소환한 용병이 팔자를 달고 올 확률 +{0}%', '+{0}% chance for summons to carry a Fate'], per: [2, 4, 7, 10, 13, 16, 20, 24], cost: [60, 130, 240, 390, 600, 880, 1200, 1650] },
  { id: 'market', name: ['시장', 'Market'], icon: 'price-tag', model: 'p_m_market', desc: ['전투에서 버는 엽전 +{0}%', '+{0}% coins from battles'], per: [5, 10, 16, 22, 29, 36, 44, 52], cost: [60, 120, 210, 340, 530, 780, 1100, 1500] },
  { id: 'clock', name: ['시계탑', 'Clock Tower'], icon: 'clock-tower', model: 'p_m_mill', desc: ['왕의 참견 대기 시간 -{0}%', 'King skill cooldown -{0}%'], per: [4, 8, 12, 16, 20, 24, 28, 32], cost: [50, 110, 200, 330, 510, 750, 1050, 1400] },
  { id: 'lumber', name: ['목공소', 'Carpentry'], icon: 'wood-axe', model: 'p_m_lumbermill', desc: ['바깥 칸 {0}개를 열고 시작한다', 'Start with {0} outer tile(s) unlocked'], per: [1, 2, 3], cost: [240, 700, 1600] },
];
export const levelOf = (town: Record<string, number>, id: string): number => town[id] ?? 0;
export const effect = (town: Record<string, number>, id: string): number => { const b = TOWN.find((x) => x.id === id)!, l = levelOf(town, id); return l ? b.per[l - 1] : 0; };
/** 마을 단계가 전투에 주는 효과 */
export function townConf(town: Record<string, number>): Pick<BattleConf, 'town' | 'wall' | 'gold' | 'tiles' | 'atk'> {
  return { wall: 100 * (1 + effect(town, 'mason') / 100), atk: effect(town, 'gym') / 100, gold: effect(town, 'vault'), tiles: effect(town, 'lumber'), town: (m) => { m.jackpot += effect(town, 'seer') / 100; m.summonPalja += effect(town, 'agency') / 100; m.kingCd *= 1 - effect(town, 'clock') / 100; } };
}
