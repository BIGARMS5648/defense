import type { Rng } from '../src/core/rng';
import { COMMANDER } from '../src/data/command';
import { FORTRESS } from '../src/data/fortress';
import { ROSTER, START_ROSTER, type Role } from '../src/data/mercs';
import { STAGES } from '../src/data/stages';
import { Battle, type BattleConf } from '../src/sim/battle';
import { Bot } from '../src/sim/bot';
import { roll, stash, wearBest } from '../src/meta/gear';
import { baseConf, canBuild, commandersOf, ilvAt, learn, points, spent, tacticsOf } from '../src/meta/progress';
import { newSave, type Save } from '../src/meta/save';

/** i번째 전장에 처음 도착한 보통 플레이어의 저장을 어림잡아 만든다. 실제 성장 속도와 맞는지는 tests/meta.test.ts에서 확인한다. */
export const lvAt = (i: number): number => Math.min(20, 1 + Math.floor(i / 5));
export const townAt = (i: number, id: string): number => { const f = FORTRESS.find((x) => x.id === id)!; return Math.min(f.per.length, Math.max(0, Math.round(((i - f.unlock) / 64) * f.per.length * (id === 'wall' || id === 'yard' ? 0.8 : 0.6)))); };
export function expectedSave(i: number, r: Rng): Save {
  const s = newSave(), have = [...START_ROSTER, ...r.shuffle(ROSTER.filter((x) => !START_ROSTER.includes(x))).slice(0, Math.round(i * 0.5))], lv = lvAt(i);
  for (let k = 0; k < i; k++) s.stages[STAGES[k].id] = { goals: [k % 3 === 0 ? 7 : 3, 0, 0], best: 80 };
  for (const id of have) s.mercs[id] = { lv, t5: lv >= 5 ? (r.chance(0.5) ? 1 : 2) : 0, t15: lv >= 15 ? 1 : 0 };
  s.decks[0] = i < 3 ? [...START_ROSTER] : r.shuffle([...have]).slice(0, 8); for (const f of FORTRESS) if (canBuild(s, f.id)) s.town[f.id] = townAt(i, f.id);
  const cs = commandersOf(s), c = (s.commander = r.pick(cs)); for (let k = 0; k < 40 && spent(s, c) < points(s); k++) { const b = COMMANDER[c].branches[(k + (i % 3)) % 3]; for (const n of b.nodes) if (learn(s, c, n.id)) break; }
  s.tactics = r.shuffle([...tacticsOf(s)]).slice(0, 2); for (let k = Math.max(1, i - 12); k < i; k++) for (let n = 0; n < 2; n++) stash(s, roll(s, r, ilvAt(k, 0), 1 + i * 0.012)); for (const g of s.gear) g.up = Math.min(8, Math.floor(i / 11)); for (const role of ['guard', 'blade', 'shot', 'mage', 'helper'] as Role[]) wearBest(s, role); return s;
}
export const expected = (i: number, r: Rng): Omit<BattleConf, 'seed' | 'stage'> => baseConf(expectedSave(i, r));
/** 여유 있게 병력을 모으는 보통 사람 */
export const human = (): Bot => { const b = new Bot(1); b.keep = 10; return b; };
export function play(c: BattleConf, bot = human(), limit = 1500): Battle { const b = new Battle(c); while (!b.over && b.time < limit) { bot.think(b); b.step(); b.ev.length = 0; } return b; }
