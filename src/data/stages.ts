import { Rng, hash } from '../sim/rng';
import type { BattleConfig, FlagDef, Gimmick, Goal, L10n, Wave } from '../sim/types';
import { L } from './dsl';
import { FOES } from './foes';
import tuning from './tuning.json';

export interface RegionDef { id: number; name: L10n; sub: L10n; boss: string; gim: L10n }
export const REGIONS: RegionDef[] = [
  { id: 1, name: L('나팔꽃 초원', 'Trumpet Meadow'), sub: L('소리를 잃은 들판', 'Fields that lost their sound'), boss: 'B_orc', gim: L('언덕 위에서는 사거리가 25% 늘어납니다.', 'High ground adds 25% range.') },
  { id: 2, name: L('속삭임 묘지', 'Whisper Graveyard'), sub: L('안개 속의 기척', 'Stirrings in the fog'), boss: 'B_vamp', gim: L('안개가 사거리를 줄입니다. 등불을 점령하면 그 길의 안개가 걷힙니다.', 'Fog cuts range. Hold a lantern to clear its lane.') },
  { id: 3, name: L('뼈다귀 해적만', 'Bonebone Bay'), sub: L('노래 없는 뱃사람들', 'Sailors without shanties'), boss: 'B_ship', gim: L('밀물이 들어온 길에서는 걸음이 느려집니다. 물에 익숙한 동물은 괜찮습니다.', 'High tide slows walkers. Swimmers do not mind.') },
  { id: 4, name: L('자장가 설산', 'Lullaby Peaks'), sub: L('얼어붙은 자장가', 'A frozen lullaby'), boss: 'B_snow', gim: L('눈보라가 불면 3층 미만의 탑은 얼어붙듯 느려집니다. 붙어 있으면 따뜻합니다.', 'Blizzards slow towers under 3 floors. Huddle up.') },
  { id: 5, name: L('메아리 미궁', 'Echo Labyrinth'), sub: L('돌아오지 않는 메아리', 'Echoes that never return'), boss: 'B_golem', gim: L('바닥 가시가 일정한 박자로 솟습니다. 적도 다칩니다.', 'Floor spikes rise on a beat and hurt everyone.') },
  { id: 6, name: L('침묵의 왕성', 'Castle Mute'), sub: L('북소리가 금지된 성', 'Where drums are forbidden'), boss: 'B_king', gim: L('성의 공성 병기가 가장 높은 탑의 머리를 노립니다.', 'Castle engines aim at your tallest tower.') },
  { id: 7, name: L('달콤 왕국', 'Kingdom of Sweets'), sub: L('너무 달아서 말이 안 나와', 'Too sweet for words'), boss: 'B_cake', gim: L('시럽 웅덩이에서는 모두 느려집니다.', 'Syrup puddles slow everyone.') },
  { id: 8, name: L('고요의 달', 'The Silent Moon'), sub: L('소리가 전해지지 않는 곳', 'Where sound cannot travel'), boss: 'B_silence', gim: L('저중력! 탑을 5층까지 쌓을 수 있지만 더 멀리 밀려납니다.', 'Low gravity! Stack 5 floors, but fly further when hit.') },
];
export type StarKind = 'time' | 'recipe' | 'lost' | 'nomaestro' | 'tower' | 'perfect' | 'deploy' | 'flag' | 'floors';
export interface StageDef {
  id: string; region: number; n: number; name: L10n; lanes: number; len: number; theme: string; foes: string[]; goal: Goal; gim: Gimmick[]; flags: FlagDef[]; pet?: string; star: [StarKind, number]; boss?: string;
}
type Opt = Partial<Pick<StageDef, 'len' | 'goal' | 'gim' | 'pet' | 'boss'>> & { f?: [number, number][]; lantern?: [number, number][]; grave?: [number, number, string][]; g?: Gimmick[] };
type Row = [ko: string, en: string, lanes: number, theme: string, foes: string, star: string, o?: Opt];
const hill = (lane: number, a: number, b: number): Gimmick => ({ k: 'hill', lane, a, b }), spikes = (lane: number, x: number, every = 6): Gimmick => ({ k: 'spikes', lane, x, every, v: 0.16 }), syrup = (lane: number, a: number, b: number): Gimmick => ({ k: 'syrup', lane, a, b });
const tide = (...lanes: number[]): Gimmick => ({ k: 'tide', every: 22, dur: 10, lanes }), fog: Gimmick = { k: 'fog', v: 0.3 }, storm: Gimmick = { k: 'blizzard', every: 24, dur: 7 }, siege = (v = 60, every = 9): Gimmick => ({ k: 'siege', every, v }), moon: Gimmick = { k: 'lowgrav' };
const surv = (t: number): Goal => ({ k: 'survive', t }), cart: Goal = { k: 'escort', hp: 1 }, bossG: Goal = { k: 'boss' };

