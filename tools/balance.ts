import type { BattleConf } from '../src/sim/battle';
import type { Rng } from '../src/core/rng';
import { ROSTER, START_ROSTER } from '../src/data/mercs';

/** i번째 단계에 처음 도착한 보통 플레이어의 성장 상태를 어림잡는다. 실제 성장 속도와 맞는지는 tests/meta.test.ts에서 확인한다. */
export function expected(i: number, r: Rng): Pick<BattleConf, 'deck' | 'kings' | 'wall' | 'gold' | 'atk'> {
  const have = [...START_ROSTER, ...ROSTER.filter((x) => !START_ROSTER.includes(x)).slice(0, Math.round(i * 0.7))], lv = Math.min(10, 1 + Math.floor(i / 4));
  let deck = r.shuffle([...have]).slice(0, 8); if (i < 3) deck = [...START_ROSTER];
  return { deck: deck.map((id) => ({ id, lv, perk: lv >= 5 ? 1 : 0 })), kings: ['thunder', i >= 7 ? 'patch' : 'freeze'], wall: 100 + Math.min(60, i * 2), gold: Math.min(30, i), atk: Math.min(0.4, i * 0.012) };
}
