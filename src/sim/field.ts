/** 전장의 크기. 규칙과 화면이 함께 쓴다. x는 좌우, z는 앞뒤(클수록 적 쪽)다. */
export const COLS = 9, ROWS = 4, WALL = 4.2, SPAWN = 17, LANE = 0.5, LANES = 17;
export const unitX = (c: number): number => c - (COLS - 1) / 2;
/** 적이 들어오는 문 셋의 가운데 줄 */
export const GATES = [2, 8, 14];
export const laneX = (l: number): number => (l - (LANES - 1) / 2) * LANE;