const ROWS: Row[][] = [[
  ['첫 리허설', 'First Rehearsal', 1, 'trickle', 'orc', 'time 80', { len: 24 }],
  ['쌓아 볼까', 'Stack Up', 1, 'trickle', 'orc archer', 'floors 3', { len: 26, pet: 'bunny' }],
  ['언덕 위의 활쟁이', 'Archers on the Hill', 1, 'mixed', 'archer orc', 'lost 8', { len: 30, g: [hill(0, 9, 14)] }],
  ['두 갈래 오솔길', 'The Forked Path', 2, 'split', 'orc archer', 'flag 2', { pet: 'donkey', f: [[0, 0.5], [1, 0.5]] }],
  ['망치 소리', 'Sound of Hammers', 2, 'elite', 'worker orc', 'tower 3', { pet: 'pig', f: [[0, 0.5]] }],
  ['데굴데굴 배럴', 'Barrels Ahoy', 2, 'bomb', 'barrel orc archer', 'lost 12'],
  ['검은 날개', 'Black Wings', 2, 'air', 'hushcrow orc', 'recipe 1', { pet: 'cow' }],
  ['수레를 지켜라', 'Guard the Cart', 1, 'mixed', 'orc worker archer', 'perfect 1', { goal: cart, len: 30 }],
  ['우르크의 앞마당', "Urk's Front Yard", 3, 'split', 'orc worker archer hushcrow', 'time 170', { pet: 'monkey', f: [[1, 0.5]], g: [hill(0, 10, 15), hill(2, 10, 15)] }],
  ['오크 대장 우르크', 'Warchief Urk', 2, 'boss', 'orc worker archer', 'nomaestro 1', { boss: 'B_orc', goal: bossG }],
], [
  ['삐걱대는 문', 'The Creaky Gate', 2, 'trickle', 'skeleton', 'time 130'],
  ['되살아나는 소리', 'Bones Again', 2, 'pack', 'skeleton orc', 'lost 12', { pet: 'caterpillar', grave: [[0, 0.62, 'skeleton']] }],
  ['안개 등불', 'Lantern in the Fog', 2, 'mixed', 'zombie skeleton', 'flag 2', { g: [fog], lantern: [[0, 0.45], [1, 0.45]] }],
  ['속삭이는 것들', 'Whisperers', 2, 'air', 'ghost skeleton', 'recipe 1', { g: [fog], lantern: [[0, 0.5]] }],
  ['홀린 늑대', 'The Hushed Wolf', 2, 'pack', 'skeleton zombie ghost', 'tower 4', { pet: 'wolf', f: [[1, 0.5]] }],
  ['호박 폭탄 축제', 'Pumpkin Bash', 3, 'bomb', 'pumpkin skeleton', 'lost 15', { f: [[1, 0.5]] }],
  ['묘지기의 밤', "The Keeper's Shift", 2, 'elite', 'keeper zombie skeleton', 'time 170', { grave: [[0, 0.6, 'zombie'], [1, 0.6, 'skeleton']] }],
  ['종탑의 기린', 'The Belfry Giraffe', 3, 'split', 'ghost zombie archer', 'deploy 40', { pet: 'giraffe', g: [fog], lantern: [[1, 0.45]] }],
  ['새벽까지', 'Until Dawn', 3, 'pack', 'zombie skeleton ghost pumpkin', 'perfect 1', { goal: surv(150), grave: [[1, 0.6, 'skeleton']] }],
  ['뱀파이어 백작', 'Count Vesper', 2, 'boss', 'skeleton ghost zombie', 'recipe 2', { boss: 'B_vamp', goal: bossG, g: [fog], lantern: [[0, 0.4], [1, 0.4]] }],
], [
  ['갈매기도 조용한 부두', 'Quiet Docks', 2, 'trickle', 'raider', 'time 140'],
  ['밀물과 썰물', 'Ebb and Flow', 2, 'mixed', 'raider crew', 'lost 14', { pet: 'fish', g: [tide(0)] }],
  ['갑판 포격', 'Deck Barrage', 2, 'mixed', 'gunner raider', 'tower 3', { f: [[0, 0.5], [1, 0.5]] }],
  ['목말 해적단', 'Piggyback Pirates', 2, 'elite', 'crew raider', 'floors 3', { g: [tide(1)] }],
  ['해적의 앵무새', "The Pirate's Parrot", 3, 'split', 'raider gunner crew', 'recipe 2', { pet: 'parrot', f: [[1, 0.5]] }],
  ['쪽배 상륙', 'Rowboat Landing', 3, 'pack', 'rower raider', 'lost 18', { g: [tide(0, 2)] }],
  ['럼주 창고', 'The Rum Cellar', 2, 'bomb', 'rum raider gunner', 'time 170', { f: [[1, 0.55]] }],
  ['홀린 멧돼지', 'The Hushed Boar', 2, 'elite', 'rower crew gunner', 'nomaestro 1', { pet: 'hog', g: [tide(0, 1)] }],
  ['보물 수레 호송', 'Treasure Convoy', 3, 'mixed', 'raider rower gunner crew', 'perfect 1', { goal: cart, len: 36, g: [tide(0, 2)] }],
  ['유령선 침묵호', 'The Mute Galleon', 3, 'boss', 'raider crew rower', 'tower 5', { boss: 'B_ship', goal: bossG, g: [tide(0, 2)] }],
], [
  ['첫눈', 'First Snow', 2, 'pack', 'ginger', 'time 130'],
  ['굴러온 눈덩이', 'Snowballing', 2, 'mixed', 'snowman ginger', 'lost 14', { pet: 'penguin' }],
  ['눈보라 주의보', 'Blizzard Warning', 2, 'mixed', 'snowhat snowman', 'floors 3', { g: [storm], f: [[0, 0.5]] }],
  ['생강빵 행진곡', 'Gingerbread March', 3, 'pack', 'ginger snowhat', 'recipe 2', { f: [[0, 0.5], [2, 0.5]] }],
  ['눈밭의 여우', 'Fox in the Snow', 2, 'elite', 'snowman nutcracker ginger', 'tower 4', { pet: 'fox', g: [storm] }],
  ['폭주 순록', 'Stampede!', 3, 'pack', 'reindeer ginger', 'lost 18', { f: [[1, 0.5]] }],
  ['호두까기의 규율', "Nutcrackers' Drill", 2, 'elite', 'nutcracker snowhat', 'nomaestro 1', { g: [storm] }],
  ['얼음 폭포의 코끼리', 'Elephant at the Icefall', 3, 'split', 'nutcracker reindeer snowman', 'time 190', { pet: 'elephant', g: [storm], f: [[1, 0.5]] }],
  ['산장의 긴 밤', 'Long Night at the Lodge', 3, 'pack', 'ginger snowman reindeer snowhat', 'perfect 1', { goal: surv(160), g: [storm] }],
  ['눈사람 대왕', 'King Snowdrift', 2, 'boss', 'ginger snowhat snowman nutcracker', 'recipe 3', { boss: 'B_snow', goal: bossG, g: [storm] }],
], [
  ['미궁 입구', 'Labyrinth Gate', 2, 'mixed', 'merc spearorc', 'time 160', { g: [spikes(0, 14)] }],
  ['주술사의 북', "The Shaman's Drum", 2, 'elite', 'shaman spearorc orc', 'recipe 2', { pet: 'bee' }],
  ['가시 복도', 'Spike Corridor', 3, 'split', 'merc spearorc', 'lost 16', { g: [spikes(0, 12), spikes(1, 16), spikes(2, 12)] }],
  ['수상한 보물', 'Suspicious Treasure', 2, 'elite', 'mimic merc', 'tower 4', { f: [[0, 0.5], [1, 0.5]] }],
  ['홀린 판다', 'The Hushed Panda', 2, 'mixed', 'merc shaman spearorc', 'floors 3', { pet: 'panda', g: [spikes(0, 15), spikes(1, 15)] }],
  ['메아리의 방', 'Chamber of Echoes', 3, 'air', 'echo spearorc', 'recipe 3', { f: [[1, 0.5]] }],
  ['용병단의 거래', "The Mercs' Bargain", 3, 'elite', 'merc mimic shaman', 'deploy 45', { g: [spikes(1, 14, 5)] }],
  ['까마귀의 거래', "The Crow's Deal", 2, 'air', 'echo mimic hushcrow', 'time 190', { pet: 'crow', g: [spikes(0, 14), spikes(1, 18)] }],
  ['끝없는 계단', 'The Endless Stair', 1, 'pack', 'spearorc merc echo mimic', 'perfect 1', { goal: surv(170), g: [spikes(0, 12, 5)] }],
  ['미궁 수호상', 'Labyrinth Colossus', 2, 'boss', 'merc echo shaman', 'nomaestro 1', { boss: 'B_golem', goal: bossG, g: [spikes(0, 14), spikes(1, 14)] }],
], [
  ['성문 앞', 'Before the Gate', 2, 'pack', 'soldier', 'time 160', { f: [[0, 0.5]] }],
  ['발리스타 사거리', 'Ballista Range', 2, 'mixed', 'ballista soldier', 'lost 16', { g: [siege(50, 10)] }],
  ['홀린 호랑이', 'The Hushed Tiger', 3, 'split', 'soldier knight ballista', 'tower 5', { pet: 'tiger', f: [[1, 0.5]] }],
  ['공성추 전진', 'Rams Advance', 2, 'elite', 'ram soldier', 'floors 3', { g: [siege(60, 10)] }],
  ['펄럭이는 군기', 'Banners High', 3, 'elite', 'banner knight soldier', 'recipe 3', { f: [[0, 0.5], [2, 0.5]] }],
  ['왕의 사자', "The King's Lion", 2, 'mixed', 'knight banner catapult', 'nomaestro 1', { pet: 'lion', g: [siege(70, 9)] }],
  ['투석기 진지', 'Catapult Ridge', 3, 'mixed', 'catapult ballista soldier', 'time 200', { f: [[1, 0.55]], g: [siege(60, 8)] }],
  ['승전 행렬', 'Victory Parade', 3, 'split', 'soldier knight ram banner', 'perfect 1', { goal: cart, len: 38 }],
  ['마지막 보루', 'The Last Bastion', 3, 'elite', 'knight ram catapult banner', 'lost 24', { goal: surv(180), g: [siege(80, 9)] }],
  ['검은 기사왕', 'The Black Regent', 3, 'boss', 'soldier knight banner', 'recipe 3', { boss: 'B_king', goal: bossG, g: [siege(80, 10)] }],
], [
  ['설탕 국경', 'Sugar Border', 2, 'pack', 'muffin', 'time 150', { g: [syrup(0, 12, 17)] }],
  ['굴러라 도넛', 'Donut Derby', 3, 'pack', 'donut muffin', 'lost 18', { f: [[1, 0.5]] }],
  ['층층 버거 탑', 'Burger Towers', 2, 'elite', 'burger muffin', 'floors 3', { g: [syrup(0, 10, 15), syrup(1, 15, 20)] }],
  ['설탕 바른 설호', 'Frosted Tiger', 3, 'split', 'icecream donut muffin', 'tower 5', { pet: 'snowtiger', g: [syrup(1, 12, 18)] }],
  ['치유사탕 공방', 'Lolly Workshop', 2, 'elite', 'lolly burger donut', 'recipe 3', { f: [[0, 0.5], [1, 0.5]] }],
  ['탄산 대폭발', 'Fizz Panic', 3, 'bomb', 'soda muffin icecream', 'lost 20', { g: [syrup(0, 12, 16), syrup(2, 12, 16)] }],
  ['솜사탕 함대', 'Cotton Fleet', 3, 'air', 'candyfly muffin donut', 'time 200', { f: [[1, 0.5]] }],
  ['결혼 케이크 배달', 'Wedding Delivery', 2, 'mixed', 'burger donut lolly icecream', 'perfect 1', { goal: cart, len: 36, g: [syrup(1, 14, 19)] }],
  ['당 충전 대소동', 'Sugar Rush', 3, 'pack', 'muffin donut soda candyfly', 'nomaestro 1', { goal: surv(180) }],
  ['생일 케이크 대왕', 'Emperor Gateau', 3, 'boss', 'muffin donut lolly icecream', 'recipe 4', { boss: 'B_cake', goal: bossG, g: [syrup(0, 12, 17), syrup(2, 12, 17)] }],
], [
  ['소리 없는 착륙', 'Silent Landing', 2, 'mixed', 'alien ufo', 'floors 5', { g: [moon] }],
  ['광선 접시 편대', 'Saucer Squadron', 3, 'air', 'ufo ufobeam', 'time 180', { g: [moon], f: [[1, 0.5]] }],
  ['별을 삼킨 유니콘', 'Star-Eater Unicorn', 2, 'elite', 'robot alien ufo', 'tower 5', { pet: 'unicorn', g: [moon] }],
  ['정적 로봇 공장', 'Static Factory', 2, 'elite', 'robot turret', 'recipe 3', { g: [moon], f: [[0, 0.5], [1, 0.5]] }],
  ['모선 강하', 'Mothership Descent', 3, 'boss', 'ufo alien robot', 'lost 24', { boss: 'mothership', goal: bossG, g: [moon] }],
  ['길 잃은 비행사들', 'Lost in Space', 3, 'mixed', 'astro alien turret', 'nomaestro 1', { g: [moon] }],
  ['포탑 능선', 'Turret Ridge', 3, 'split', 'turret robot ufobeam', 'time 200', { g: [moon, hill(1, 12, 18)] }],
  ['마지막 무대로', 'To the Final Stage', 3, 'split', 'alien robot turret ufo', 'perfect 1', { goal: cart, len: 38, g: [moon] }],
  ['정적의 폭풍', 'Storm of Stillness', 3, 'pack', 'alien ufobeam robot astro', 'recipe 4', { goal: surv(200), g: [moon, fog] }],
  ['침묵의 지휘자', 'Maestro Silence', 3, 'boss', 'alien robot ufo astro', 'tower 6', { boss: 'B_silence', goal: bossG, g: [moon] }],
]];

