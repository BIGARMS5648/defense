/** 규칙의 기본 숫자 */
export { GATES, SPAWN, WALL } from './field';
export const MAXSTAR = 7, GROW = 1.95, MAXSTAR_LENT = 7;
/** 낙인을 몇 개까지 지닐 수 있는가 */
export const SLOT = (star: number): number => (star >= 6 ? 4 : star >= 4 ? 3 : 2);
/** 적의 체력이 웨이브마다 불어나는 비율. tools/dev/curve.ts로 재서 정한다. */
export const CURVE = { grow: 1.55, late: 1.32 };
export const TILE_COST = [20, 28, 38, 50, 64, 80, 98, 118, 140, 165, 190, 220, 250, 285, 320];
export const LV_STEP = 0.08;
/** 징집 등급: 올릴 때마다 별이 높은 용병이 온다. 줄마다 별 1, 2, 3, 4가 올 확률이다. */
export const LEVY = [[1, 0, 0, 0], [0.7, 0.3, 0, 0], [0.46, 0.4, 0.14, 0], [0.26, 0.4, 0.26, 0.08], [0.12, 0.32, 0.36, 0.2]];
export const LEVY_COST = [45, 80, 130, 200];
export const START_GOLD = 100, DRAFT_COST = 10, DRAFT_STEP = 0.24;
