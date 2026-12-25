import type { L } from '../core/i18n';
import { ENEMIES } from './enemies';
import { REGIONS } from './stages';
/** 업적. stat은 누적 기록의 이름이고 값이 n 이상이면 달성이다. Steam 업적 이름으로도 그대로 쓴다. */
export interface Ach { id: string; name: L; desc: L; stat: string; n: number; silver: number; seal: number; icon: string }
const a = (id: string, name: L, desc: L, stat: string, n: number, silver: number, icon: string, seal = 0): Ach => ({ id, name, desc, stat, n, silver, icon, seal });
/** 같은 기록을 단계로 나눈 업적 */
const steps = (id: string, stat: string, icon: string, desc: [string, string], ...l: [string, string, number, number, number?][]): Ach[] => l.map(([ko, en, n, silver, seal]) => a(`${id}_${n}`, [ko, en], [desc[0].replace('{0}', n.toLocaleString('en')), desc[1].replace('{0}', n.toLocaleString('en'))], stat, n, silver, icon, seal ?? 0));
const LORD: [string, string][] = [['고개를 넘어', 'Over the Pass'], ['종이 멎다', 'The Bell Falls Silent'], ['해빙', 'The Thaw'], ['마른 땅', 'Dry Ground'], ['다시 닫힌 무덤', 'Graves Closed Again'], ['잊는 숲', 'A Forest That Forgets'], ['꺼진 불', 'The Fire Goes Out'], ['닫힌 문', 'The Closed Gate']];
export const ACHS: Ach[] = [
  ...steps('wins', 'wins', 'stone-wall', ['{0}번 이긴다', 'Win {0} battles'], ['첫 밤', 'The First Night', 1, 60], ['스물다섯 밤', 'Twenty-Five Nights', 25, 260], ['백 밤', 'A Hundred Nights', 100, 900, 2], ['삼백 밤', 'Three Hundred Nights', 300, 2400, 4]),
  ...steps('drafts', 'drafts', 'files', ['용병을 {0}번 징집한다', 'Draft {0} times'], ['이름을 적다', 'Names on a List', 100, 90], ['긴 명부', 'The Long Roll', 1000, 460, 1], ['끝나지 않는 명부', 'The Endless Roll', 6000, 1800, 3]),
  ...steps('merges', 'merges', 'two-shadows', ['{0}번 계승시킨다', 'Merge {0} times'], ['물려받은 것', 'What Was Left', 100, 90], ['쓰러진 자의 몫', "The Fallen's Share", 1000, 460, 1], ['모두의 무게', 'The Weight of All', 6000, 1800, 3]),
  ...steps('ascends', 'ascends', 'falling-star', ['격상을 {0}번 이룬다', 'Ascend {0} times'], ['뜻밖의 힘', 'Unlooked-For', 1, 60], ['선택받은 자들', 'The Chosen', 100, 400, 1]),
  ...steps('great', 'great', 'branding-iron', ['대낙인을 {0}번 새긴다', 'Forge {0} Great Brands'], ['두 줄기가 하나로', 'Two Lines, One Mark', 1, 100], ['깊은 상처', 'Deep Scars', 50, 480, 1], ['살아 있는 문장', 'Living Heraldry', 300, 1600, 3]),
  a('great_all', ['열여섯 가지 고통', 'Sixteen Pains'], ['대낙인 16종을 모두 새긴다', 'Forge all 16 Great Brands'], 'greatKinds', 16, 1500, 'laurel-crown', 4),
  ...steps('star', 'topStar', 'falling-star', ['별 {0} 용병을 만든다', 'Raise a {0}-star mercenary'], ['이름이 알려지다', 'A Name Worth Knowing', 5, 90], ['노래로 남을 자', 'One for the Songs', 6, 200], ['별을 삼킨 자', 'Star-Eater', 7, 600, 2]),
  a('legend_1', ['전설이 걸어 들어오다', 'A Legend Walks In'], ['전설 용병을 만든다', 'Raise a legendary mercenary'], 'legends', 1, 180, 'crown'),
  a('legend_all', ['열두 개의 의자', 'Twelve Chairs'], ['전설 용병 12종을 모두 만난다', 'Meet all twelve legends'], 'legendKinds', 12, 2000, 'crown', 5),
  ...steps('grudge', 'picks', 'despair', ['원한으로 후계자를 {0}번 직접 고른다', 'Use Grudge to choose an heir {0} times'], ['잊지 않는다', 'Not Forgotten', 10, 140], ['빚은 갚는다', 'Debts Are Paid', 100, 600, 1]),
  ...steps('react', 'reactions', 'bubbling-flask', ['속성 반응을 {0}번 일으킨다', 'Trigger {0} reactions'], ['증기와 천둥', 'Steam and Thunder', 200, 160], ['연금술의 결과', 'The Result of Alchemy', 5000, 800, 1]),
  ...steps('kills', 'kills', 'crossed-sabres', ['적 {0}명을 쓰러뜨린다', 'Defeat {0} foes'], ['문 앞의 시체', 'Bodies at the Gate', 1000, 120], ['시체로 쌓은 벽', 'A Wall of the Dead', 20000, 800, 2], ['까마귀의 연회', "The Crows' Feast", 100000, 3000, 4]),
  ...steps('elites', 'elites', 'skull-mask', ['정예 {0}명을 처치한다', 'Slay {0} elites'], ['이름 있는 적', 'Foes with Names', 25, 200], ['사냥꾼의 벽', "The Hunter's Wall", 250, 900, 2]),
  ...steps('bosses', 'bossKills', 'crowned-skull', ['부관이나 군주를 {0}번 쓰러뜨린다', 'Bring down {0} captains or lords'], ['왕관을 벗기다', 'Uncrowned', 10, 240], ['왕관이 쌓인 방', 'A Room Full of Crowns', 100, 1400, 3]),
  ...steps('built', 'built', 'war-pick', ['시설을 {0}번 짓는다', 'Build {0} works'], ['망치 소리', 'The Sound of Hammers', 25, 150], ['길을 바꾼 자들', 'They Changed the Road', 300, 800, 1]),
  a('raised_200', ['함께 싸우는 망자', 'The Dead Stand With Us'], ['망자 병사를 200번 일으킨다', 'Raise 200 dead soldiers'], 'raised', 200, 400, 'raise-zombie', 1),
  a('calls_100', ['기다리지 않는다', 'We Do Not Wait'], ['웨이브를 100번 일찍 부른다', 'Call 100 waves early'], 'calls', 100, 300, 'horn-call'),
  a('bonds_6', ['같은 불가에 앉아', 'Around the Same Fire'], ['인연 6개를 동시에 켠다', 'Have 6 bonds active at once'], 'maxBonds', 6, 400, 'three-friends', 1),
  a('hit_1e6', ['성문이 흔들리다', 'The Gate Shook'], ['한 방에 피해 100만을 준다', 'Deal 1,000,000 in one hit'], 'maxHit', 1e6, 400, 'punch', 1),
  a('hit_1e9', ['산이 무너지다', 'The Mountain Fell'], ['한 방에 피해 10억을 준다', 'Deal 1,000,000,000 in one hit'], 'maxHit', 1e9, 1500, 'punch', 3),
  ...REGIONS.map((r, i) => a(`lord_${i + 1}`, LORD[i], [`${r.name[0]}의 군주를 쓰러뜨린다`, `Defeat the lord of the ${r.name[1]}`], `lord0_${i + 1}`, 1, 160 + i * 60, ['mountain-climbing', 'ringing-bell', 'snowflake-1', 'sun', 'tombstone', 'pine-tree', 'burning-embers', 'evil-moon'][i], i === 7 ? 5 : 1)),
  a('night_1', ['같은 길, 다른 어둠', 'Same Road, Darker'], ['악몽 난도의 군주를 쓰러뜨린다', 'Defeat a lord on Nightmare'], 'lords1', 1, 500, 'evil-moon', 2), a('night_8', ['꿈에서 깨다', 'Awake'], ['악몽 난도의 군주 여덟을 모두 쓰러뜨린다', 'Defeat all eight lords on Nightmare'], 'lords1', 8, 3000, 'evil-moon', 6),
  a('hell_1', ['불 속으로', 'Into the Fire'], ['지옥 난도의 군주를 쓰러뜨린다', 'Defeat a lord on Hell'], 'lords2', 1, 1200, 'burning-embers', 3), a('hell_8', ['지옥의 주인', 'Masters of Hell'], ['지옥 난도의 군주 여덟을 모두 쓰러뜨린다', 'Defeat all eight lords on Hell'], 'lords2', 8, 8000, 'burning-embers', 12),
  ...steps('goals', 'goals', 'bullseye', ['전장 목표 {0}개를 이룬다', 'Complete {0} battlefield goals'], ['꼼꼼한 기록', 'Careful Records', 40, 300, 1], ['빈틈없는 기록', 'Flawless Records', 192, 1800, 4], ['완전한 기록', 'The Complete Record', 576, 9000, 12]),
  a('roster', ['빈자리 없음', 'No Empty Bunks'], ['용병 36명을 모두 받아들인다', 'Take in all 36 mercenaries'], 'mercs', 36, 900, 'three-friends', 3),
  ...steps('lv', 'maxLv', 'sunrise', ['용병 한 명을 {0}레벨로 키운다', 'Train a mercenary to level {0}'], ['각성', 'Awakening', 10, 300, 1], ['숙련', 'Mastery', 20, 1500, 3]),
  ...steps('town', 'town', 'castle', ['요새 건물 단계의 합을 {0}까지 올린다', 'Raise the fortress to {0} total levels'], ['살 만한 폐허', 'A Livable Ruin', 15, 300, 1], ['다시 선 성', 'The Keep Stands Again', 60, 2400, 4]),
  a('unique_1', ['이름이 붙은 물건', 'A Thing with a Name'], ['전설 장비를 얻는다', 'Find a legendary item'], 'uniques', 1, 300, 'relic-blade', 1), a('up_10', ['눈먼 대장장이의 걸작', "The Blind Smith's Masterpiece"], ['장비를 +10까지 강화한다', 'Enhance an item to +10'], 'upMax', 10, 1200, 'anvil', 2),
  a('contracts_30', ['믿을 만한 자들', 'Reliable People'], ['의뢰를 30번 끝낸다', 'Complete 30 contracts'], 'contracts', 30, 800, 'wax-seal', 3),
  a('exp_1', ['돌아온 원정대', 'They Came Back'], ['원정을 끝까지 마친다', 'Complete an expedition'], 'expWins', 1, 700, 'treasure-map', 3), a('exp_10', ['길을 아는 자', 'Those Who Know the Road'], ['원정을 10번 마친다', 'Complete 10 expeditions'], 'expWins', 10, 3000, 'treasure-map', 6), a('events_40', ['이상한 이야기들', 'Strange Tales'], ['원정에서 사건을 40번 겪는다', 'Live through 40 expedition events'], 'events', 40, 700, 'uncertainty', 2),
  ...steps('endless', 'endless', 'infinity', ['끝없는 밤에서 {0}웨이브를 넘긴다', 'Pass wave {0} in Endless Night'], ['아직 새벽이 아니다', 'Not Dawn Yet', 30, 500, 1], ['새벽은 오지 않는다', 'Dawn Is Not Coming', 60, 1500, 3]),
  a('gauntlet_16', ['열여섯 개의 왕관', 'Sixteen Crowns'], ['군주 사냥에서 열여섯을 모두 쓰러뜨린다', 'Fell all sixteen in the Lord Hunt'], 'gauntlet', 16, 3000, 'crowned-skull', 6),
  ...steps('abyss', 'abyss', 'evil-moon', ['심연 균열 {0}단계를 막는다', 'Hold Abyss Rift tier {0}'], ['틈새를 들여다보다', 'A Look Through the Crack', 5, 1200, 3], ['틈새도 이쪽을 본다', 'The Crack Looks Back', 12, 3500, 6], ['바닥', 'The Bottom', 20, 12000, 15]),
  a('daily_7', ['매일 밤', 'Every Night'], ['오늘의 전장을 7일 치른다', "Play Today's Field on 7 days"], 'dailies', 7, 400, 'calendar', 1),
  a('foes_all', ['적의 이름을 안다', 'We Know Their Names'], [`적 ${ENEMIES.length}종을 모두 만난다`, `Meet all ${ENEMIES.length} kinds of foe`], 'foeKinds', ENEMIES.length, 1200, 'spell-book', 3),
];