export const STAGES: StageDef[] = ROWS.flatMap((rows, r) => rows.map((x, i): StageDef => {
  const [ko, en, lanes, theme, foes, star, o = {}] = x, len = o.len ?? (lanes === 1 ? 32 : 34), [sk, sv] = star.split(' ');
  const flags: FlagDef[] = [...(o.f ?? []).map(([lane, p]) => ({ lane, x: Math.round(len * p), kind: 'stage' as const, v: 3 })), ...(o.lantern ?? []).map(([lane, p]) => ({ lane, x: Math.round(len * p), kind: 'lantern' as const })), ...(o.grave ?? []).map(([lane, p, spawn]) => ({ lane, x: Math.round(len * p), kind: 'grave' as const, spawn, every: 16 }))];
  return { id: `${r + 1}-${i + 1}`, region: r + 1, n: i + 1, name: L(ko, en), lanes, len, theme, foes: foes.split(' '), goal: o.goal ?? { k: 'siege' }, gim: o.g ?? [], flags, pet: o.pet, boss: o.boss, star: [sk as StarKind, sk === 'time' ? (tuning as { time?: Record<string, number> }).time?.[`${r + 1}-${i + 1}`] ?? +sv : +sv] };
}));
export const STAGE: Record<string, StageDef> = Object.fromEntries(STAGES.map(s => [s.id, s]));
export const stageIndex = (s: StageDef) => (s.region - 1) * 10 + s.n - 1;

