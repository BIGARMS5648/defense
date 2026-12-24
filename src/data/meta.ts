import { hash } from '../sim/rng';
import type { BattleConfig, CardSpec, Eff, L10n, ModSource, Rules } from '../sim/types';
import { L, fl, st, tick } from './dsl';
import { compose } from './stages';

// ───────── conductor skills ─────────
export interface MaestroDef { id: string; name: L10n; desc: L10n; price: number; icon: string }
const M = (id: string, price: number, icon: string, ko: string, en: string, dko: string, den: string): MaestroDef => ({ id, price, icon, name: L(ko, en), desc: L(dko, den) });
export const MAESTRO: MaestroDef[] = [
  M('drumroll', 0, 'drum', '천둥 북', 'Thunder Drum', '모든 적을 밀쳐내고 1.4초 기절시킵니다. 보스의 준비 동작도 끊습니다.', 'Push back and stun every foe for 1.4s. Interrupts boss wind-ups.'),
  M('hymn', 0, 'heart', '치유의 노래', 'Healing Hymn', '모든 동물의 체력 40%와 성문 5%를 회복하고 상태 이상을 풉니다.', 'Heal all animals 40%, the gate 5%, and cleanse everyone.'),
  M('flip', 3, 'flip', '뒤집기', 'Flip', '고른 탑의 위아래를 뒤집습니다. 지친 다리를 머리로 올리세요.', 'Turn a tower upside down. Send the tired legs to the top.'),
  M('encore', 4, 'cards', '앙코르', 'Encore', '모든 카드의 대기 시간을 없애고 흥을 얻습니다.', 'Reset every card cooldown and gain groove.'),
  M('firework', 4, 'spark', '폭죽 쇼', 'Fireworks', '고른 길의 모든 적에게 큰 피해와 화상을 줍니다.', 'Blast and burn every foe in one lane.'),
  M('gather', 4, 'tower', '집합 구령', 'Fall In', '고른 길의 낱개 동물을 모아 탑으로 합치고 보호막을 줍니다.', 'Merge loose animals in a lane into towers and shield them.'),
  M('lullaby', 5, 'moon', '자장가', 'Lullaby', '고른 길의 적을 5초 재웁니다. 첫 공격은 40% 더 아픕니다.', 'Put a lane to sleep for 5s. The waking hit deals 40% more.'),
  M('metronome', 5, 'tempo', '메트로놈', 'Metronome', '9초 동안 모든 동물의 공격이 40% 빨라집니다.', 'All animals attack 40% faster for 9s.'),
  M('spotlight', 6, 'light', '스포트라이트', 'Spotlight', '고른 탑이 5초 무적이 되고 공격력이 60% 오릅니다.', 'One tower becomes invulnerable for 5s with 60% more attack.'),
  M('solo', 6, 'star', '독주', 'Solo', '고른 탑의 머리가 7초 동안 폭주합니다.', "A tower's head goes wild for 7s."),
  M('rubato', 7, 'hour', '루바토', 'Rubato', '7초 동안 모든 적을 55% 느리게 합니다.', 'Slow all foes by 55% for 7s.'),
  M('finale', 9, 'crown', '피날레', 'Finale', '게이지를 전부 써서 모두를 타격합니다. 무대 위 악기군이 많을수록 강해집니다.', 'Spend the full gauge to hit everything. Stronger with more sections on stage.'),
];
export const MAESTRO_BY: Record<string, MaestroDef> = Object.fromEntries(MAESTRO.map(m => [m.id, m]));

