/** 전장의 크기. 규칙과 화면이 함께 쓴다. x는 좌우, z는 앞뒤(클수록 적 쪽)다. */
export const COLS = 9, ROWS = 4, CELLS = COLS * ROWS, WALL = 4.2, SPAWN = 17, LANE = 0.5, LANES = 17, DT = 1 / 30;
export const unitX = (c: number): number => c - (COLS - 1) / 2;
/** 적이 들어오는 문 셋의 가운데 줄 */
export const GATES = [2, 8, 14];
export const laneX = (l: number): number => (l - (LANES - 1) / 2) * LANE;
export const laneOf = (x: number): number => Math.max(0, Math.min(LANES - 1, Math.round(x / LANE + (LANES - 1) / 2)));
export const cellOf = (c: number, r: number): number => r * COLS + c;
/** 칸을 채우는 순서: 앞에서 뒤로, 가운데에서 바깥으로 */
export const ORDER = Array.from({ length: CELLS }, (_, i) => i).sort((a, b) => Math.floor(b / COLS) - Math.floor(a / COLS) || Math.abs((a % COLS) - 4) - Math.abs((b % COLS) - 4) || a - b);
/** 처음부터 열려 있는 가운데 21칸 */
export const startsOpen = (c: number, r: number): boolean => c > 0 && c < COLS - 1 && r > 0;
