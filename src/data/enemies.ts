import type { L } from '../core/i18n';

export type Trait = 'fly' | 'armor' | 'shield' | 'phase' | 'revive' | 'spore' | 'thief' | 'rage' | 'seal' | 'haste' | 'regen' | 'charge' | 'split' | 'bomb' | 'burrow' | 'drain' | 'spit' | 'coldproof' | 'fireproof';
export interface EnemyDef {
  id: string; name: L; model: string; hp: number; speed: number; dmg: number; period: number; armor: number; gold: number; r: number; size: number;
  traits: Trait[]; tint?: [number, number, number, number]; note: L; from: number;
}
const e = (id: string, name: L, model: string, hp: number, speed: number, dmg: number, armor: number, gold: number, size: number, traits: Trait[], from: number, note: L, tint?: [number, number, number, number]): EnemyDef => ({ id, name, model, hp, speed, dmg, period: 1.3, armor, gold, r: size * 0.38, size, traits, note, from, tint });
/** 마왕 캐피탈 채권 추심부 직원 명단. from은 처음 나오는 지역. */
export const ENEMIES: EnemyDef[] = [
  e('slime', ['독촉 슬라임', 'Dunning Slime'], 'slime', 30, 1, 2, 0, 1, 0.62, [], 0, ['평범한 신입 사원. 숫자로 밀어붙인다.', 'A plain new hire. Strength in numbers.']),
  e('bat', ['등기 박쥐', 'Certified Bat'], 'bat', 22, 1.65, 2, 0, 1, 0.66, ['fly'], 0, ['날아와서 칼잡이와 문지기가 못 때린다. 성벽에 붙으면 닿는다.', 'Flies: melee can only reach it at the wall.']),
  e('cactus', ['가시 선인장', 'Prickly Notice'], 'cactus', 74, 0.72, 4, 4, 2, 0.8, ['armor'], 0, ['갑옷이 있다. 약하고 빠른 공격이 잘 안 통한다.', 'Armoured. Shrugs off small hits.']),
  e('greendemon', ['현금 수금원', 'Cash Collector'], 'greendemon', 48, 1.2, 1, 0, 3, 0.74, ['thief'], 0, ['성벽 대신 금화를 훔친다. 잡으면 돌려준다.', 'Steals gold instead of hitting the wall. Drops it when beaten.']),
  e('crab', ['집게 압류꾼', 'Repo Crab'], 'crab', 62, 0.85, 4, 6, 2, 0.78, ['armor', 'burrow'], 1, ['모래 속에 숨어 있다가 가까이서 튀어나온다.', 'Burrows, then pops up close to the wall.']),
  e('cyclops', ['눈빛 감시원', 'Watchful Eye'], 'cyclops', 60, 0.8, 3, 0, 3, 0.8, ['seal'], 1, ['멀리서 용병 한 명을 노려봐 잠시 멈추게 한다.', 'Glares at a mercenary and freezes them for a moment.']),
  e('boomcactus', ['폭탄 선인장', 'Boom Cactus'], 'cactus', 40, 1.25, 14, 0, 2, 0.72, ['bomb'], 1, ['성벽에 닿으면 터진다. 오기 전에 잡아야 한다.', 'Explodes on the wall. Stop it early.'], [1, 0.35, 0.2, 0.55]),
  e('mushroom', ['포자 상담원', 'Spore Agent'], 'mushroom', 66, 0.78, 3, 0, 2, 0.8, ['spore'], 2, ['쓰러질 때 주변 괴물을 치료한다.', 'Heals nearby monsters when it falls.']),
  e('tree', ['고목 과장', 'Senior Stump'], 'tree', 190, 0.5, 8, 5, 5, 1.05, ['regen'], 2, ['느리지만 체력을 계속 회복한다. 독과 화상이 잘 통한다.', 'Slow but regenerates. Burn and poison work well.']),
  e('alien', ['보라 심사역', 'Purple Auditor'], 'alien', 46, 1, 3, 0, 2, 0.74, ['shield'], 2, ['보호막이 공격 5번을 막는다. 빠르거나 아주 센 공격으로 벗기자.', 'A shield blocks five hits. Very strong hits strip more, and so do rapid attacks.']),
  e('yeti', ['설산 추심팀', 'Yeti Collector'], 'yeti', 120, 0.75, 7, 2, 4, 0.95, ['charge', 'coldproof'], 3, ['가까워지면 돌진한다. 냉기가 통하지 않는다.', 'Charges when close. Immune to cold.']),
  e('alien_tall', ['네눈 팀장', 'Four-Eyed Lead'], 'alien_tall', 105, 0.8, 4, 0, 4, 0.95, ['haste'], 3, ['주변 괴물을 빠르게 만든다. 먼저 잡자.', 'Speeds up nearby monsters. Take it out first.']),
  e('cthulhu', ['심연 콜센터', 'Abyss Call Center'], 'cthulhu', 82, 1, 3, 0, 3, 0.84, ['fly', 'drain'], 3, ['날아다니며 용병의 스킬 게이지를 깎는다.', 'Flies and drains skill gauges.']),
  e('ghost', ['연체 유령', 'Overdue Ghost'], 'ghost', 58, 1.05, 3, 0, 3, 0.76, ['phase'], 4, ['주기적으로 투명해져 공격을 피한다.', 'Fades out now and then to dodge attacks.']),
  e('skull', ['해골 영수증', 'Skull Receipt'], 'skull', 56, 1.05, 3, 0, 2, 0.7, ['revive'], 4, ['한 번 쓰러져도 다시 일어난다.', 'Gets up again once.']),
  e('demon', ['빨간딱지 악마', 'Red Tag Demon'], 'demon', 96, 0.95, 6, 2, 3, 0.86, ['rage', 'fireproof'], 5, ['체력이 절반 아래면 두 배로 빨라진다. 화상이 통하지 않는다.', 'Doubles its speed below half HP. Immune to burn.']),
  e('drake', ['법무팀 비룡', 'Legal Drake'], 'drake', 92, 0.85, 2.6, 1, 4, 0.95, ['fly', 'spit'], 5, ['날면서 멀리서 성벽에 불을 뱉는다.', 'Flies and spits fire at the wall from afar.']),
];
export const ENEMY: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((x) => [x.id, x]));
export type BossAct = 'split' | 'shell' | 'spores' | 'freeze' | 'seize' | 'breath' | 'summon' | 'charge' | 'heal' | 'shuffle' | 'dark';
export interface BossDef { id: string; name: L; title: L; model: string; hp: number; speed: number; dmg: number; armor: number; size: number; acts: BossAct[]; every: number; adds: string; fly?: boolean; note: L; line: L; tint?: [number, number, number, number] }
/** 지역마다 중간 보스와 대장이 하나씩 */
export const BOSSES: BossDef[] = [
  { id: 'b_slime', name: ['슬라임 부장', 'Manager Slime'], title: ['1차 독촉 담당', 'First Notice'], model: 'slime', hp: 30, speed: 0.42, dmg: 14, armor: 0, size: 1.9, acts: ['split'], every: 9, adds: 'slime', note: ['체력이 줄 때마다 부하로 갈라진다.', 'Splits off minions as it loses HP.'], line: ['월세가 석 달 밀리셨네요?', 'Three months late on the ward rent, are we?'] },
  { id: 'b_crab', name: ['집게 차장', 'Deputy Pincer'], title: ['압류 담당', 'Seizures'], model: 'crab', hp: 34, speed: 0.4, dmg: 16, armor: 8, size: 1.9, acts: ['shell', 'seize'], every: 9, adds: 'crab', note: ['껍데기에 숨으면 피해가 거의 안 들어간다. 용병에게 딱지를 붙여 묶는다.', 'Hides in its shell and tags mercenaries as seized.'], line: ['이 용병도 압류 대상입니다.', 'This mercenary is now collateral.'] },
  { id: 'b_mush', name: ['버섯 이사', 'Director Morel'], title: ['고객 만족 담당', 'Customer Care'], model: 'mushroom', hp: 36, speed: 0.38, dmg: 15, armor: 0, size: 2, acts: ['spores', 'heal'], every: 8, adds: 'mushroom', note: ['포자로 용병을 재우고 스스로 회복한다.', 'Puts mercenaries to sleep and heals itself.'], line: ['상담 중 잠드셔도 책임지지 않습니다.', 'We are not liable if you doze off.'] },
  { id: 'b_yeti', name: ['예티 상무', 'VP Yeti'], title: ['냉정한 회수 담당', 'Cold Recovery'], model: 'yeti', hp: 40, speed: 0.45, dmg: 20, armor: 4, size: 2, acts: ['freeze', 'charge'], every: 8, adds: 'yeti', note: ['한 줄을 통째로 얼리고 돌진한다.', 'Freezes a whole row, then charges.'], line: ['사정은 딱하지만 이자는 이자죠.', 'A sad story. The interest stands.'] },
  { id: 'b_skull', name: ['해골 감사관', 'Auditor Skull'], title: ['장부 담당', 'Ledger Audit'], model: 'skull', hp: 42, speed: 0.4, dmg: 18, armor: 2, size: 2.1, acts: ['summon', 'seize', 'dark'], every: 8, adds: 'skull', note: ['해골을 부르고 용병을 압류하고 사거리를 줄인다.', 'Calls skulls, seizes mercenaries and dims your range.'], line: ['장부에 숨긴 금화, 다 보입니다.', 'I can see the gold you hid from the ledger.'] },
  { id: 'b_dragon', name: ['용 회장', 'Chairman Dragon'], title: ['마왕 캐피탈 회장', 'Demon Capital'], model: 'dragon', hp: 50, speed: 0.36, dmg: 24, armor: 4, size: 2.7, acts: ['breath', 'shuffle', 'summon'], every: 8, adds: 'demon', fly: true, note: ['성벽에 불을 뿜고 용병 자리를 뒤섞는다. 날아다닌다.', 'Breathes fire on the wall, shuffles your mercenaries, and flies.'], line: ['원금은 됐고, 왕국을 받겠소.', 'Forget the principal. I will take the kingdom.'] },
];
export const BOSS: Record<string, BossDef> = Object.fromEntries(BOSSES.map((x) => [x.id, x]));
export type Affix = 'iron' | 'swift' | 'regen' | 'ward';
export const AFFIX: Record<Affix, L> = { iron: ['철갑', 'Iron'], swift: ['신속', 'Swift'], regen: ['재생', 'Regen'], ward: ['보호막', 'Warded'] };