// ───────── town ─────────
export interface TownDef { id: string; name: L10n; line: L10n; unlock: number; mod: (lv: number) => ModSource | null; text: (lv: number, ko: boolean) => string }
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const B = (id: string, unlock: number, ko: string, en: string, lko: string, len: string, mod: TownDef['mod'], text: TownDef['text']): TownDef => ({ id, unlock, name: L(ko, en), line: L(lko, len), mod, text });
export const TOWN_MAX = 10;
export const TOWN: TownDef[] = [
  B('practice', 3, '연습실', 'Practice Hall', '밤늦게까지 불이 꺼지지 않습니다.', 'The lights stay on late.', l => ({ rules: { groove: 1 + 0.02 * l } }), (l, k) => k ? `흥 회복량 +${pct(0.02 * l)}` : `Groove gain +${pct(0.02 * l)}`),
  B('gate', 4, '성문 공방', 'Gatehouse Works', '망치질도 박자에 맞춰서.', 'Even the hammering keeps time.', l => ({ rules: { base: 1 + 0.06 * l } }), (l, k) => k ? `성문 체력 +${pct(0.06 * l)}` : `Gate health +${pct(0.06 * l)}`),
  B('kitchen', 6, '단원 식당', 'Band Kitchen', '오늘의 메뉴는 콩나물국.', "Today's special: beansprout soup.", l => ({ eff: [st('hp', 0.015 * l)] }), (l, k) => k ? `모든 동물 체력 +${pct(0.015 * l)}` : `All animal health +${pct(0.015 * l)}`),
  B('forge', 8, '악기 대장간', 'Instrument Forge', '찌그러진 심벌즈를 폅니다.', 'Bent cymbals made flat.', l => ({ eff: [st('atk', 0.015 * l)] }), (l, k) => k ? `모든 동물 공격력 +${pct(0.015 * l)}` : `All animal attack +${pct(0.015 * l)}`),
  B('box', 11, '매표소', 'Box Office', '오늘도 만석입니다.', 'Sold out again.', () => null, (l, k) => k ? `전투 코인 +${pct(0.05 * l)}` : `Battle coins +${pct(0.05 * l)}`),
  B('store', 14, '무대 창고', 'Stage Storage', '없는 것 빼고 다 있습니다.', 'Everything but the kitchen sink.', l => ({ rules: { start: 8 * l, maxUnits: Math.floor(l / 3) } }), (l, k) => k ? `시작 흥 +${8 * l}, 최대 동물 수 +${Math.floor(l / 3)}` : `+${8 * l} starting groove, +${Math.floor(l / 3)} max animals`),
  B('tower', 18, '지휘탑', "Conductor's Tower", '바람이 불면 지휘봉이 웁니다.', 'The baton hums when the wind blows.', l => ({ rules: { gauge: 1 + 0.05 * l } }), (l, k) => k ? `지휘 게이지 획득 +${pct(0.05 * l)}` : `Baton gauge gain +${pct(0.05 * l)}`),
  B('camp', 9, '원정 본부', 'Expedition Camp', '여행 가방은 늘 문 앞에.', 'Suitcases always by the door.', () => null, (l, k) => k ? `원정대 ${campSlots(l)}팀, 원정 보상 +${pct(0.08 * l)}` : `${campSlots(l)} parties, expedition rewards +${pct(0.08 * l)}`),
];
export const campSlots = (lv: number) => lv <= 0 ? 0 : lv >= 8 ? 3 : lv >= 4 ? 2 : 1;
export const townCost = (id: string, lv: number) => ({ coins: Math.round((90 + 130 * lv + 42 * lv * lv) * (id === 'camp' || id === 'box' ? 0.9 : 1)), notes: lv >= 7 ? 2 : lv >= 4 ? 1 : 0 });
export interface ExpedDef { id: string; name: L10n; battles: number; size: number; sect: 'drum' | 'string' | 'wind' | 'key' | 'vocal'; coins: number; scores: number; relic: number; region: number }
export const EXPEDITIONS: ExpedDef[] = [
  { id: 'street', name: L('거리 공연', 'Street Show'), battles: 2, size: 2, sect: 'drum', coins: 260, scores: 0, relic: 0, region: 1 },
  { id: 'wedding', name: L('결혼식 축가', 'Wedding Gig'), battles: 3, size: 3, sect: 'vocal', coins: 420, scores: 1, relic: 0, region: 2 },
  { id: 'seashanty', name: L('뱃노래 수집', 'Shanty Hunt'), battles: 3, size: 3, sect: 'wind', coins: 300, scores: 2, relic: 0.05, region: 3 },
  { id: 'lodge', name: L('산장 자선 연주', 'Lodge Benefit'), battles: 4, size: 3, sect: 'key', coins: 700, scores: 2, relic: 0.08, region: 4 },
  { id: 'relicdig', name: L('미궁 유물 발굴', 'Labyrinth Dig'), battles: 5, size: 4, sect: 'string', coins: 400, scores: 2, relic: 0.35, region: 5 },
  { id: 'royal', name: L('왕실 초청 연주', 'Royal Invitation'), battles: 5, size: 4, sect: 'string', coins: 1500, scores: 3, relic: 0.12, region: 6 },
];