// ───────── wave composer: rhythm of phrases with rising budget, so no stage is a flat trickle ─────────
type Phrase = 'solo' | 'pack' | 'duo' | 'split' | 'air' | 'bomb' | 'heavy';
const THEME: Record<string, Phrase[]> = {
  trickle: ['solo', 'solo', 'pack', 'solo', 'duo', 'pack'], pack: ['pack', 'solo', 'pack', 'duo', 'split', 'pack'], mixed: ['duo', 'solo', 'duo', 'pack', 'heavy', 'duo'], split: ['split', 'solo', 'split', 'duo', 'split', 'heavy'],
  air: ['air', 'solo', 'air', 'duo', 'split', 'air'], bomb: ['solo', 'bomb', 'pack', 'bomb', 'duo', 'bomb'], elite: ['solo', 'heavy', 'duo', 'heavy', 'pack', 'heavy'], boss: ['solo', 'pack', 'duo', 'solo', 'split', 'duo'],
};
const worth = (id: string) => FOES[id].bounty ?? 10;
export function compose(foes: string[], theme: string, lanes: number, seed: number, o: { boss?: string; pet?: string; dur?: number; density?: number; goal?: Goal } = {}): Wave[] {
  const r = new Rng(seed), w: Wave[] = [], seq = THEME[theme] ?? THEME.mixed, dur = o.dur ?? 150, den = (o.density ?? 1) * (0.8 + 0.2 * lanes), light = [...foes].sort((a, b) => worth(a) - worth(b)), heavy = light[light.length - 1];
  const air = foes.filter(f => FOES[f].tags?.includes('flying')), bomb = foes.filter(f => FOES[f].suicide), ln = () => r.int(lanes);
  const put = (id: string, at: number, budget: number, lane: number, gap: number, x: Partial<Wave> = {}) => { w.push({ id, at: +at.toFixed(1), lane, n: Math.max(1, Math.min(9, Math.round(budget / worth(id)))), gap, ...x }); };
  let t = 3, i = 0;
  while (t < dur) {
    // New enemies debut alone: early phrases only use the first foes of the roster.
    const known = foes.slice(0, Math.max(1, Math.min(foes.length, 1 + Math.floor(t / (dur / (foes.length + 0.5)))))), pick = () => r.pick(known), budget = den * (11 + t * 0.21), ph = seq[i % seq.length], lane = ln();
    if (ph === 'solo') put(pick(), t, budget * 0.7, lane, 2.4);
    else if (ph === 'pack') put(known.reduce((a, b) => worth(a) <= worth(b) ? a : b), t, budget * 1.15, lane, 0.7);
    else if (ph === 'duo') { const [a, b] = [pick(), pick()]; put(a, t, budget * 0.6, lane, 1.2); put(b, t + 2.2, budget * 0.6, lane, 1.4); }
    else if (ph === 'split') { for (let l = 0; l < lanes; l++) put(pick(), t + l * 0.8, budget * 1.25 / lanes, l, 1.1); }
    else if (ph === 'air') put(air.find(a => known.includes(a)) ?? pick(), t, budget * 0.95, lane, 1.2);
    else if (ph === 'bomb') { const b = bomb.find(b => known.includes(b)); put(b ?? pick(), t, budget * 0.8, lane, 1.6); }
    else { put(known.includes(heavy) ? heavy : pick(), t, budget * 0.75, lane, 2.5); put(known[0], t + 1.5, budget * 0.45, lane, 0.9); }
    i++; t += (i % 4 === 0 ? 15 : 9.5) + r.next() * 2;
  }
  // After the authored section the pressure keeps looping so a stalemate cannot last forever.
  put(light[0], dur + 6, den * 38, -1, 0.9, { every: 15 }); put(r.pick(foes), dur + 13, den * 34, -1, 1.5, { every: 21 });
  if (!o.goal || o.goal.k === 'siege') { put(light[0], 0.5, den * 26, -1, 0.5, { hp: 0.75 }); put(heavy, 0.5, den * 40, -1, 1, { hp: 0.4 }); }
  if (o.pet) w.push({ id: 'h_' + o.pet, at: 0.8, lane: Math.floor(lanes / 2), n: 1, hp: 0.65 });
  if (o.boss) w.push({ id: o.boss, at: 34, lane: Math.floor(lanes / 2), n: 1 });
  return w;
}

