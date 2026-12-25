import type { L } from '../core/i18n';
import { sub, type Rng } from '../core/rng';
import { BOSSES, ENEMIES, ENEMY, type Affix } from './enemies';
import { TUNED } from './tuned';
import { baseFoe, type Flag, type Foe } from './rules';

export type TileKind = 'power' | 'wind' | 'focus' | 'fortune' | 'lookout' | 'bulwark';
/** 특별한 칸의 값. 규칙과 설명 글이 함께 쓴다. */
export const TILE_V = { power: 0.45, wind: 0.4, focus: 0.35, fortune: 0.25, lookout: 0.2, bulwark: 0.2 };
const pc = (x: number): string => `${Math.round(x * 100)}%`;
export const TILES: Record<TileKind, { name: L; desc: L; icon: string; color: string }> = {
  power: { name: ['피의 제단', 'Blood Altar'], desc: [`공격력 +${pc(TILE_V.power)}`, `Attack +${pc(TILE_V.power)}`], icon: 'drop', color: '#c2402f' },
  wind: { name: ['바람받이', 'Windbreak'], desc: [`공격 속도 +${pc(TILE_V.wind)}`, `Attack speed +${pc(TILE_V.wind)}`], icon: 'wind-slap', color: '#9fc0c4' },
  focus: { name: ['기도터', 'Prayer Ground'], desc: [`기술 대기 시간 -${pc(TILE_V.focus)}`, `Skill cooldown -${pc(TILE_V.focus)}`], icon: 'candle-flame', color: '#9a7fd0' },
  fortune: { name: ['교수대', 'Gallows Hill'], desc: [`여기서 계승하면 격상 확률 +${pc(TILE_V.fortune)}`, `Merging here: ascension +${pc(TILE_V.fortune)}`], icon: 'gallows', color: '#d9b24a' },
  lookout: { name: ['망루', 'Watchtower'], desc: [`사거리 +1.5, 공격력 +${pc(TILE_V.lookout)}`, `Range +1.5, attack +${pc(TILE_V.lookout)}`], icon: 'watchtower', color: '#8fae62' },
  bulwark: { name: ['흉벽', 'Battlement'], desc: [`공격력 +${pc(TILE_V.bulwark)}. 기절하거나 묶이지 않는다`, `Attack +${pc(TILE_V.bulwark)}. Cannot be stunned or bound`], icon: 'stone-wall', color: '#8d97a8' },
};
export type GoalKind = 'clear' | 'wall' | 'star' | 'great' | 'drafts' | 'time' | 'bonds' | 'lv3' | 'nofire' | 'legend' | 'gold' | 'works' | 'nowork' | 'calls';
export interface Goal { kind: GoalKind; n: number }
export const GOALS: Record<GoalKind, L> = {
  clear: ['성문을 지켜 낸다', 'Hold the gate'], wall: ['성벽 체력 {0}% 이상으로 끝낸다', 'Finish with {0}% wall HP or more'], star: ['별 {0} 용병을 만든다', 'Raise a {0}-star mercenary'], great: ['대낙인을 {0}번 새긴다', 'Forge {0} Great Brand(s)'], drafts: ['징집 {0}번 안에 끝낸다', 'Win with {0} drafts or fewer'], time: ['{0}초 안에 끝낸다', 'Win within {0} seconds'], bonds: ['인연 {0}개를 동시에 켠다', 'Have {0} bonds active at once'],
  lv3: ['3단계 낙인을 {0}개 만든다', 'Raise {0} brand(s) to level III'], nofire: ['아무도 방출하지 않는다', 'Release nobody'], legend: ['전설 용병을 {0}명 만든다', 'Raise {0} legendary mercenary'], gold: ['금화 {0} 이상 남기고 끝낸다', 'Finish holding {0} gold or more'], works: ['시설 단계의 합을 {0}까지 올린다', 'Reach {0} total work levels'], nowork: ['시설을 짓지 않고 끝낸다', 'Win without building any works'], calls: ['웨이브를 {0}번 일찍 부른다', 'Call {0} waves early'],
};
export interface Region { id: string; name: L; blurb: L; accent: string }
export const REGIONS: Region[] = [
  { id: 'pass', name: ['잿빛 고개', 'Ashen Pass'], accent: '#a89a80', blurb: ['왕국으로 들어오는 마지막 고개. 피난민이 지나간 자리로 적이 온다.', 'The last pass into the realm. The enemy walks in the footprints of the refugees.'] },
  { id: 'fen', name: ['썩은 늪', 'Rotting Fen'], accent: '#8b9a5a', blurb: ['가라앉은 수도원이 아직도 종을 친다. 대답하지 마라.', 'A drowned abbey still rings its bell. Do not answer.'] },
  { id: 'ridge', name: ['서리 능선', 'Frost Ridge'], accent: '#8fb0c8', blurb: ['얼어 죽은 군대가 줄을 맞춰 서 있다. 가끔 줄이 줄어든다.', 'An army froze here, still in ranks. Some days the ranks are shorter.'] },
  { id: 'waste', name: ['붉은 황무지', 'Red Waste'], accent: '#c06a40', blurb: ['백 번의 전투가 땅을 붉게 물들였다. 땅은 아직 목이 마르다.', 'A hundred battles dyed this ground. It is still thirsty.'] },
  { id: 'graves', name: ['통곡의 묘역', 'Weeping Graves'], accent: '#7fa89a', blurb: ['무덤이 안쪽에서 열린다.', 'Here, the graves open from within.'] },
  { id: 'wood', name: ['검은 숲', 'Black Wood'], accent: '#6d8a55', blurb: ['나무가 사람을 기억한다. 도끼 자국까지 전부.', 'The trees remember people. Every axe mark.'] },
  { id: 'capital', name: ['몰락한 왕도', 'Fallen Capital'], accent: '#d08040', blurb: ['왕이 불을 질렀다. 불은 아직 명령을 기다린다.', 'The king set it alight. The fire still awaits his orders.'] },
  { id: 'gate', name: ['심연의 문', 'Gate of the Abyss'], accent: '#a05fd0', blurb: ['여기서부터는 돌아온 사람이 없다. 돌아온 것은 있다.', 'No one has come back from here. Some things have.'] },
];
export interface StageDef { id: string; region: number; index: number; name: L; pool: string[]; tiles: { c: number; r: number; k: TileKind }[]; goals: Goal[]; hp: number; waves: number; boss: string | null; rules: string[]; /** 여기서 처음 만나는 적 */ intro?: string }
const CODE = { p: 'power', w: 'wind', f: 'focus', l: 'fortune', o: 'lookout', b: 'bulwark' } as const;
const T = (s: string): StageDef['tiles'] => (s ? s.split(' ').map((x) => ({ c: +x[0], r: +x[1], k: CODE[x[2] as 'p'] })) : []);
const G = (s: string): Goal[] => [{ kind: 'clear', n: 1 }, ...s.split(' ').map((x) => { const [k, n] = x.split(':'); return { kind: k as GoalKind, n: +(n ?? 1) }; })];
type Row = [string, string, string, string, string, string?];
/** 이름, 영어 이름, 나오는 적(앞쪽이 주력), 특별한 칸, 목표, 전장 규칙 */
const ROWS: Row[][] = [
  [
    ['무너진 검문소', 'The Broken Checkpoint', 'raider', '', 'wall:70 star:4'],
    ['개 짖는 골짜기', 'Hound Hollow', 'raider hound', '43p', 'wall:60 star:5'],
    ['탈영병의 야영지', "Deserters' Camp", 'raider deserter hound', '33w 53w', 'wall:60 bonds:3'],
    ['오크의 선발대', 'Orc Vanguard', 'raider deserter', '42f', 'gold:60 great:1'],
    ['약탈당한 마을', 'The Plundered Village', 'goblin raider hound', '41l 43p', 'gold:80 star:5'],
    ['쇠뇌 언덕', 'Crossbow Hill', 'crossbowman raider deserter', '21o 61o', 'wall:70 works:2'],
    ['불탄 다리', 'The Burnt Bridge', 'deserter goblin crossbowman hound', '13b 73b 42w', 'nofire time:330'],
    ['배신자의 문', "The Traitor's Gate", 'deserter raider crossbowman goblin', '43p 31o 51o', 'wall:50 star:6'],
  ],
  [
    ['물먹은 길', 'The Sodden Road', 'zombie raider', '41o', 'wall:60 star:5'],
    ['말벌 둥지', 'Wasp Nest', 'zombie insect', '43w 21o', 'wall:70 bonds:4'],
    ['역병 마차', 'The Plague Cart', 'plaguebearer zombie hound', '42f', 'great:1 wall:60'],
    ['가라앉은 종탑', 'The Drowned Belfry', 'zombie insect plaguebearer', '32b 52b', 'lv3:1 wall:50'],
    ['부푼 자들의 행렬', 'March of the Bloated', 'bloater zombie insect', '43o', 'wall:75 works:3'],
    ['발밑의 이빨', 'Teeth Below', 'worm zombie plaguebearer', '13p 73p 42l', 'nofire time:320', 'ambush'],
    ['살의 정원', 'Garden of Flesh', 'blob bloater worm', '31f 51f', 'drafts:58 great:2'],
    ['대주교의 미사', "The Archbishop's Mass", 'plaguebearer blob zombie bloater', '43p 41f', 'wall:50 star:6'],
  ],
  [
    ['눈먼 고갯길', 'Blind Pass', 'frosthound raider', '43b', 'wall:60 star:6'],
    ['늑대의 만찬', "Wolves' Supper", 'wolf frosthound', '33p 53p', 'bonds:4 wall:60'],
    ['얼어붙은 진형', 'The Frozen Ranks', 'icewraith deserter', '42w 21o 61o', 'lv3:1 time:330', 'night'],
    ['어미의 굴', "The Mother's Den", 'frosthound wolf icewraith', '43l', 'wall:50 great:1'],
    ['광전사의 술잔', "The Berserkers' Cup", 'berserker frosthound crossbowman', '13w 73w', 'wall:70 calls:4'],
    ['무너지는 빙벽', 'The Calving Wall', 'frosttroll wolf', '42p 40f', 'drafts:60 star:6'],
    ['하얀 침묵', 'White Silence', 'icewraith frosttroll berserker', '31o 51o 43p', 'legend:1 wall:60', 'silence'],
    ['야를의 전당', "The Jarl's Hall", 'berserker wolf frosttroll frosthound', '43b 32w 52w', 'wall:50 great:2'],
  ],
  [
    ['첫 번째 군기', 'The First Banner', 'orc raider', '42p', 'wall:60 star:6'],
    ['깃발 아래의 자들', 'Those Under the Banner', 'bannerman orc hound', '33w 53w', 'bonds:5 works:3'],
    ['방패의 강', 'River of Shields', 'shieldwall crossbowman orc', '43f 41o', 'great:2 wall:60'],
    ['거상이 일어선 자리', 'Where the Colossus Rose', 'orc shieldwall bannerman', '13p 73p', 'wall:50 lv3:2'],
    ['공성의 날', 'Siege Day', 'ram orc raider', '42l 43b', 'wall:70 works:5', 'works'],
    ['돌 날개', 'Wings of Stone', 'gargoyle bannerman hound', '21o 61o', 'time:330 nofire'],
    ['채찍과 뼈', 'Whip and Bone', 'driver orc ram berserker', '32f 52f 43p', 'calls:5 wall:60', 'frenzied'],
    ['용이 앉은 언덕', "The Wyrm's Hill", 'gargoyle orc driver shieldwall', '33b 53b 41p', 'wall:50 legend:1'],
  ],
  [
    ['열린 무덤들', 'The Open Graves', 'skeleton hollow', '43p', 'wall:60 star:6'],
    ['굶주린 묘지기', 'The Hungry Sexton', 'ghoul skeleton', '42w 40f', 'bonds:5 great:1'],
    ['이름 없는 행렬', 'Procession of the Nameless', 'hollow wraith', '21o 61o', 'wall:70 calls:5', 'swarm'],
    ['잊힌 왕릉', 'The Forgotten Tomb', 'mummy hollow skeleton', '32b 52b', 'lv3:2 wall:50'],
    ['속삭이는 납골당', 'The Whispering Ossuary', 'necromancer skeleton ghoul', '43f 41l', 'works:5 time:340'],
    ['달 없는 밤', 'Moonless Night', 'wraith ghoul mummy', '13p 73p', 'nofire legend:1', 'night'],
    ['두 번 죽은 자들', 'The Twice-Dead', 'skeleton necromancer mummy wraith', '33w 53w 40o', 'drafts:62 great:2'],
    ['강령 군주의 옥좌', "The Necrolord's Throne", 'necromancer skeleton hollow mummy', '43p 31f 51f', 'wall:50 star:7'],
  ],
  [
    ['실이 걸린 길', 'The Threaded Path', 'spider spiderling', '43w', 'wall:60 star:6'],
    ['피로 그린 문양', 'Signs in Blood', 'cultist wolf', '42f 21o', 'great:1 bonds:5'],
    ['알의 무게', 'The Weight of Eggs', 'broodmother spider', '33p 53p', 'wall:70 lv3:2'],
    ['실 잣는 어미의 둥지', "The Spinner's Nest", 'spider spiderling broodmother', '43b 41p', 'wall:50 works:5'],
    ['저주를 거는 자들', 'The Hexers', 'warlock cultist hound', '13o 73o', 'time:340 calls:5', 'silence'],
    ['발소리', 'Footfalls', 'troll cultist', '42l 32w 52w', 'legend:1 nofire', 'titans'],
    ['숲이 다가온다', 'The Forest Approaches', 'troll broodmother warlock spiderling', '43p 21f 61f', 'great:3 wall:60', 'ambush'],
    ['뿔 달린 신', 'The Horned God', 'troll cultist spider warlock', '33b 53b 42p', 'wall:50 star:7'],
  ],
  [
    ['불타는 성벽 밖', 'Outside the Burning Wall', 'zealot raider', '43b', 'wall:60 star:7'],
    ['무릎 꿇은 거리', 'Kneeling Street', 'penitent zealot', '41o 42w', 'wall:75 great:2'],
    ['칼이 숨은 골목', 'Alley of Hidden Knives', 'nightblade crossbowman deserter', '33p 53p', 'bonds:6 time:340', 'night'],
    ['처형대', 'The Scaffold', 'penitent zealot nightblade', '43l 41f', 'wall:50 lv3:3'],
    ['성가대의 합창', 'The Choir Sings', 'hpriest zealot shieldwall', '13w 73w 42f', 'works:6 legend:1'],
    ['근위대의 마지막 명령', "The Guard's Last Order", 'kingsguard hpriest', '32b 52b 43p', 'nofire great:2', 'march'],
    ['왕궁의 앞뜰', 'The Palace Court', 'kingsguard ram nightblade bannerman', '21o 61o 43p', 'drafts:66 wall:60', 'hunted'],
    ['미친 왕의 알현', 'Audience with the Mad King', 'kingsguard hpriest penitent zealot', '43p 32f 52f', 'wall:50 legend:2'],
  ],
  [
    ['문턱', 'The Threshold', 'burnt hollow', '43p', 'wall:60 star:7'],
    ['굶주린 개들의 문', 'Gate of Starving Hounds', 'voidhound burnt', '33w 53w', 'bonds:6 calls:5', 'frenzied'],
    ['눈의 들판', 'Field of Eyes', 'eye voidhound', '42b 21o 61o', 'great:2 time:340'],
    ['보는 자의 앞', 'Before the Beholder', 'eye burnt voidhound', '32b 52b 43f', 'wall:50 lv3:3'],
    ['공허의 거머리 떼', 'Leeches of the Void', 'leech burnt hollow', '41p 43l', 'legend:1 works:6'],
    ['피로 빚은 군대', 'An Army Made of Blood', 'bloodgolem burnt ghoul', '13p 73p 42w', 'nofire drafts:66', 'titans'],
    ['마지막 불빛', 'The Last Light', 'bloodgolem leech eye necromancer', '31f 51f 43p', 'great:3 wall:60', 'night'],
    ['심연', 'The Abyss', 'bloodgolem voidhound eye burnt leech', '43p 32b 52b 41f', 'wall:50 star:7'],
  ],
];
const seen = new Set<string>();
export const STAGES: StageDef[] = ROWS.flatMap((rows, region) => rows.map((x, index): StageDef => {
  const pool = x[2].split(' '), intro = pool.find((p) => !seen.has(p)); pool.forEach((p) => seen.add(p)); const id = `${region + 1}-${index + 1}`;
  return { id, region, index, name: [x[0], x[1]], pool, tiles: T(x[3]), goals: G(x[4]), intro, rules: x[5] ? [x[5]] : [], boss: index === 3 ? BOSSES[region * 2].id : index === 7 ? BOSSES[region * 2 + 1].id : null, hp: TUNED[id] ?? 1, waves: region === 0 && index === 0 ? 6 : region === 0 && index < 3 ? 8 : index === 7 ? 12 : 10 };
}));
export const STAGE: Record<string, StageDef> = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export interface Group { type: string; n: number; gap: number; at: number; elite?: Affix[]; /** 0 왼쪽, 1 가운데, 2 오른쪽, 3 전체 */ gate: number }
export type WaveTag = 'normal' | 'rush' | 'swarm' | 'elite' | 'mid' | 'siege' | 'boss';
export interface WaveDef { groups: Group[]; tag: WaveTag; boss?: string }
const FODDER = ['raider', 'zombie', 'frosthound', 'hound', 'hollow', 'spiderling', 'raider', 'hollow'];
const AFFS: Affix[] = ['iron', 'swift', 'regen', 'ward', 'horde', 'venge', 'anchor', 'frost', 'blood', 'void'];
export interface WaveSrc { id: string; pool: string[]; region: number; waves: number; boss: string | null; /** 원정처럼 중간부터 이어지는 싸움에서 더해지는 웨이브 수 */ from?: number }
/** 같은 전장은 언제나 같은 웨이브가 나온다. 배워서 대비할 수 있게 하기 위해서다. */
export function buildWave(st: WaveSrc, w: number, foe: Foe = baseFoe(), flags: Flag[] = []): WaveDef {
  const r = sub(w + 1, `wave:${st.id}`), pool = st.pool, last = w === st.waves - 1, W = w + (st.from ?? 0), k = w % 10, narrow = flags.includes('narrow');
  const mid = !last && st.waves > 6 && w === Math.floor(st.waves / 2) - 1, siege = !mid && !last && k === 8 && pool.includes('ram');
  const tag: WaveTag = last && st.boss ? 'boss' : mid ? 'mid' : siege ? 'siege' : k === 2 ? 'rush' : k === 6 ? 'swarm' : k === 7 ? 'elite' : 'normal';
  const B = (13 + Math.min(W, 14) * 4.4) * (tag === 'boss' ? 0.55 : tag === 'mid' ? 0.6 : tag === 'swarm' ? 1.2 : 1) * foe.n * (1 + st.region * 0.05);
  const count = (type: string, share: number): number => Math.max(1, Math.min(60, Math.round((B * share * 30) / Math.pow(ENEMY[type].hp, 0.92) / 1.31)));
  const g: Group[] = [], open = pool.slice(0, Math.max(1, Math.min(pool.length, 1 + Math.floor((W + 1) / 1.6)))).filter((t) => t !== 'ram' || siege || pool.length < 3), src = open.length ? open : [pool.find((t) => t !== 'ram') ?? pool[0]];
  // 첫 두 웨이브는 가운데로만 온다. 그 뒤로는 문을 바꿔 가며 온다.
  const early = st.region === 0 && !st.from ? 2 : 1, base = narrow || w < early ? 1 : r.int(3), other = narrow || w < early ? 1 : r.pick([0, 1, 2].filter((x) => x !== base)), third = narrow || w < early ? 1 : 3 - base - other;
  const least = (f: (t: string) => number): string => src.reduce((a, b) => (f(b) < f(a) ? b : a), src[0]);
  if (tag === 'swarm') { const t = least((x) => ENEMY[x].hp), n = count(t, 1); g.push({ type: t, n, gap: Math.min(0.3, 9 / n), at: 0, gate: narrow ? 1 : 3 }); }
  else if (tag === 'rush') { const t = least((x) => -ENEMY[x].speed), n = count(t, 0.9); g.push({ type: t, n: Math.ceil(n * 0.6), gap: 0.4, at: 0, gate: base }, { type: t, n: Math.max(1, Math.floor(n * 0.4)), gap: 0.4, at: 3.5, gate: other }); }
  else if (tag === 'siege') { g.push({ type: 'ram', n: foe.n > 1.3 ? 2 : 1, gap: 6, at: 0, gate: base }); const t = src.find((x) => x !== 'ram') ?? src[0]; g.push({ type: t, n: count(t, 0.6), gap: 0.7, at: 1, gate: base }, { type: t, n: count(t, 0.25), gap: 0.7, at: 6, gate: other }); }
  else { const a = src[w % src.length], b = r.pick(src), c = r.pick(src); g.push({ type: a, n: count(a, 0.5), gap: 0.85, at: 0, gate: base }, { type: b, n: count(b, 0.3), gap: 0.8, at: 3.5, gate: other }); if (W > 1) g.push({ type: c, n: count(c, 0.22), gap: 0.65, at: 8, gate: third }); }
  // 덩치 큰 적만 오는 웨이브에는 그 지역의 잡병을 섞는다. 넓은 전장이 비어 보이지 않게 한다.
  if (tag !== 'swarm' && g.reduce((n, x) => n + x.n, 0) < 14 + W * 1.2 && foe.n > 0.7) { const t = FODDER[st.region], n = count(t, 0.38); g.push({ type: t, n: Math.min(n, 26), gap: 0.4, at: 2, gate: third }); }
  const allowed = AFFS.slice(0, st.region === 0 ? 4 : st.region < 3 ? 7 : 10), aff = (n: number): Affix[] => r.shuffle([...allowed]).slice(0, Math.min(4, n + foe.affix)), noRam = (rr: Rng): string => rr.pick(src.filter((x) => x !== 'ram').concat(src.every((x) => x === 'ram') ? src : []));
  if (tag === 'mid') g.push({ type: noRam(r), n: 1, gap: 0, at: 3, elite: aff(1), gate: other });
  if (tag === 'elite') for (let i = 0; i < (st.region > 1 ? 2 : 1); i++) g.push({ type: noRam(r), n: 1, gap: 0, at: 4 + i * 6, elite: aff(1), gate: i ? third : base });
  if (flags.includes('elites') && tag !== 'elite' && w > 0) g.push({ type: noRam(r), n: 1, gap: 0, at: 5, elite: aff(1), gate: other });
  if (flags.includes('ambush') && w > 1 && tag !== 'boss') { const t = least((x) => -ENEMY[x].speed); g.push({ type: t, n: Math.max(2, count(t, 0.2)), gap: 0.3, at: 11, gate: third }); }
  return { groups: g, tag, boss: tag === 'boss' ? st.boss! : undefined };
}
export const ALL_TYPES = ENEMIES.filter((e) => e.id !== 'ram').map((e) => e.id);