// ───────── trials: fixed decks, one idea each ─────────
export interface TrialDef { id: string; name: L10n; hint: L10n; region: number; need: number; lanes: number; foes: string; theme: string; deck: string; level: number; power: number; maestro: string[]; rules?: Partial<Rules>; eff?: Eff[]; gim?: BattleConfig['gim']; goal?: BattleConfig['goal']; dur?: number; density?: number }
const T = (id: string, need: number, region: number, ko: string, en: string, hko: string, hen: string, o: Partial<TrialDef>): TrialDef => ({ id, need, region, name: L(ko, en), hint: L(hko, hen), lanes: 2, foes: 'orc', theme: 'mixed', deck: 'cat dog chick', level: 10, power: 1, maestro: [], ...o });
export const TRIALS: TrialDef[] = [
  T('t1', 5, 1, '첫 음을 찾아서', 'Finding the First Note', '하늘의 적은 위층만 때릴 수 있습니다.', 'Only upper floors can reach the sky.', { foes: 'hushcrow', theme: 'air', deck: 'dog cat bunny', power: 2.8, lanes: 1 }),
  T('t2', 8, 1, '독창회', 'Solo Recital', '쌓을 수 없습니다. 낱개로 버티세요.', 'No stacking allowed. Fight solo.', { foes: 'orc worker archer', deck: 'cat dog chick bunny monkey', rules: { stackMax: -2 }, power: 1.7 }),
  T('t3', 12, 2, '되돌이표', 'Repeat Sign', '해골은 한 번 되살아납니다. 화상과 중독이 해답일지도.', 'Skeletons get up once. Try burn and poison.', { foes: 'skeleton zombie', theme: 'pack', deck: 'caterpillar dog bee chick', power: 2.4, level: 12 }),
  T('t4', 16, 2, '돼지 저금통 은행', 'The Piggy Bank', '흥이 저절로 차지 않습니다. 꿀꿀이로 벌어야 합니다.', 'Groove does not regenerate. Earn it with pigs.', { foes: 'skeleton orc', theme: 'trickle', deck: 'pig cat dog crow giraffe', rules: { groove: 0.12, start: 260 }, power: 1.3, level: 14 }),
  T('t5', 22, 3, '거꾸로 강을 거슬러', 'Upside Down', '뒤집기만으로 다리를 지키세요.', 'Keep your legs alive with Flip alone.', { foes: 'rower raider', theme: 'pack', deck: 'donkey dog parrot monkey hog', maestro: ['flip'], rules: { gauge: 2.5, maxUnits: -14 }, power: 3.3, level: 16, gim: [{ k: 'tide', every: 22, dur: 10, lanes: [0] }] }),
  T('t6', 28, 4, '따뜻한 품', 'Huddle for Warmth', '눈보라가 끊이지 않습니다. 3층을 유지하세요.', 'The blizzard never ends. Stay three floors tall.', { foes: 'snowman ginger snowhat', deck: 'penguin dog fox wolf cow', gim: [{ k: 'blizzard', every: 12, dur: 9 }], power: 5.6, level: 20 }),
  T('t7', 34, 4, '폭탄 돌리기', 'Hot Potato', '자폭하는 적만 옵니다. 싼 동물이 방패입니다.', 'Nothing but bombers. Cheap animals make fine shields.', { foes: 'barrel pumpkin rum', theme: 'bomb', deck: 'bunny cat chick crow penguin', power: 9.5, level: 22, lanes: 3 }),
  T('t8', 42, 5, '박자 맞추기', 'Keep the Beat', '가시가 3초마다 솟습니다. 적을 가시 위에 묶으세요.', 'Spikes every 3 seconds. Pin foes on top of them.', { foes: 'merc spearorc mimic', deck: 'fish penguin elephant giraffe panda', gim: [{ k: 'spikes', lane: 0, x: 15, every: 3, v: 0.2 }, { k: 'spikes', lane: 1, x: 15, every: 3, v: 0.2 }], power: 3.85, level: 24 }),
  T('t9', 50, 6, '갑옷 두드리기', 'Beating on Steel', '방어가 두꺼운 적뿐입니다. 방어를 부수거나 무시하세요.', 'Heavy armor everywhere. Break it or pierce it.', { foes: 'knight nutcracker ram', theme: 'elite', deck: 'crow bee giraffe hog caterpillar panda', power: 2.65, level: 30, eff: [] }),
  T('t10', 58, 6, '홀로 선 거탑', 'The Lone Tower', '동물을 5마리만 둘 수 있지만 5층까지 쌓입니다.', 'Only five animals, but five floors high.', { foes: 'soldier banner knight', deck: 'elephant lion giraffe tiger cow unicorn', rules: { maxUnits: -21, stackMax: 2 }, power: 3.2, level: 34 }),
  T('t11', 66, 7, '디저트 뷔페', 'Dessert Buffet', '끝없이 밀려옵니다. 150초를 버티세요.', 'They keep coming. Hold for 150 seconds.', { foes: 'muffin donut candyfly', theme: 'pack', deck: 'monkey fox lion elephant bee cow parrot', goal: { k: 'survive', t: 150 }, power: 1.95, level: 36, lanes: 3, density: 1.5 }),
  T('t12', 74, 8, '침묵 속의 연주', 'Playing in Silence', '모든 동물이 침묵합니다. 능력 없이 이겨 보세요.', 'Every animal is silenced. Win on raw stats alone.', { foes: 'alien robot ufo', deck: 'tiger panda giraffe hog wolf chick', eff: [tick(1, { a: 'status', who: 'stack', st: 'silence', d: 3 })], power: 3, level: 42, gim: [{ k: 'lowgrav' }] }),
];
export function trialConfig(t: TrialDef): BattleConfig {
  const len = 34, goal = t.goal ?? { k: 'siege' as const };
  const deck: CardSpec[] = t.deck.split(' ').map(id => ({ id, level: t.level, evo: t.level >= 20 ? 1 : 0 }));
  return { seed: hash('trial', t.id), region: t.region, lanes: t.lanes, len, baseHp: 500 + t.level * 40, enemyHp: Math.round((700 + t.level * 40) * t.power), power: { hp: t.power, atk: Math.pow(t.power, 0.85) }, waves: compose(t.foes.split(' '), t.theme, t.lanes, hash('tw', t.id), { dur: t.dur ?? 140, goal, density: t.density ?? 1.2 }), gim: t.gim ?? [], flags: [], goal, deck, maestro: t.maestro, mods: [{ rules: t.rules, eff: t.eff }] };
}

