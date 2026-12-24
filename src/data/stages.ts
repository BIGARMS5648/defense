import type { L } from '../core/i18n';
import { sub } from '../core/rng';
import { ENEMY, type Affix } from './enemies';

export type TileKind = 'power' | 'wind' | 'focus' | 'fortune' | 'lookout';
/** 특별한 칸의 값. 규칙과 설명 글이 함께 쓴다. */
export const TILE_V = { power: 0.45, wind: 0.4, focus: 0.35, fortune: 0.25, lookout: 0.2 };
const pc = (x: number): string => `${Math.round(x * 100)}%`;
export const TILES: Record<TileKind, { name: L; desc: L; icon: string; color: string }> = {
  power: { name: ['양지바른 자리', 'Sunny Spot'], desc: [`공격력 +${pc(TILE_V.power)}`, `Attack +${pc(TILE_V.power)}`], icon: 'sun', color: '#ff8b4a' },
  wind: { name: ['바람길', 'Breezeway'], desc: [`공격 속도 +${pc(TILE_V.wind)}`, `Attack speed +${pc(TILE_V.wind)}`], icon: 'wind-slap', color: '#67d3e8' },
  focus: { name: ['명당', 'Auspicious Ground'], desc: [`스킬 대기 시간 -${pc(TILE_V.focus)}`, `Skill cooldown -${pc(TILE_V.focus)}`], icon: 'meditation', color: '#b98cf0' },
  fortune: { name: ['소원 우물', 'Wishing Well'], desc: [`여기서 합치면 대박 확률 +${pc(TILE_V.fortune)}`, `Merging here: jackpot +${pc(TILE_V.fortune)}`], icon: 'well', color: '#ffd84a' },
  lookout: { name: ['망루', 'Lookout'], desc: [`사거리 +1.5, 공격력 +${pc(TILE_V.lookout)}`, `Range +1.5, attack +${pc(TILE_V.lookout)}`], icon: 'watchtower', color: '#8bd36a' },
};
export type GoalKind = 'clear' | 'wall' | 'star' | 'fusion' | 'summons' | 'time' | 'synergy' | 'level3' | 'nodismiss' | 'legend' | 'gold';
export interface Goal { kind: GoalKind; n: number }
export const GOALS: Record<GoalKind, L> = {
  clear: ['성벽을 지켜 낸다', 'Hold the wall'],
  wall: ['성벽 체력 {0}% 이상으로 끝낸다', 'Finish with {0}% wall HP or more'],
  star: ['별 {0} 용병을 만든다', 'Create a {0}-star mercenary'],
  fusion: ['기구한 팔자를 {0}번 만든다', 'Forge {0} Twisted Fate(s)'],
  summons: ['소환 {0}번 안에 끝낸다', 'Win with {0} summons or fewer'],
  time: ['{0}초 안에 끝낸다', 'Win within {0} seconds'],
  synergy: ['인연 {0}개를 동시에 켠다', 'Have {0} bonds active at once'],
  level3: ['3단계 팔자를 {0}개 만든다', 'Raise {0} Fate(s) to level III'],
  nodismiss: ['아무도 해고하지 않는다', 'Fire nobody'],
  legend: ['전설 용병을 {0}명 만든다', 'Create {0} legendary mercenary'],
  gold: ['금화 {0} 이상 남기고 끝낸다', 'Finish holding {0} gold or more'],
};
export interface Region { id: string; name: L; blurb: L; sky: [string, string]; ground: string; road: string; accent: string; boss: string }
export const REGIONS: Region[] = [
  { id: 'green', name: ['푸른 고개', 'Green Pass'], blurb: ['왕국으로 들어오는 첫 고개. 독촉장이 제일 먼저 도착하는 곳.', 'The first pass into the kingdom, and the first place the bills arrive.'], sky: ['#8fd3f0', '#d9f2dc'], ground: '#8ecb5a', road: '#d9bd85', accent: '#f2c14e', boss: 'b_slime' },
  { id: 'desert', name: ['사막 야시장', 'Desert Night Market'], blurb: ['뭐든 담보로 받아 주는 시장. 압류꾼들의 소굴이다.', 'A market that takes anything as collateral.'], sky: ['#f7b26a', '#ffe3b0'], ground: '#e8bd74', road: '#f2d79c', accent: '#e2603a', boss: 'b_crab' },
  { id: 'swamp', name: ['버섯 늪', 'Mushroom Swamp'], blurb: ['상담원 연결까지 삼백 년. 다들 기다리다 잠들었다.', 'Your call is important. Everyone fell asleep on hold.'], sky: ['#6fa79a', '#c8e0b8'], ground: '#6d9a5c', road: '#a9a070', accent: '#d77ac0', boss: 'b_mush' },
  { id: 'snow', name: ['눈보라 능선', 'Blizzard Ridge'], blurb: ['인정머리까지 얼어붙는 곳. 이자는 얼지 않는다.', 'Even mercy freezes here. Interest does not.'], sky: ['#a9c8ec', '#eef6ff'], ground: '#e6eff8', road: '#c3d3e6', accent: '#5aa7e8', boss: 'b_yeti' },
  { id: 'grave', name: ['연체자 묘지', 'Graveyard of Arrears'], blurb: ['죽어서도 갚는 사람들이 묻힌 곳.', 'Where debtors rest, still in instalments.'], sky: ['#4c4a78', '#9a86b4'], ground: '#6f7a63', road: '#8d8796', accent: '#9be0c6', boss: 'b_skull' },
  { id: 'castle', name: ['마왕 캐피탈 본사', 'Demon Capital HQ'], blurb: ['용암 위에 지은 본사. 로비가 매우 덥다.', 'Headquarters on lava. The lobby is very warm.'], sky: ['#5a2333', '#e0683c'], ground: '#6b4147', road: '#95706a', accent: '#ffb03a', boss: 'b_dragon' },
];
export interface StageDef { id: string; region: number; index: number; name: L; pool: string[]; tiles: { c: number; r: number; k: TileKind }[]; goals: Goal[]; hp: number; waves: number; intro?: string }
const T = (s: string): StageDef['tiles'] => s ? s.split(' ').map((x) => ({ c: +x[0], r: +x[1], k: ({ p: 'power', w: 'wind', f: 'focus', l: 'fortune', o: 'lookout' } as const)[x[2] as 'p'] })) : [];
const G = (s: string): Goal[] => [{ kind: 'clear', n: 1 }, ...s.split(' ').map((x) => { const [k, n] = x.split(':'); return { kind: k as GoalKind, n: +(n ?? 1) }; })];
type Row = [string, string, string, string, string, string?];
/** 이름, 영어 이름, 나오는 괴물(앞쪽이 주력), 특별한 칸, 목표, 처음 나오는 괴물 */
const ROWS: Row[][] = [
  [
    ['고개 초입', 'Foot of the Pass', 'slime', '', 'wall:70 star:4', 'slime'],
    ['박쥐 우체국', 'Bat Post Office', 'slime bat', '32p', 'wall:60 star:5', 'bat'],
    ['가시덤불 길', 'Bramble Road', 'slime cactus bat', '22w 42w', 'wall:60 synergy:3', 'cactus'],
    ['월세 받는 날', 'Rent Day', 'greendemon slime cactus', '31f', 'gold:60 fusion:1', 'greendemon'],
    ['쌍둥이 풍차', 'Twin Windmills', 'bat slime greendemon', '12w 52w 30l', 'wall:70 level3:1'],
    ['슬라임 부장실', "Manager's Office", 'slime greendemon cactus bat', '32p 20o 40o', 'wall:50 star:6'],
  ],
  [
    ['모래 담보 창고', 'Sand Collateral', 'crab slime bat', '30p', 'wall:60 star:5', 'crab'],
    ['노려보는 골목', 'Staring Alley', 'cyclops slime cactus', '21f 41f', 'synergy:4 wall:60', 'cyclops'],
    ['선인장 폭탄 세일', 'Cactus Bomb Sale', 'boomcactus bat slime', '32o', 'wall:75 time:270', 'boomcactus'],
    ['신기루 환전소', 'Mirage Exchange', 'greendemon crab cyclops', '22l', 'gold:100 fusion:1'],
    ['낙타 없는 정류장', 'Camel-less Stop', 'crab boomcactus greendemon bat', '12p 52p', 'nodismiss summons:44'],
    ['집게 차장 압류전', "Deputy's Auction", 'crab cyclops boomcactus slime', '31f 22w 42w', 'wall:50 star:6'],
  ],
  [
    ['포자 안개', 'Spore Fog', 'mushroom slime bat', '30o 32p', 'wall:60 level3:1', 'mushroom'],
    ['고목 결재 라인', 'Stump Approval Line', 'tree slime mushroom', '22w 42w', 'fusion:1 wall:60', 'tree'],
    ['보라색 심사대', 'Purple Checkpoint', 'alien bat mushroom', '31l', 'star:6 synergy:4', 'alien'],
    ['가라앉는 다리', 'Sinking Bridge', 'greendemon alien tree', '12p 30f 52p', 'wall:70 time:280'],
    ['대기번호 9999', 'Now Serving 9999', 'mushroom slime alien boomcactus', '20o 40o', 'summons:46 fusion:2'],
    ['버섯 이사 면담', 'Meeting Director Morel', 'mushroom tree alien', '32p 31f', 'wall:50 legend:1'],
  ],
  [
    ['미끄러운 출근길', 'Icy Commute', 'yeti slime bat', '32w', 'wall:60 star:6', 'yeti'],
    ['네눈 팀장 순찰로', 'Four-Eyed Patrol', 'alien_tall slime crab', '21p 41p', 'fusion:1 synergy:4', 'alien_tall'],
    ['얼어붙은 콜센터', 'Frozen Call Center', 'cthulhu bat mushroom', '30o 32o', 'wall:70 level3:2', 'cthulhu'],
    ['눈사태 주의', 'Avalanche Warning', 'yeti crab boomcactus', '22l 42l', 'nodismiss time:280'],
    ['오로라 경매장', 'Aurora Auction', 'alien alien_tall greendemon', '31p 12w 52w', 'gold:120 star:6'],
    ['예티 상무 협상', 'Negotiating the Yeti', 'yeti alien_tall cthulhu', '32f 20p 40p', 'wall:50 fusion:2'],
  ],
  [
    ['묘지 관리비', 'Grave Maintenance Fee', 'ghost slime skull', '30f', 'wall:60 star:6', 'ghost'],
    ['영수증 무덤', 'Tomb of Receipts', 'skull bat ghost', '32p', 'synergy:5 fusion:1', 'skull'],
    ['한밤의 이월 상품', 'Midnight Carryover', 'skull mushroom greendemon', '22w 42w 30l', 'time:280 wall:70'],
    ['유령 임대 아파트', 'Haunted Rental', 'ghost cyclops tree', '21o 41o', 'legend:1 level3:2'],
    ['장부의 미로', 'Ledger Maze', 'skull alien cthulhu crab', '12f 31p 52f', 'summons:48 wall:60'],
    ['해골 감사관 감사', "Auditor's Visit", 'skull ghost alien_tall', '32p 22l 42l', 'wall:50 fusion:2'],
  ],
  [
    ['용암 로비', 'Lava Lobby', 'demon slime bat', '31w', 'wall:60 star:6', 'demon'],
    ['법무팀 상공', 'Legal Airspace', 'drake bat demon', '30o 20o 40o', 'fusion:2 wall:60', 'drake'],
    ['분노의 엘리베이터', 'Elevator of Rage', 'demon boomcactus yeti', '32p 31f', 'time:290 synergy:5'],
    ['끝없는 회의실', 'Endless Meeting Room', 'alien_tall cyclops tree demon', '12l 52l', 'legend:1 level3:3'],
    ['임원 전용 계단', 'Executive Stairs', 'drake cthulhu ghost skull', '22p 42p 30w', 'nodismiss wall:70'],
    ['회장실', "Chairman's Office", 'demon drake skull alien', '32p 21f 41f 30l', 'wall:50 star:7'],
  ],
];
export const STAGES: StageDef[] = ROWS.flatMap((rows, region) => rows.map((x, index) => ({
  id: `${region + 1}-${index + 1}`, region, index, name: [x[0], x[1]] as L, pool: x[2].split(' '), tiles: T(x[3]), goals: G(x[4]), intro: x[5],
  hp: 1, waves: region === 0 && index === 0 ? 6 : region === 0 && index < 3 ? 8 : 10,
})));
export const STAGE: Record<string, StageDef> = Object.fromEntries(STAGES.map((s) => [s.id, s]));
/** 자동 조율 도구(npm run tune)가 채우는 단계별 체력 배율 */
import { TUNED } from './tuned';
STAGES.forEach((s) => { s.hp = TUNED[s.id] ?? 1; });

