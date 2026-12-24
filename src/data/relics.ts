import type { L } from '../core/i18n';
import type { Stats } from './palja';
import type { Unit } from '../sim/battle';

export type Rarity = 'common' | 'rare' | 'epic';
export interface RunMods {
  atk: number; spd: number; crit: number; range: number; skill: number; cdr: number; wallMax: number; wallTaken: number; costMul: number; jackpot: number;
  star2: number; interest: number; grudgeGain: number; twinSame: number; burnMul: number; poisonMul: number; shockMul: number; chillVuln: number; reactMul: number;
  boss: number; low: number; freeEvery: number; refund: number; talismanN: number; summonPalja: number; kingCd: number; thorns: number; waveHeal: number; slow: number;
  bomb: number; callBonus: number; scrap: number; income: number; goldMul: number;
}
export const baseMods = (): RunMods => ({ atk: 0, spd: 0, crit: 0, range: 0, skill: 0, cdr: 0, wallMax: 0, wallTaken: 0, costMul: 1, jackpot: 0.08, star2: 0, interest: 0, grudgeGain: 1, twinSame: 0, burnMul: 1, poisonMul: 1, shockMul: 1, chillVuln: 0, reactMul: 1, boss: 0, low: 0, freeEvery: 0, refund: 0.6, talismanN: 3, summonPalja: 0.3, kingCd: 1, thorns: 0, waveHeal: 0, slow: 0, bomb: 0, callBonus: 1, scrap: 0, income: 0, goldMul: 1 });
export interface RelicDef {
  id: string; name: L; icon: string; rarity: Rarity; desc: L;
  mods?: (m: RunMods) => void;
  /** 자리나 별에 따라 달라지는 효과 */
  unit?: (s: Stats, u: Unit, enemies: number) => void;
  now?: 'gold' | 'tiles' | 'promote' | 'grudge' | 'charms' | 'repair';
}
const r = (id: string, name: L, icon: string, rarity: Rarity, desc: L, x: Partial<RelicDef>): RelicDef => ({ id, name, icon, rarity, desc, ...x });
export const RELICS: RelicDef[] = [
  r('crown', ['찌그러진 왕관', 'Dented Crown'], 'crown', 'common', ['모든 용병 공격력 +15%', 'All attack +15%'], { mods: (m) => { m.atk += 0.15; } }),
  r('coffee', ['공짜 커피', 'Free Coffee'], 'coffee-mug', 'common', ['모든 용병 공격 속도 +12%', 'All attack speed +12%'], { mods: (m) => { m.spd += 0.12; } }),
  r('piggy', ['깨진 저금통', 'Broken Piggy Bank'], 'piggy-bank', 'common', ['지금 바로 금화를 받는다 (웨이브가 높을수록 많다)', 'Gold right now, more on later waves'], { now: 'gold' }),
  r('savings', ['적금 통장', 'Savings Account'], 'bank', 'rare', ['웨이브마다 가진 금화의 12%를 이자로 받는다 (최대 60)', 'Earn 12% interest per wave (max 60)'], { mods: (m) => { m.interest += 0.12; } }),
  r('coupon', ['구겨진 할인 쿠폰', 'Crumpled Coupon'], 'price-tag', 'common', ['소환비 -14%', 'Summon cost -14%'], { mods: (m) => { m.costMul *= 0.86; } }),
  r('bricks', ['벽돌 세트', 'Box of Bricks'], 'brick-pile', 'common', ['성벽 최대 체력 +25%, 그만큼 바로 회복', 'Wall max HP +25% and repair that much'], { mods: (m) => { m.wallMax += 0.25; }, now: 'repair' }),
  r('glass', ['유리 대포', 'Glass Cannon'], 'cannon', 'rare', ['모든 용병 공격력 +40%, 성벽 최대 체력 -25%', 'All attack +40%, wall max HP -25%'], { mods: (m) => { m.atk += 0.4; m.wallMax -= 0.25; } }),
  r('fakecharm', ['짝퉁 부적 세트', 'Knockoff Charms'], 'papers', 'rare', ['부적을 고를 때 한 장 더 나온다', 'One more option when choosing a charm'], { mods: (m) => { m.talismanN += 1; } }),
  r('coin', ['행운의 동전', 'Lucky Coin'], 'coinflip', 'rare', ['대박 합성 확률 +8%', 'Jackpot merge chance +8%'], { mods: (m) => { m.jackpot += 0.08; } }),
  r('lotto', ['긁다 만 복권', 'Half-Scratched Ticket'], 'ticket', 'rare', ['소환한 용병이 20% 확률로 별 2로 나온다', 'Summons are 2-star 20% of the time'], { mods: (m) => { m.star2 += 0.2; } }),
  r('diary', ['억울함 일기장', 'Diary of Unfairness'], 'notebook', 'common', ['억울함이 60% 더 빨리 쌓인다', 'Unfairness builds 60% faster'], { mods: (m) => { m.grudgeGain += 0.6; } }),
  r('shoes', ['쌍둥이 신발', 'Matching Shoes'], 'sonic-shoes', 'common', ['같은 용병끼리 합치면 그대로 승급할 확률이 크게 오른다', 'Merging twins is far more likely to keep them'], { mods: (m) => { m.twinSame += 14; } }),
  r('embers', ['불씨 항아리', 'Jar of Embers'], 'fire-bowl', 'common', ['화상 피해 +70%', 'Burn damage +70%'], { mods: (m) => { m.burnMul += 0.7; } }),
  r('pillow', ['얼음 베개', 'Ice Pillow'], 'pillow', 'common', ['느려진 괴물이 피해를 18% 더 받는다', 'Slowed monsters take 18% more damage'], { mods: (m) => { m.chillVuln += 0.18; } }),
  r('rod', ['중고 피뢰침', 'Used Lightning Rod'], 'lightning-tree', 'common', ['번개 피해 +70%', 'Arc damage +70%'], { mods: (m) => { m.shockMul += 0.7; } }),
  r('shroom', ['독버섯 꾸러미', 'Toadstool Bundle'], 'mushroom-gills', 'common', ['독 피해 +70%', 'Poison damage +70%'], { mods: (m) => { m.poisonMul += 0.7; } }),
  r('textbook', ['반응 화학 교과서', 'Chemistry Textbook'], 'bubbling-flask', 'rare', ['속성 반응 피해 두 배', 'Reaction damage doubled'], { mods: (m) => { m.reactMul += 1; } }),
  r('license', ['사냥 허가증', 'Hunting License'], 'wanted-reward', 'common', ['정예와 보스에게 피해 +28%', '+28% damage to elites and bosses'], { mods: (m) => { m.boss += 0.28; } }),
  r('broom', ['낡은 빗자루', 'Old Broom'], 'broom', 'common', ['체력 40% 아래 괴물에게 피해 +35%', '+35% damage below 40% HP'], { mods: (m) => { m.low += 0.35; } }),
  r('hazard', ['앞줄 위험 수당', 'Hazard Pay'], 'breastplate', 'common', ['앞줄 용병 공격력 +30%', 'Front row attack +30%'], { unit: (s, u) => { if (u.row === 2) s.atk += 0.3; } }),
  r('cushion', ['뒷줄 방석', 'Back Row Cushions'], 'sofa', 'common', ['뒷줄 용병 공격력 +20%, 사거리 +1', 'Back row attack +20%, range +1'], { unit: (s, u) => { if (u.row === 0) { s.atk += 0.2; s.range += 1; } } }),
  r('carpet', ['가운데 레드 카펫', 'Red Carpet'], 'rolled-cloth', 'common', ['가운데 세 줄 용병 공격 속도 +20%', 'Middle three columns: attack speed +20%'], { unit: (s, u) => { if (Math.abs(u.col - 3) <= 1) s.spd += 0.2; } }),
  r('stove', ['구석 난로', 'Corner Stove'], 'campfire', 'common', ['바깥 네 줄 용병 공격력 +26%', 'Outer four columns: attack +26%'], { unit: (s, u) => { if (Math.abs(u.col - 3) >= 2) s.atk += 0.26; } }),
  r('stampcard', ['단골 도장', 'Loyalty Card'], 'stamper', 'rare', ['소환 8번마다 한 번은 공짜', 'Every 8th summon is free'], { mods: (m) => { m.freeEvery = 8; } }),
  r('severance', ['퇴직금 규정집', 'Severance Policy'], 'scroll-unfurled', 'common', ['해고하면 전액을 돌려받는다', 'Full refund when you fire someone'], { mods: (m) => { m.refund = 1; } }),
  r('office', ['인력 사무소 간판', 'Agency Signboard'], 'wooden-sign', 'rare', ['잠긴 칸 두 개를 연다', 'Unlocks two tiles'], { now: 'tiles' }),
  r('nightmeal', ['야근 식권', 'Overtime Meal Ticket'], 'bowl-of-rice', 'common', ['괴물이 12마리 이상이면 공격 속도 +25%', '+25% attack speed with 12 or more monsters'], { unit: (s, _u, n) => { if (n >= 12) s.spd += 0.25; } }),
  r('earlyleave', ['조퇴 신청서', 'Leave Early Form'], 'exit-door', 'common', ['웨이브를 일찍 부르면 금화를 두 배 받는다', 'Calling waves early pays double'], { mods: (m) => { m.callBonus += 1; } }),
  r('lens', ['팔자 돋보기', 'Fate Magnifier'], 'magnifying-glass', 'common', ['소환할 때 팔자를 달고 나올 확률 +25%', '+25% chance for summons to carry a Fate'], { mods: (m) => { m.summonPalja += 0.25; } }),
  r('recycle', ['부적 재활용함', 'Charm Recycling'], 'recycle', 'common', ['합성하다 팔자가 버려질 때마다 금화 +12', '+12 gold whenever a merge discards a Fate'], { mods: (m) => { m.scrap += 12; } }),
  r('meteorite', ['별똥별 조각', 'Shooting Star'], 'falling-star', 'rare', ['별 5 이상 용병 공격력 +30%', '5-star and above: attack +30%'], { unit: (s, u) => { if (u.star >= 5) s.atk += 0.3; } }),
  r('bargain', ['떨이의 힘', 'Power of Bargains'], 'basket', 'common', ['별 3 이하 용병 공격력 +60%', '3-star and below: attack +60%'], { unit: (s, u) => { if (u.star <= 3) s.atk += 0.6; } }),
  r('nagging', ['왕의 잔소리', 'Royal Nagging'], 'public-speaker', 'common', ['왕의 참견 대기 시간 -30%', 'King skills recharge 30% faster'], { mods: (m) => { m.kingCd *= 0.7; } }),
  r('spikes', ['성난 담벼락', 'Angry Wall'], 'spiked-wall', 'common', ['성벽을 때린 괴물이 크게 다친다', 'Monsters that hit the wall get hurt badly'], { mods: (m) => { m.thorns += 1; } }),
  r('repairteam', ['긴급 보수팀', 'Emergency Repairs'], 'trowel', 'common', ['웨이브마다 성벽 체력 9% 회복', 'Repair 9% of the wall every wave'], { mods: (m) => { m.waveHeal += 0.09; } }),
  r('hourglass', ['금 간 모래시계', 'Cracked Hourglass'], 'hourglass', 'common', ['괴물이 10% 느려진다', 'Monsters move 10% slower'], { mods: (m) => { m.slow += 0.1; } }),
  r('binoculars', ['쌍안경', 'Binoculars'], 'binoculars', 'common', ['모든 용병 사거리 +0.7', 'All range +0.7'], { mods: (m) => { m.range += 0.7; } }),
  r('masterkey', ['만능 열쇠', 'Master Key'], 'key', 'common', ['모든 용병 치명타 확률 +9%', 'All crit chance +9%'], { mods: (m) => { m.crit += 0.09; } }),
  r('bombsale', ['폭탄 세일 전단지', 'Bomb Sale Flyer'], 'unlit-bomb', 'rare', ['괴물이 쓰러질 때 14% 확률로 폭발한다', 'Monsters have a 14% chance to explode on death'], { mods: (m) => { m.bomb += 0.14; } }),
  r('seal', ['가짜 옥새', 'Counterfeit Seal'], 'wax-seal', 'epic', ['지금 가장 별이 높은 용병의 별을 하나 올린다', 'Your highest-star mercenary gains a star now'], { now: 'promote' }),
  r('counsel', ['무료 상담권', 'Free Consultation'], 'crystal-ball', 'rare', ['억울함이 바로 가득 찬다', 'Fills Unfairness at once'], { now: 'grudge' }),
  r('bundle', ['부적 다발', 'Stack of Charms'], 'card-pick', 'rare', ['용병 세 명에게 무작위 팔자를 하나씩 붙인다', 'Gives three mercenaries a random Fate'], { now: 'charms' }),
  r('overtime', ['야근 결재 서류', 'Overtime Approval'], 'files', 'epic', ['모든 용병 공격력 +18%, 공격 속도 +18%', 'All attack +18% and speed +18%'], { mods: (m) => { m.atk += 0.18; m.spd += 0.18; } }),
  r('goldmine', ['폐광 지분', 'Share of a Dead Mine'], 'gold-mine', 'epic', ['괴물이 주는 금화 +25%', 'Monsters drop 25% more gold'], { mods: (m) => { m.goldMul += 0.25; } }),
];
export const RELIC: Record<string, RelicDef> = Object.fromEntries(RELICS.map((x) => [x.id, x]));