// ───────── mutators for the daily show and high ascensions ─────────
export interface Mutator { id: string; name: L10n; desc: L10n; mod?: ModSource[]; gim?: BattleConfig['gim'] }
export const MUTATORS: Mutator[] = [
  { id: 'swift', name: L('빠른 발', 'Fleet Foes'), desc: L('적의 이동 속도 +35%', 'Foes move 35% faster'), mod: [{ foe: true, eff: [st('spd', 0.35)] }] },
  { id: 'thick', name: L('두꺼운 껍질', 'Thick Hides'), desc: L('적의 피해 감소 +18%', 'Foes take 18% less damage'), mod: [{ foe: true, eff: [st('dr', 0.18)] }] },
  { id: 'vamp', name: L('목마른 밤', 'Thirsty Night'), desc: L('적이 준 피해의 30%를 회복', 'Foes heal for 30% of damage dealt'), mod: [{ foe: true, eff: [st('leech', 0.3)] }] },
  { id: 'glass', name: L('유리 대포', 'Glass Cannons'), desc: L('모두의 공격력 +50%, 체력 −25%', 'Everyone: +50% attack, −25% health'), mod: [{ foe: true, eff: [st('atk', 0.5), st('hp', -0.25)] }, { eff: [st('atk', 0.5), st('hp', -0.25)] }] },
  { id: 'tall', name: L('고층 규제 완화', 'Zoning Relaxed'), desc: L('탑 최대 높이 +1층', '+1 tower floor'), mod: [{ rules: { stackMax: 1 } }] },
  { id: 'poor', name: L('긴축 재정', 'Tight Budget'), desc: L('흥 회복 −20%, 처치 보상 +60%', '−20% groove gain, +60% bounty'), mod: [{ rules: { groove: 0.8, bounty: 1.6 } }] },
  { id: 'storm', name: L('한파', 'Cold Snap'), desc: L('눈보라가 붑니다', 'Blizzards blow'), gim: [{ k: 'blizzard', every: 24, dur: 7 }] },
  { id: 'fog', name: L('짙은 안개', 'Heavy Fog'), desc: L('사거리 −30%', '−30% range'), gim: [{ k: 'fog', v: 0.3 }] },
  { id: 'moon', name: L('달의 인력', 'Moon Pull'), desc: L('저중력: 5층까지 쌓기', 'Low gravity: stack to 5'), gim: [{ k: 'lowgrav' }] },
  { id: 'echo', name: L('두 번째 삶', 'Second Wind'), desc: L('적이 한 번 되살아남', 'Foes revive once'), mod: [{ foe: true, eff: [fl('revive')] }] },
];

