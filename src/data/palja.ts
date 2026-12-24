import type { L } from '../core/i18n';

/** 용병 한 명의 최종 능력치를 만들 때 쌓는 값들. atk와 spd는 합연산, mul은 곱연산이다. */
export interface Stats {
  atk: number; mul: number; spd: number; range: number; crit: number; critDmg: number; skill: number; cdr: number;
  twin: number; area: number; extra: number; wide: number; burn: number; chill: number; shock: number; poison: number; stun: number;
  boss: number; low: number; full: number; focus: number; steal: number; income: number; exec: number; blast: number; heal: number;
}
export const zero = (): Stats => ({ atk: 0, mul: 1, spd: 0, range: 0, crit: 0.05, critDmg: 0.8, skill: 0, cdr: 0, twin: 0, area: 0, extra: 0, wide: 0, burn: 0, chill: 0, shock: 0, poison: 0, stun: 0, boss: 0, low: 0, full: 0, focus: 0, steal: 0, income: 0, exec: 0, blast: 0, heal: 0 });
export interface PaljaCtx { row: number; neighbours: number; bestNeighbourAtk: number; ownAtk: number; waveTime: number; grow: number; grudge: number; gold: number; wall: number }
export interface PaljaDef {
  id: string; name: L; icon: string; desc: L; v: [number, number, number][]; tone: 'fire' | 'ice' | 'volt' | 'poison' | 'red' | 'gold' | 'blue' | 'green';
  fused?: boolean; apply: (s: Stats, v: number[], c: PaljaCtx, lv: number) => void;
}
const p = (id: string, name: L, icon: string, tone: PaljaDef['tone'], desc: L, v: number[][], apply: PaljaDef['apply']): PaljaDef => ({ id, name, icon, tone, desc, v: v as [number, number, number][], apply });
/** desc의 {0} {1}은 단계별 값으로 바뀐다. */
export const PALJAS: PaljaDef[] = [
  p('ember', ['불같은 성격', 'Hot Temper'], 'flame', 'fire', ['공격이 3초 동안 불태운다. 피해의 {0}%', 'Attacks burn for {0}% of the hit over 3s'], [[35, 56, 88]], (s, v) => { s.burn += v[0] / 100; }),
  p('cold', ['냉정한 사람', 'Cold Shoulder'], 'snowflake-1', 'ice', ['공격이 괴물을 {0}% 느리게 한다', 'Attacks slow by {0}%'], [[16, 25, 36]], (s, v) => { s.chill = Math.max(s.chill, v[0] / 100); }),
  p('static', ['찌릿한 인상', 'Bad Vibes'], 'lightning-arc', 'volt', ['{0}% 확률로 번개가 옆 괴물 2마리에게 튄다', '{0}% chance to arc to 2 more monsters'], [[25, 38, 55]], (s, v) => { s.shock += v[0] / 100; }),
  p('toxic', ['독한 인간', 'Toxic Person'], 'poison-bottle', 'poison', ['공격마다 독이 쌓인다. 한 겹에 초당 피해의 {0}%', 'Each hit stacks poison: {0}% of the hit per second'], [[4, 6.5, 10]], (s, v) => { s.poison += v[0] / 100; }),
  p('early', ['아침형 인간', 'Early Bird'], 'sunrise', 'gold', ['웨이브 시작 12초 동안 공격 속도 +{0}%', 'Attack speed +{0}% for the first 12s of a wave'], [[32, 52, 85]], (s, v, c) => { if (c.waveTime < 12) s.spd += v[0] / 100; }),
  p('late', ['대기만성', 'Late Bloomer'], 'sprout', 'green', ['웨이브를 넘길 때마다 공격력 +{0}%씩 계속 쌓인다', 'Gains +{0}% attack every wave, forever'], [[6, 9, 14]], (s, v, c) => { s.atk += (v[0] / 100) * c.grow; }),
  p('loner', ['외톨이', 'Loner'], 'person', 'blue', ['맞닿은 네 칸이 비어 있으면 공격력 +{0}%', '+{0}% attack if all four adjacent tiles are empty'], [[45, 75, 120]], (s, v, c) => { if (!c.neighbours) s.atk += v[0] / 100; }),
  p('loyal', ['의리파', 'Ride or Die'], 'shaking-hands', 'red', ['맞닿은 동료 한 명마다 공격력 +{0}%', '+{0}% attack per adjacent ally'], [[12, 19, 29]], (s, v, c) => { s.atk += (v[0] / 100) * c.neighbours; }),
  p('sniper', ['눈이 좋다', '20/20 Vision'], 'spyglass', 'green', ['사거리 +{0}, 공격력 +{1}%', 'Range +{0}, attack +{1}%'], [[1, 1.6, 2.5], [10, 16, 25]], (s, v) => { s.range += v[0]; s.atk += v[1] / 100; }),
  p('hasty', ['성질 급함', 'Impatient'], 'run', 'gold', ['공격 속도 +{0}%', 'Attack speed +{0}%'], [[20, 32, 50]], (s, v) => { s.spd += v[0] / 100; }),
  p('strong', ['통뼈', 'Big Boned'], 'biceps', 'red', ['공격력 +{0}%', 'Attack +{0}%'], [[28, 45, 72]], (s, v) => { s.atk += v[0] / 100; }),
  p('lucky', ['운수 대통', 'Born Lucky'], 'clover', 'green', ['치명타 확률 +{0}%', 'Crit chance +{0}%'], [[16, 25, 38]], (s, v) => { s.crit += v[0] / 100; }),
  p('spite', ['뒤끝 작렬', 'Holds a Grudge'], 'backstab', 'red', ['치명타 피해 +{0}%', 'Crit damage +{0}%'], [[75, 120, 200]], (s, v) => { s.critDmg += v[0] / 100; }),
  p('twin', ['쌍둥이 팔자', 'Twin Fate'], 'two-shadows', 'blue', ['{0}% 확률로 한 번 더 공격', '{0}% chance to attack twice'], [[20, 32, 50]], (s, v) => { s.twin += v[0] / 100; }),
  p('focus', ['한 놈만 팬다', 'One Track Mind'], 'bullseye', 'red', ['같은 괴물을 때릴 때마다 피해 +{0}% (최대 10번)', '+{0}% damage per consecutive hit on one target (max 10)'], [[9, 14, 22]], (s, v) => { s.focus += v[0] / 100; }),
  p('nosy', ['오지랖', 'Busybody'], 'split-arrows', 'gold', ['다른 괴물 {0}마리도 함께 때린다 (피해 40%)', 'Also hits {0} more monsters for 40% damage'], [[1, 2, 3]], (s, v) => { s.extra += v[0]; }),
  p('giant', ['거인 사냥꾼', 'Giant Slayer'], 'giant', 'red', ['정예와 보스에게 피해 +{0}%', '+{0}% damage to elites and bosses'], [[50, 80, 130]], (s, v) => { s.boss += v[0] / 100; }),
  p('sweeper', ['뒷정리 담당', 'Cleanup Crew'], 'broom', 'green', ['체력 40% 아래 괴물에게 피해 +{0}%', '+{0}% damage below 40% HP'], [[50, 82, 130]], (s, v) => { s.low += v[0] / 100; }),
  p('first', ['기선 제압', 'First Impression'], 'punch', 'red', ['체력이 가득 찬 괴물에게 피해 +{0}%', '+{0}% damage to full-HP monsters'], [[70, 115, 190]], (s, v) => { s.full += v[0] / 100; }),
  p('thrift', ['짠돌이', 'Penny Pincher'], 'two-coins', 'gold', ['잡을 때 {0}% 확률로 금화 +1', '{0}% chance for +1 gold on a kill'], [[40, 65, 100]], (s, v) => { s.steal += v[0] / 100; }),
  p('debtor', ['빚내서 산다', 'On Credit'], 'pay-money', 'gold', ['공격력 +{0}%, 대신 웨이브마다 금화 -{1}', '+{0}% attack, but -{1} gold per wave'], [[70, 110, 170], [3, 4, 5]], (s, v) => { s.atk += v[0] / 100; s.income -= v[1]; }),
  p('lazy', ['게으른 천재', 'Lazy Genius'], 'night-sleep', 'blue', ['공격 속도 -20%, 공격력 +{0}%', 'Attack speed -20%, attack +{0}%'], [[60, 95, 150]], (s, v) => { s.spd -= 0.2; s.atk += v[0] / 100; }),
  p('talker', ['말이 많다', 'Chatterbox'], 'talk', 'blue', ['스킬 대기 시간 -{0}%', 'Skill cooldown -{0}%'], [[16, 26, 38]], (s, v) => { s.cdr += v[0] / 100; }),
  p('drama', ['호들갑', 'Drama Queen'], 'drama-masks', 'fire', ['스킬 위력 +{0}%', 'Skill power +{0}%'], [[32, 54, 88]], (s, v) => { s.skill += v[0] / 100; }),
  p('front', ['앞줄 체질', 'Front Row Kid'], 'shield-reflect', 'red', ['앞줄에 있으면 공격력 +{0}%', '+{0}% attack in the front row'], [[42, 68, 108]], (s, v, c) => { if (c.row === 2) s.atk += v[0] / 100; }),
  p('back', ['뒷줄 체질', 'Back Row Kid'], 'armchair', 'blue', ['뒷줄에 있으면 공격력 +{0}%, 사거리 +0.8', '+{0}% attack and +0.8 range in the back row'], [[38, 60, 95]], (s, v, c) => { if (c.row === 0) { s.atk += v[0] / 100; s.range += 0.8; } }),
  p('kind', ['정이 많다', 'Soft Heart'], 'heart-plus', 'green', ['20번 공격할 때마다 성벽 체력 {0} 회복', 'Repairs {0} wall HP every 20 attacks'], [[1.2, 2, 3.4]], (s, v) => { s.heal += v[0]; }),
  p('wronged', ['억울한 사람', 'Wronged One'], 'despair', 'fire', ['억울함 10마다 공격력 +{0}%', '+{0}% attack per 10 Unfairness'], [[4, 6.5, 10]], (s, v, c) => { s.atk += (v[0] / 1000) * c.grudge; }),
  p('heavy', ['묵직한 손', 'Heavy Hand'], 'hammer-drop', 'gold', ['{0}% 확률로 0.6초 기절', '{0}% chance to stun for 0.6s'], [[7, 11, 17]], (s, v) => { s.stun += v[0] / 100; }),
  p('copycat', ['눈치 백단', 'Quick Study'], 'mirror-mirror', 'blue', ['맞닿은 동료 중 가장 센 공격력의 {0}%를 더한다', 'Adds {0}% of the strongest adjacent attack'], [[14, 22, 34]], (s, v, c) => { if (c.ownAtk > 0) s.mul *= 1 + Math.min(3, ((v[0] / 100) * c.bestNeighbourAtk) / c.ownAtk); }),
];
export const FUSED: (PaljaDef & { a: string; b: string })[] = ([
  [p('f_rage', ['화병', 'Boiling Over'], 'burning-embers', 'fire', ['불타는 괴물이 쓰러지면 폭발해 이 용병 공격력의 {0}배 피해', 'Burning monsters explode on death for {0}x attack'], [[4, 6, 8]], (s, v) => { s.burn += 1; s.poison += 0.1; s.blast += v[0]; }), 'ember', 'toxic'],
  [p('f_coldwar', ['냉전 상태', 'Cold War'], 'frozen-orb', 'ice', ['둔화 45%, 번개 확률 60%, 느려진 괴물에게 피해 +{0}%', '45% slow, 60% arc, +{0}% damage to slowed'], [[30, 45, 60]], (s, v) => { s.chill = Math.max(s.chill, 0.45); s.shock += 0.6; s.mul *= 1 + v[0] / 200; }), 'cold', 'static'],
  [p('f_ten', ['몸이 열 개', 'Ten Places at Once'], 'three-friends', 'blue', ['항상 두 번 공격하고 공격 속도 +{0}%', 'Always attacks twice, speed +{0}%'], [[40, 55, 75]], (s, v) => { s.twin += 1; s.spd += v[0] / 100; }), 'twin', 'hasty'],
  [p('f_lotto', ['로또 1등', 'Jackpot Winner'], 'rolling-dices', 'gold', ['치명타 확률 +30%, 치명타 피해 +{0}%', 'Crit chance +30%, crit damage +{0}%'], [[180, 240, 320]], (s, v) => { s.crit += 0.3; s.critDmg += v[0] / 100; }), 'lucky', 'spite'],
  [p('f_hermit', ['산꼭대기 도사', 'Mountain Hermit'], 'mountain-climbing', 'green', ['어디든 닿는 사거리, 공격력 +{0}%. 이웃이 있어도 괜찮다', 'Reaches anywhere, +{0}% attack, neighbours allowed'], [[130, 175, 230]], (s, v) => { s.range += 12; s.atk += v[0] / 100; }), 'loner', 'sniper'],
  [p('f_brother', ['우리 형님', 'Big Brother'], 'crown', 'red', ['맞닿은 동료마다 공격력 +{0}%', '+{0}% attack per adjacent ally'], [[40, 52, 68]], (s, v, c) => { s.atk += (v[0] / 100) * Math.max(1, c.neighbours); }), 'loyal', 'front'],
  [p('f_legend', ['전설의 시작', 'Legend Begins'], 'laurel-crown', 'gold', ['웨이브마다 공격력 +{0}%, 게으름은 사라진다', '+{0}% attack per wave, no more laziness'], [[24, 32, 42]], (s, v, c) => { s.atk += 0.6 + (v[0] / 100) * c.grow; }), 'late', 'lazy'],
  [p('f_landlord', ['건물주', 'Property Owner'], 'house-keys', 'gold', ['웨이브마다 금화 +12, 가진 금화 10마다 공격력 +{0}% (최대 200%)', '+12 gold per wave, +{0}% attack per 10 gold held (max 200%)'], [[6, 8, 10]], (s, v, c) => { s.income += 12; s.steal += 0.4; s.atk += Math.min(2, (c.gold / 10) * (v[0] / 100)); }), 'thrift', 'debtor'],
  [p('f_nemesis', ['원수는 외나무다리', 'Nemesis'], 'crossed-sabres', 'red', ['정예와 보스에게 피해 +{0}%, 연속 타격 +16%씩', '+{0}% to elites and bosses, +16% per consecutive hit'], [[130, 175, 230]], (s, v) => { s.boss += v[0] / 100; s.focus += 0.16; }), 'focus', 'giant'],
  [p('f_rumor', ['동네방네', 'Talk of the Town'], 'megaphone', 'gold', ['모든 공격이 넓게 터지고 스킬 위력 +{0}%', 'Every attack splashes, skill power +{0}%'], [[60, 85, 115]], (s, v) => { s.wide = Math.max(s.wide, 1.15); s.extra += 1; s.skill += v[0] / 100; }), 'nosy', 'drama'],
  [p('f_finish', ['시작이 반', 'Well Begun'], 'finish-line', 'green', ['체력 {0}% 아래 일반 괴물을 즉시 쓰러뜨린다. 가득 찬 체력에 +150%', 'Instantly defeats normal monsters below {0}% HP; +150% to full HP'], [[16, 21, 28]], (s, v) => { s.exec = Math.max(s.exec, v[0] / 100); s.full += 1.5; s.low += 0.6; }), 'sweeper', 'first'],
  [p('f_monday', ['월요일의 남자', 'Monday Person'], 'alarm-clock', 'blue', ['스킬 대기 시간 -45%, 웨이브 시작 때 공격 속도 +{0}%', 'Skill cooldown -45%, speed +{0}% at wave start'], [[80, 105, 140]], (s, v, c) => { s.cdr += 0.45; if (c.waveTime < 12) s.spd += v[0] / 100; }), 'talker', 'early'],
  [p('f_injustice', ['억울해서 못 살아', 'Cannot Stand It'], 'volcano', 'fire', ['공격력이 억울함 1마다 +{0}% 오른다', '+{0}% attack per point of Unfairness'], [[1.6, 2.1, 2.7]], (s, v, c) => { s.atk += 0.5 + (v[0] / 100) * c.grudge; }), 'wronged', 'strong'],
] as [PaljaDef, string, string][]).map(([d, a, b]) => ({ ...d, fused: true, a, b }));
export const PALJA: Record<string, PaljaDef> = Object.fromEntries([...PALJAS, ...FUSED].map((x) => [x.id, x]));
export function fusionOf(a: string, b: string): string | null { const f = FUSED.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return f ? f.id : null; }
export const paljaVals = (d: PaljaDef, lv: number): number[] => d.v.map((r) => r[Math.min(2, lv - 1)]);
