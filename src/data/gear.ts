import type { L } from '../core/i18n';
import type { Role } from './mercs';
import { modText } from './mods';
import { opText, ops, type Op } from './skills';

export type Slot = 'weapon' | 'armor' | 'charm';
export const SLOTS: Record<Slot, { name: L; icon: string }> = { weapon: { name: ['무기', 'Weapon'], icon: 'crossed-swords' }, armor: { name: ['갑옷', 'Armour'], icon: 'breastplate' }, charm: { name: ['장신구', 'Charm'], icon: 'ring' } };
/** 0 일반, 1 마법, 2 희귀, 3 전설, 4 세트 */
export const RARITY: { name: L; color: string; aff: number; mul: number; dust: number }[] = [
  { name: ['일반', 'Common'], color: '#a7a093', aff: 1, mul: 1, dust: 2 }, { name: ['마법', 'Magic'], color: '#6f93c4', aff: 2, mul: 1.1, dust: 5 }, { name: ['희귀', 'Rare'], color: '#d3b04c', aff: 3, mul: 1.25, dust: 14 }, { name: ['전설', 'Legendary'], color: '#d4682c', aff: 2, mul: 1.45, dust: 45 }, { name: ['세트', 'Set'], color: '#6fae6a', aff: 2, mul: 1.35, dust: 40 },
];
/** 장비의 기본 물건. 무기는 역할이 정해져 있고, 갑옷과 장신구는 누구나 낀다. icon은 등급이 오를 때 바뀌지 않는다. */
export interface Base { id: string; slot: Slot; role?: Role; name: L; icon: string; ops: Op[] }
const b = (id: string, slot: Slot, role: Role | undefined, ko: string, en: string, icon: string, o: string): Base => ({ id, slot, role, name: [ko, en], icon, ops: ops(o) });
export const BASES: Base[] = [
  b('tower', 'weapon', 'guard', '철탑 방패', 'Tower Shield', 'shield', 's.atk+0.06 wallMax+0.02'), b('mace', 'weapon', 'guard', '전투 철퇴', 'War Mace', 'spiked-mace', 's.atk+0.08 s.stun+0.02'),
  b('longsword', 'weapon', 'blade', '장검', 'Longsword', 'crossed-swords', 's.atk+0.1'), b('axe', 'weapon', 'blade', '벌목 도끼', "Woodsman's Axe", 'battered-axe', 's.atk+0.06 s.critDmg+0.12'),
  b('bow', 'weapon', 'shot', '주목 장궁', 'Yew Longbow', 'bow-arrow', 's.atk+0.06 s.range+0.3'), b('arbalest', 'weapon', 'shot', '강철 쇠뇌', 'Steel Arbalest', 'crossbow', 's.atk+0.07 s.pen+0.06'),
  b('staff', 'weapon', 'mage', '검은 지팡이', 'Blackwood Staff', 'wizard-staff', 's.skill+0.1'), b('codex', 'weapon', 'mage', '금서', 'Forbidden Codex', 'spell-book', 's.skill+0.06 s.cdr+0.03'),
  b('banner', 'weapon', 'helper', '군기', 'War Standard', 'tattered-banner', 's.aura+0.03 s.atk+0.04'), b('satchel', 'weapon', 'helper', '종군 배낭', "Follower's Satchel", 'knapsack', 's.cdr+0.05 s.atk+0.04'),
  b('plate', 'armor', undefined, '흉갑', 'Breastplate', 'breastplate', 's.atk+0.05'), b('mail', 'armor', undefined, '사슬 갑옷', 'Chain Hauberk', 'chain-mail', 's.crit+0.025'), b('leather', 'armor', undefined, '가죽 갑옷', 'Leather Jerkin', 'leather-armor', 's.spd+0.05'), b('robe', 'armor', undefined, '재투성이 예복', 'Ashen Robe', 'robe', 's.cdr+0.03'),
  b('ring', 'charm', undefined, '쇠 반지', 'Iron Ring', 'ring', 's.critDmg+0.1'), b('amulet', 'charm', undefined, '뼈 목걸이', 'Bone Amulet', 'gem-pendant', 's.skill+0.05'), b('idol', 'charm', undefined, '진흙 우상', 'Clay Idol', 'totem-head', 's.boss+0.06'), b('relicbone', 'charm', undefined, '성자의 손가락', "Saint's Finger", 'broken-bone', 's.atk+0.05'),
];
export const BASE: Record<string, Base> = Object.fromEntries(BASES.map((x) => [x.id, x]));
/** 굴려 나오는 옵션. v는 1등급 장비 기준 [최소, 최대] */
export const AFFIXES: { k: string; v: [number, number]; w: number; name: L }[] = [
  { k: 's.atk', v: [0.05, 0.09], w: 10, name: ['피에 굶주린', 'Bloodthirsty'] }, { k: 's.spd', v: [0.04, 0.07], w: 8, name: ['날랜', 'Swift'] }, { k: 's.crit', v: [0.02, 0.04], w: 8, name: ['매서운', 'Keen'] }, { k: 's.critDmg', v: [0.1, 0.18], w: 7, name: ['잔혹한', 'Cruel'] }, { k: 's.skill', v: [0.05, 0.09], w: 8, name: ['속삭이는', 'Whispering'] }, { k: 's.cdr', v: [0.02, 0.035], w: 6, name: ['서두르는', 'Hastening'] }, { k: 's.range', v: [0.2, 0.35], w: 4, name: ['멀리 보는', 'Farsighted'] },
  { k: 's.boss', v: [0.06, 0.1], w: 7, name: ['군주를 노리는', "Lordhunter's"] }, { k: 's.low', v: [0.08, 0.14], w: 5, name: ['숨통을 끊는', "Finisher's"] }, { k: 's.full', v: [0.1, 0.18], w: 5, name: ['기습하는', "Ambusher's"] }, { k: 's.burn', v: [0.06, 0.1], w: 4, name: ['타오르는', 'Burning'] }, { k: 's.chill', v: [0.03, 0.05], w: 3, name: ['얼어붙은', 'Frozen'] }, { k: 's.poison', v: [0.006, 0.01], w: 4, name: ['썩은', 'Festering'] }, { k: 's.shock', v: [0.05, 0.08], w: 4, name: ['우레의', 'Thundering'] },
  { k: 's.stun', v: [0.01, 0.018], w: 3, name: ['무거운', 'Heavy'] }, { k: 's.pen', v: [0.05, 0.09], w: 5, name: ['꿰뚫는', 'Piercing'] }, { k: 's.area', v: [0.04, 0.07], w: 5, name: ['넓은', 'Broad'] }, { k: 's.twin', v: [0.03, 0.05], w: 4, name: ['겹친', 'Twinned'] }, { k: 'wallMax', v: [0.02, 0.035], w: 5, name: ['버티는', 'Enduring'] }, { k: 'goldMul', v: [0.02, 0.035], w: 4, name: ['탐욕스러운', 'Greedy'] }, { k: 'workDmg', v: [0.05, 0.09], w: 3, name: ['공병의', "Sapper's"] }, { k: 'grudgeGain', v: [0.05, 0.09], w: 3, name: ['원한 서린', 'Grudging'] },
];
export const AFFIX_BY: Record<string, (typeof AFFIXES)[number]> = Object.fromEntries(AFFIXES.map((x) => [x.k, x]));
/** 이름과 정해진 효과가 있는 전설 장비 */
export interface Unique { id: string; base: string; name: L; ops: Op[]; lore: L }
const u = (id: string, base: string, ko: string, en: string, o: string, lk: string, le: string): Unique => ({ id, base, name: [ko, en], ops: ops(o), lore: [lk, le] });
export const UNIQUES: Unique[] = [
  u('lastgate', 'tower', '마지막 문짝', 'The Last Gate Leaf', 's.wallhp+0.1 s.front+0.5 waveShield+0.06', '무너진 성문에서 떼어 냈다. 아직도 무언가를 막고 있다.', 'Torn from a fallen gate. It is still holding something back.'), u('bellmace', 'mace', '조종 철퇴', 'Death Knell', 's.stun+0.12 stunDur*1.3 s.boss+0.2', '맞으면 종소리가 난다. 장례의 종이다.', 'It rings when it lands. A funeral bell.'),
  u('oathbreaker', 'longsword', '맹세를 부순 칼', 'Oathbreaker', 's.atk+0.35 s.twin+0.25', '왕을 벤 칼. 아무도 자기가 벴다고 말하지 않는다.', 'The blade that killed the king. No one admits to holding it.'), u('widowaxe', 'axe', '과부 만드는 도끼', 'Widowmaker', 's.critDmg+0.9 s.low+0.5', '날에 이름이 빽빽하다. 자리가 모자라 손잡이까지 내려왔다.', 'Names cover the blade. They have started on the handle.'),
  u('hollowbow', 'bow', '빈 숲의 활', 'Bow of the Empty Wood', 's.range+2 s.full+0.8 s.pen+0.2', '새가 없는 숲에서 주웠다.', 'Found in a wood without birds.'), u('threenail', 'arbalest', '세 못', 'Three Nails', 's.extra+2 s.atk+0.15', '성인을 박았던 못을 화살촉으로 갈았다.', 'The nails that held a saint, ground into bolts.'),
  u('tongue', 'staff', '심연의 혀', 'Tongue of the Abyss', 's.skill+0.6 s.cdr+0.1', '들고 있으면 모르는 말을 알게 된다.', 'Hold it and you will know words you never learned.'), u('ashbook', 'codex', '마지막 장이 없는 책', 'The Book Without an End', 's.cdr+0.25 fieldDur+2 s.area+0.2', '마지막 장은 읽은 사람이 먹었다.', 'The reader ate the last page.'),
  u('redbanner', 'banner', '붉게 젖은 군기', 'The Red-Soaked Standard', 's.aura+0.22 s.auraSpd+0.12', '빨 때마다 물이 붉다. 스무 해째다.', 'The water runs red at every washing. Twenty years now.'), u('orphanbag', 'satchel', '고아들의 배낭', "The Orphans' Pack", 's.income+10 mergeGold+2 s.cdr+0.12', '안에 작은 신발이 가득하다.', 'It is full of small shoes.'),
  u('kingsplate', 'plate', '왕의 관 뚜껑', "The King's Coffin Lid", 'wallMax+0.14 lastStand+0.25 s.atk+0.15', '흉갑으로 두드려 폈다. 문장이 아직 남아 있다.', 'Beaten into a breastplate. The crest still shows.'), u('gravemail', 'mail', '무덤 사슬', 'Gravechain', 's.crit+0.14 raiseN+1 raiseHp*1.4', '죽은 자들이 이 소리를 알아듣는다.', 'The dead know the sound of it.'),
  u('wolfskin', 'leather', '아직 따뜻한 가죽', 'The Skin Still Warm', 's.spd+0.28 s.low+0.3', '벗긴 지 십 년이 넘었다.', 'It was flayed over ten years ago.'), u('confession', 'robe', '고해의 예복', 'Vestment of Confession', 's.cdr+0.12 s.skill+0.35 grudgeGain+0.4', '안감에 죄목이 수놓여 있다.', 'Sins are embroidered on the lining.'),
  u('ouroboros', 'ring', '제 꼬리를 문 반지', 'The Ring That Eats Itself', 'ascend+0.06 s.critDmg+0.5', '끼는 자리가 날마다 조금씩 작아진다.', 'It fits a little tighter each day.'), u('witheye', 'amulet', '마녀의 눈', "The Witch's Eye", 's.crit+0.1 s.skill+0.3 brandN+1', '가끔 깜박인다.', 'Now and then, it blinks.'),
  u('hungryidol', 'idol', '배고픈 우상', 'The Hungry Idol', 's.boss+0.6 s.focus+0.06', '큰 것을 바치면 조용해진다.', 'Feed it something large and it goes quiet.'), u('heart', 'relicbone', '타지 않은 심장', 'The Heart That Would Not Burn', 's.atk+0.3 s.burn+0.5 burnMul+0.4', '화형대의 재에서 나왔다. 뛰고 있었다.', 'Found in the ashes of a pyre. It was beating.'),
  u('frostnail', 'ring', '얼어 죽은 손의 반지', 'Ring from a Frozen Hand', 's.chill+0.25 chillVuln+0.12', '손가락째로 가져왔다.', 'It came with the finger.'), u('stormglass', 'amulet', '벼락을 가둔 유리', 'Stormglass', 's.shock+0.4 shockMul+0.5', '흔들면 화를 낸다.', 'It gets angry when shaken.'),
  u('plaguemail', 'mail', '역병이 밴 사슬 옷', "Plague-Soaked Mail", 's.poison+0.05 poisonMul+0.5', '아무도 두 번 입으려 하지 않았다.', 'No one has worn it twice.'), u('tollcoin', 'idol', '뱃사공의 삯', "The Ferryman's Fee", 'goldMul+0.18 critGold+0.04 s.steal+0.3', '눈 위에 얹혀 있던 동전 두 닢.', 'Two coins, taken from two eyes.'),
  u('engine', 'plate', '공성 기사의 갑주', "The Siege-Wright's Harness", 'workDmg*1.6 workCost*0.8 s.atk+0.1', '주머니마다 못과 도면이 들어 있다.', 'Every pocket holds nails and plans.'), u('empty', 'robe', '아무도 아닌 옷', "No One's Robe", 's.lone+1.1 s.range+0.8', '입은 사람을 아무도 기억하지 못한다.', 'No one remembers who wore it.'),
];
export const UNIQUE: Record<string, Unique> = Object.fromEntries(UNIQUES.map((x) => [x.id, x]));
/** 같은 역할이 세트를 둘, 셋 갖추면 켜지는 효과 */
export interface GearSet { id: string; name: L; two: Op[]; three: Op[]; lore: L }
const g = (id: string, ko: string, en: string, two: string, three: string, lk: string, le: string): GearSet => ({ id, name: [ko, en], two: ops(two), three: ops(three), lore: [lk, le] });
export const SETS: GearSet[] = [
  g('gallows', '교수대의 형제들', 'Brothers of the Gallows', 's.crit+0.1 s.critDmg+0.3', 's.exec+0.12 s.crit+0.12 critGold+0.03', '같은 밧줄에서 살아남았다.', 'They survived the same rope.'), g('wake', '밤샘 장례', 'The Long Wake', 's.skill+0.25', 's.cdr+0.18 s.skill+0.35 reactMul+0.5', '동이 틀 때까지 관 옆을 지킨 자들의 옷.', 'Worn by those who sat with the coffin till dawn.'),
  g('last', '최후의 근위대', 'The Last Guard', 'wallMax+0.08 s.atk+0.12', 's.front+0.5 waveShield+0.08 thorns+0.5', '명령은 하나였다. 아무도 들이지 마라.', 'They had one order. Let no one in.'), g('hunt', '달 없는 사냥', 'The Moonless Hunt', 's.range+0.6 s.spd+0.1', 's.twin+0.35 s.full+0.6', '활시위 소리만 들었다는 증언뿐이다.', 'The witnesses speak only of a bowstring.'),
  g('butcher', '도살자의 하루', "The Butcher's Day", 's.atk+0.18', 's.wide+1 s.low+0.5 s.surge+0.4', '앞치마는 원래 흰색이었다.', 'The apron was white once.'), g('pilgrim', '맨발의 순례', 'The Barefoot Pilgrimage', 's.aura+0.08 s.cdr+0.06', 's.auraSpd+0.14 s.aura+0.14 waveHeal+0.05', '도착한 사람은 없다. 신발만 남았다.', 'No one arrived. Only the shoes did.'),
];
export const SET: Record<string, GearSet> = Object.fromEntries(SETS.map((x) => [x.id, x]));
/** 장비 옵션 한 줄. s.가 붙은 것은 그 역할의 용병에게, 나머지는 부대 전체에 걸린다. */
export const gearText = (o: Op): L => (o.k.startsWith('s.') ? opText(o) : modText(o));