// ───────── achievements ─────────
export interface AchDef { id: string; name: L10n; desc: L10n; notes: number; n: number; of: (s: AchView) => number }
export interface AchView { cleared: number; hard: number; stars: number; regions: number; pets: number; evos: number; awakened: number; maxLv: number; recipes: number; relics: number; maestro: number; town: number; townMax: number; kills: number; falls: number; towers: number; wins: number; perfect: number; tourWins: number; tourAsc: number; tourActs: number; trials: number; daily: number; endless: number; foes: number; exped: number; floors: number; unison: number; coins: number }
const A = (id: string, n: number, notes: number, of: (s: AchView) => number, ko: string, en: string, dko: string, den: string): AchDef => ({ id, n, notes, of, name: L(ko, en), desc: L(dko, den) });
export const ACHIEVEMENTS: AchDef[] = [
  A('FIRST_SHOW', 1, 1, s => s.cleared, '첫 공연', 'Opening Night', '스테이지 하나를 클리어하기', 'Clear a stage'),
  A('MEADOW', 1, 2, s => +(s.regions >= 1), '초원의 메아리', 'Meadow Echo', '나팔꽃 초원 해방', 'Free Trumpet Meadow'), A('GRAVE', 1, 2, s => +(s.regions >= 2), '무덤 위의 왈츠', 'Graveside Waltz', '속삭임 묘지 해방', 'Free Whisper Graveyard'),
  A('BAY', 1, 2, s => +(s.regions >= 3), '다시 부르는 뱃노래', 'Shanty Revival', '뼈다귀 해적만 해방', 'Free Bonebone Bay'), A('PEAKS', 1, 2, s => +(s.regions >= 4), '녹아내린 자장가', 'Thawed Lullaby', '자장가 설산 해방', 'Free Lullaby Peaks'),
  A('MAZE', 1, 2, s => +(s.regions >= 5), '돌아온 메아리', 'The Echo Returns', '메아리 미궁 해방', 'Free the Echo Labyrinth'), A('CASTLE', 1, 2, s => +(s.regions >= 6), '성벽을 넘은 북소리', 'Drums Over the Wall', '침묵의 왕성 해방', 'Free Castle Mute'),
  A('SWEETS', 1, 2, s => +(s.regions >= 7), '달콤한 해방', 'Sweet Release', '달콤 왕국 해방', 'Free the Kingdom of Sweets'), A('MOON', 1, 5, s => +(s.regions >= 8), '브레멘에 도착하다', 'Bremen at Last', '침묵의 지휘자를 물리치기', 'Defeat Maestro Silence'),
  A('STARS50', 50, 2, s => s.stars, '별 헤는 밤', 'Counting Stars', '별 50개 모으기', 'Earn 50 stars'), A('STARS120', 120, 3, s => s.stars, '은하수', 'Milky Way', '별 120개 모으기', 'Earn 120 stars'), A('STARS240', 240, 5, s => s.stars, '빛나는 전곡집', 'Complete Works', '별 240개 모으기', 'Earn 240 stars'),
  A('HARD10', 10, 3, s => s.hard, '어려운 편곡', 'Hard Arrangement', '하드 스테이지 10개 클리어', 'Clear 10 hard stages'), A('HARD40', 40, 4, s => s.hard, '비르투오소', 'Virtuoso', '하드 스테이지 40개 클리어', 'Clear 40 hard stages'), A('HARD80', 80, 6, s => s.hard, '전설의 악단', 'Legendary Band', '하드 스테이지 80개 클리어', 'Clear all 80 hard stages'),
  A('PETS8', 8, 1, s => s.pets, '작은 악단', 'Small Band', '동물 8마리 모으기', 'Recruit 8 animals'), A('PETS16', 16, 2, s => s.pets, '큰 악단', 'Big Band', '동물 16마리 모으기', 'Recruit 16 animals'), A('PETS24', 24, 4, s => s.pets, '브레멘 필하모닉', 'Bremen Philharmonic', '동물 24마리 모두 모으기', 'Recruit all 24 animals'),
  A('EVO1', 1, 1, s => s.evos, '새 의상', 'New Costume', '동물을 진화시키기', 'Evolve an animal'), A('EVO24', 24, 3, s => s.evos, '의상실이 꽉 찼어요', 'Full Wardrobe', '진화 24개 해금', 'Unlock 24 evolutions'), A('EVO48', 48, 5, s => s.evos, '모든 갈래길', 'Every Fork', '진화 48개 모두 해금', 'Unlock all 48 evolutions'),
  A('AWAKE1', 1, 2, s => s.awakened, '각성', 'Awakening', '동물을 각성시키기', 'Awaken an animal'), A('AWAKE12', 12, 4, s => s.awakened, '깨어난 악단', 'Band Awakened', '동물 12마리 각성', 'Awaken 12 animals'), A('LV50', 50, 3, s => s.maxLv, '만렙 스타', 'Superstar', '동물 레벨 50 달성', 'Reach level 50 with an animal'),
  A('REC1', 1, 1, s => s.recipes, '우연한 합주', 'Happy Accident', '합주를 처음 발견하기', 'Discover a combo'), A('REC12', 12, 2, s => s.recipes, '편곡 노트', 'Arrangement Notes', '합주 12개 발견', 'Discover 12 combos'), A('REC24', 24, 3, s => s.recipes, '작곡가', 'Composer', '합주 24개 발견', 'Discover 24 combos'), A('REC36', 36, 6, s => s.recipes, '합주책 완성', 'The Complete Combo Book', '합주 36개 모두 발견', 'Discover all 36 combos'),
  A('TOWER50', 50, 1, s => s.towers, '탑 쌓기 초보', 'Apprentice Stacker', '꼭대기까지 쌓은 탑 50개', 'Build 50 full towers'), A('TOWER500', 500, 3, s => s.towers, '탑 쌓기 명인', 'Master Stacker', '꼭대기까지 쌓은 탑 500개', 'Build 500 full towers'), A('FLOOR5', 5, 2, s => s.floors, '하늘까지 5층', 'Five Stories Tall', '5층 탑 쌓기', 'Build a five-floor tower'),
  A('FALL100', 100, 2, s => s.falls, '와르르!', 'Tumble!', '탑이 100번 내려앉기', 'Have towers drop 100 times'), A('KILL500', 500, 1, s => s.kills, '소리 배달부', 'Sound Courier', '적 500명 깨우기', 'Defeat 500 foes'), A('KILL5000', 5000, 3, s => s.kills, '침묵 사냥꾼', 'Silence Hunter', '적 5,000명 깨우기', 'Defeat 5,000 foes'),
  A('PERFECT10', 10, 2, s => s.perfect, '흠집 하나 없이', 'Not a Scratch', '성문 피해 없이 10번 승리', 'Win 10 battles without gate damage'), A('WIN100', 100, 2, s => s.wins, '백 번째 커튼콜', '100th Curtain Call', '전투 100번 승리', 'Win 100 battles'),
  A('RELIC10', 10, 1, s => s.relics, '벼룩시장', 'Flea Market', '유물 10개 모으기', 'Collect 10 relics'), A('RELIC30', 30, 3, s => s.relics, '작은 박물관', 'Small Museum', '유물 30개 모으기', 'Collect 30 relics'), A('RELIC60', 60, 6, s => s.relics, '유물 수집가', 'Curator', '유물 60개 모두 모으기', 'Collect all 60 relics'),
  A('MAESTRO12', 12, 3, s => s.maestro, '완성된 지휘자', 'Finished Conductor', '지휘 스킬 12개 모두 배우기', 'Learn all 12 conductor skills'), A('TOWN20', 20, 2, s => s.town, '북적이는 마을', 'Bustling Town', '마을 건물 레벨 합계 20', 'Reach 20 total town levels'), A('TOWN80', 80, 5, s => s.town, '브레멘 시장님', 'Mayor of Bremen', '마을 건물을 모두 최고 레벨로', 'Max every town building'),
  A('EXPED20', 20, 2, s => s.exped, '전국 순회', 'On the Road', '원정 20번 완료', 'Finish 20 expeditions'), A('TOUR_ACT', 1, 1, s => s.tourActs, '순회의 첫 막', 'Act One', '순회공연 1막 완주', 'Finish act 1 of a World Tour'), A('TOUR_WIN', 1, 3, s => s.tourWins, '월드 투어', 'World Tour', '순회공연 완주', 'Complete a World Tour'), A('TOUR_ASC5', 5, 4, s => s.tourAsc, '까다로운 관객', 'Tough Crowd', '승급 5단계 완주', 'Complete a tour at Rank 5'), A('TOUR_ASC10', 10, 6, s => s.tourAsc, '전설의 투어', 'Legendary Tour', '승급 10단계 완주', 'Complete a tour at Rank 10'),
  A('TRIAL6', 6, 2, s => s.trials, '모범생', 'Honor Student', '시험 무대 6개 통과', 'Pass 6 trials'), A('TRIAL12', 12, 4, s => s.trials, '수석 졸업', 'Valedictorian', '시험 무대 12개 모두 통과', 'Pass all 12 trials'), A('DAILY7', 7, 3, s => s.daily, '일일 단골', 'Regular', '일일 공연 7번 완료', 'Finish 7 daily shows'), A('ENDLESS300', 300, 3, s => s.endless, '끝나지 않는 앙코르', 'Never-Ending Encore', '무한 앙코르에서 300초 버티기', 'Survive 300s in Endless Encore'),
];