type Tune = Record<string, number>;
const T = tuning as { stage: Tune; hard: Tune; base: Tune; hardBase: Tune };
/** Expected card level when a player first reaches this stage; tuning and rewards are both built on it. */
export const expectedLevel = (i: number) => 1 + Math.round(i * 0.55);
export const levelCap = (cleared: number) => Math.min(50, 8 + Math.floor(cleared / 10) * 6);
export function stageConfig(s: StageDef, hard: boolean, seed = hash('stage', s.id, hard ? 'h' : 'n')): Omit<BattleConfig, 'deck' | 'maestro' | 'mods'> {
  const i = stageIndex(s), p = hard ? T.hard[s.id] ?? 6 : T.stage[s.id] ?? 1 + i * 0.06, base = 420 + i * 34, bm = (hard ? T.hardBase : T.base)[s.id] ?? 1;
  const waves = compose(hard ? [...s.foes, REGION_ELITE[s.region]].filter((x, k, a) => a.indexOf(x) === k) : s.foes, s.theme, s.lanes, hash('wave', s.id, hard ? 1 : 0), { boss: s.boss, pet: s.pet, dur: s.goal.k === 'survive' ? s.goal.t : 130 + s.region * 4, density: (hard ? 1.2 : 1) * (0.95 + 0.1 * s.region), goal: s.goal });
  return { seed, region: s.region, lanes: s.lanes, len: s.len, baseHp: Math.round(base * (hard ? 2.6 : 1)), enemyHp: Math.round((420 + 60 * s.n + i * 26) * p * bm * (s.goal.k === 'boss' ? 1.2 : 1)), power: { hp: p, atk: Math.pow(p, 0.85) }, waves, gim: s.gim, flags: s.flags, goal: s.goal.k === 'escort' ? { k: 'escort', hp: Math.round((700 + i * 60) * (hard ? 2.6 : 1)) } : s.goal };
}
const REGION_ELITE: Record<number, string> = { 1: 'reindeer', 2: 'echo', 3: 'merc', 4: 'knight', 5: 'ram', 6: 'burger', 7: 'robot', 8: 'knight' };
