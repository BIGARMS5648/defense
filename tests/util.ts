import { Battle, type BattleConf } from '../src/sim/battle';
import type { Bot } from '../src/sim/bot';
import { STAGE } from '../src/data/stages';
import { START_ROSTER } from '../src/data/mercs';
export const one = (id: string, lv = 1, t5: 0 | 1 | 2 = 0, t15: 0 | 1 | 2 = 0): BattleConf['deck'][number] => ({ id, lv, t5, t15 });
export const conf = (o: Partial<BattleConf> = {}): BattleConf => ({ seed: 7, stage: STAGE['1-4'], deck: START_ROSTER.map((id) => one(id)), commander: 'valen', tactics: ['bolt', 'freeze'], diff: 0, abyss: 0, rules: [], ...o });
export const run = (b: Battle, s: number, bot?: Bot): void => { for (let i = 0; i < s * 30 && !b.over; i++) { bot?.think(b); b.step(); b.ev.length = 0; } };
/** 웨이브가 시작되지 않는 조용한 판 */
export const quiet = (o: Partial<BattleConf> = {}): Battle => { const b = new Battle(conf(o)); b.nextIn = 1e9; return b; };
/** 제자리에 선 적 하나 */
export const foe = (b: Battle, id: string, z = 5.5, lane = 8): ReturnType<Battle['spawn']> => { b.wave = Math.max(0, b.wave); b.waveTime = 0; const e = b.spawn(id, { z, lane }); e.speed = 0; return e; };
export const until = (b: Battle, f: () => boolean, s = 30): boolean => { for (let i = 0; i < s * 30 && !f(); i++) b.step(); return f(); };