export interface Group { type: string; n: number; gap: number; at: number; elite?: Affix[]; spread?: number }
export interface WaveDef { groups: Group[]; tag: 'normal' | 'rush' | 'swarm' | 'elite' | 'mid' | 'boss'; boss?: string }
const AFFS: Affix[] = ['iron', 'swift', 'regen', 'ward'];
/** 같은 단계는 언제나 같은 웨이브가 나온다. 배워서 대비할 수 있게 하기 위해서다. */
export function buildWave(st: { id: string; pool: string[]; region: number; waves: number; boss: string | null }, w: number, hard: number): WaveDef {
  const r = sub(w + 1, `wave:${st.id}`), pool = st.pool, last = w === st.waves - 1;
  const mid = !last && st.waves > 6 && w === Math.floor(st.waves / 2) - 1, k = w % 10;
  const tag: WaveDef['tag'] = last && st.boss ? 'boss' : mid ? 'mid' : k === 2 ? 'rush' : k === 6 ? 'swarm' : k === 7 ? 'elite' : 'normal';
  const B = (8 + Math.min(w, 14) * 2.7) * (tag === 'boss' ? 0.55 : tag === 'mid' ? 0.6 : tag === 'swarm' ? 1.15 : 1);
  const count = (type: string, share: number): number => Math.max(1, Math.min(34, Math.round((B * share * 30) / Math.pow(ENEMY[type].hp, 0.92) / 1.31)));
  const g: Group[] = [];
  const unlocked = pool.slice(0, Math.max(1, Math.min(pool.length, 1 + Math.floor(w / 1.5))));
  const light = pool.reduce((a, b) => (ENEMY[b].hp < ENEMY[a].hp ? b : a), pool[0]);
  if (tag === 'swarm') { g.push({ type: light, n: count(light, 1), gap: 0.32, at: 0 }); }
  else if (tag === 'rush') { const f = unlocked.reduce((a, b) => (ENEMY[b].speed > ENEMY[a].speed ? b : a), unlocked[0]); g.push({ type: f, n: count(f, 0.9), gap: 0.4, at: 0 }); }
  else {
    const a = unlocked[w % unlocked.length], b = r.pick(unlocked), c = r.pick(unlocked);
    g.push({ type: a, n: count(a, 0.5), gap: 0.95, at: 0 }); g.push({ type: b, n: count(b, 0.3), gap: 0.85, at: 4 }); if (w > 1) g.push({ type: c, n: count(c, 0.2), gap: 0.7, at: 9 });
  }
  const aff = (n: number): Affix[] => r.shuffle([...AFFS]).slice(0, n);
  if (tag === 'mid') g.push({ type: pool[0], n: 1, gap: 0, at: 3, elite: aff(hard >= 4 ? 2 : 1), spread: 0 });
  if (tag === 'elite') for (let i = 0; i < (st.region > 1 ? 2 : 1); i++) g.push({ type: r.pick(pool), n: 1, gap: 0, at: 4 + i * 6, elite: aff(hard >= 4 ? 2 : 1) });
  return { groups: g, tag, boss: tag === 'boss' ? st.boss! : undefined };
}
/** 독촉 단계: 앞 단계의 조건이 모두 쌓인다. */
export const DUNNING: L[] = [
  ['괴물 체력 +20%', 'Monster HP +20%'], ['괴물이 8% 빨라진다', 'Monsters move 8% faster'], ['소환비 +12%', 'Summon cost +12%'], ['정예 괴물의 특성이 하나 늘어난다', 'Elites gain another trait'], ['성벽 최대 체력 -20%', 'Wall max HP -20%'],
  ['괴물 체력 +30% 더', 'Another +30% monster HP'], ['보스가 기술을 더 자주 쓴다', 'Bosses act more often'], ['시작 금화 -20', 'Start with 20 less gold'], ['유물 선택지가 하나 줄어든다', 'One fewer relic option'], ['괴물 체력 +35% 더, 성벽 피해 +25%', 'Another +35% HP and +25% wall damage'],
];
