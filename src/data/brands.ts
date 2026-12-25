import type { L } from '../core/i18n';

/** 용병 한 명의 최종 능력치를 만들 때 쌓는 값들. atk와 spd는 합연산, mul은 곱연산이다. */
export interface Stats {
  atk: number; mul: number; spd: number; range: number; crit: number; critDmg: number; skill: number; cdr: number;
  twin: number; area: number; extra: number; wide: number; burn: number; chill: number; shock: number; poison: number; stun: number; pen: number;
  boss: number; low: number; full: number; focus: number; steal: number; income: number; exec: number; blast: number; heal: number;
  aura: number; auraSpd: number; lone: number; front: number; wallhp: number; pierce: number; first: number; refund: number; surge: number;
}
export const zero = (): Stats => ({ atk: 0, mul: 1, spd: 0, range: 0, crit: 0.05, critDmg: 0.8, skill: 0, cdr: 0, twin: 0, area: 0, extra: 0, wide: 0, burn: 0, chill: 0, shock: 0, poison: 0, stun: 0, pen: 0, boss: 0, low: 0, full: 0, focus: 0, steal: 0, income: 0, exec: 0, blast: 0, heal: 0, aura: 0, auraSpd: 0, lone: 0, front: 0, wallhp: 0, pierce: 0, first: 0, refund: 0, surge: 0 });
export interface BrandCtx { row: number; neighbours: number; bestNeighbourAtk: number; ownAtk: number; waveTime: number; grow: number; grudge: number; gold: number; wall: number }
export interface BrandDef {
  id: string; name: L; icon: string; desc: L; v: [number, number, number][]; tone: 'fire' | 'ice' | 'volt' | 'poison' | 'red' | 'gold' | 'blue' | 'green';
  great?: boolean; apply: (s: Stats, v: number[], c: BrandCtx, lv: number) => void;
}
const p = (id: string, name: L, icon: string, tone: BrandDef['tone'], desc: L, v: number[][], apply: BrandDef['apply']): BrandDef => ({ id, name, icon, tone, desc, v: v as [number, number, number][], apply });
/** desc의 {0} {1}은 단계별 값으로 바뀐다. */
export const BRANDS: BrandDef[] = [
  p('ember', ['불의 낙인', 'Brand of Fire'], 'flame', 'fire', ['공격이 3초 동안 태운다. 피해의 {0}%', 'Attacks burn for {0}% of the hit over 3s'], [[35, 56, 88]], (s, v) => { s.burn += v[0] / 100; }),
  p('cold', ['서리의 낙인', 'Brand of Frost'], 'snowflake-1', 'ice', ['공격이 적을 {0}% 느리게 한다', 'Attacks slow by {0}%'], [[16, 25, 36]], (s, v) => { s.chill = Math.max(s.chill, v[0] / 100); }),
  p('static', ['번개의 낙인', 'Brand of Storm'], 'lightning-arc', 'volt', ['{0}% 확률로 번개가 다른 적 둘에게 튄다', '{0}% chance to arc to 2 more foes'], [[25, 38, 55]], (s, v) => { s.shock += v[0] / 100; }),
  p('toxic', ['독의 낙인', 'Brand of Venom'], 'poison-bottle', 'poison', ['공격마다 독이 쌓인다. 한 겹에 초당 피해의 {0}%', 'Each hit stacks poison: {0}% of the hit per second'], [[4, 6.5, 10]], (s, v) => { s.poison += v[0] / 100; }),
  p('early', ['새벽 습격', 'Dawn Raid'], 'sunrise', 'gold', ['웨이브가 시작되고 12초 동안 공격 속도 +{0}%', '+{0}% attack speed for the first 12s of a wave'], [[32, 52, 85]], (s, v, c) => { if (c.waveTime < 12) s.spd += v[0] / 100; }),
  p('late', ['늙은 병사', 'Old Soldier'], 'hourglass', 'green', ['웨이브를 넘길 때마다 공격력 +{0}%씩 쌓인다', 'Gains +{0}% attack every wave survived'], [[6, 9, 14]], (s, v, c) => { s.atk += (v[0] / 100) * c.grow; }),
  p('loner', ['파문당한 자', 'Outcast'], 'hood', 'blue', ['맞닿은 네 칸이 비어 있으면 공격력 +{0}%', '+{0}% attack if all four adjacent cells are empty'], [[45, 75, 120]], (s, v, c) => { if (!c.neighbours) s.atk += v[0] / 100; }),
  p('loyal', ['형제의 피', 'Blood Brothers'], 'shaking-hands', 'red', ['맞닿은 용병 한 명마다 공격력 +{0}%', '+{0}% attack per adjacent mercenary'], [[12, 19, 29]], (s, v, c) => { s.atk += (v[0] / 100) * c.neighbours; }),
  p('sniper', ['매의 눈', 'Hawk Eye'], 'spyglass', 'green', ['사거리 +{0}, 공격력 +{1}%', 'Range +{0}, attack +{1}%'], [[1, 1.6, 2.5], [10, 16, 25]], (s, v) => { s.range += v[0]; s.atk += v[1] / 100; }),
  p('hasty', ['쫓기는 자', 'The Hunted'], 'run', 'gold', ['공격 속도 +{0}%', 'Attack speed +{0}%'], [[20, 32, 50]], (s, v) => { s.spd += v[0] / 100; }),
  p('strong', ['무쇠 뼈', 'Iron Bones'], 'biceps', 'red', ['공격력 +{0}%', 'Attack +{0}%'], [[28, 45, 72]], (s, v) => { s.atk += v[0] / 100; }),
  p('lucky', ['교수대의 운', 'Gallows Luck'], 'gallows', 'green', ['치명타 확률 +{0}%', 'Crit chance +{0}%'], [[16, 25, 38]], (s, v) => { s.crit += v[0] / 100; }),
  p('spite', ['잔혹', 'Cruelty'], 'backstab', 'red', ['치명타 피해 +{0}%', 'Crit damage +{0}%'], [[75, 120, 200]], (s, v) => { s.critDmg += v[0] / 100; }),
  p('twin', ['겹친 그림자', 'Second Shadow'], 'two-shadows', 'blue', ['{0}% 확률로 한 번 더 공격한다', '{0}% chance to attack twice'], [[20, 32, 50]], (s, v) => { s.twin += v[0] / 100; }),
  p('focus', ['집념', 'Fixation'], 'bullseye', 'red', ['같은 적을 때릴 때마다 피해 +{0}%, 최대 10번', '+{0}% damage per consecutive hit on one foe, up to 10'], [[9, 14, 22]], (s, v) => { s.focus += v[0] / 100; }),
  p('nosy', ['갈라진 칼날', 'Split Edge'], 'split-arrows', 'gold', ['다른 적 {0}명도 함께 때린다 (피해 40%)', 'Also hits {0} more foes for 40% damage'], [[1, 2, 3]], (s, v) => { s.extra += v[0]; }),
  p('giant', ['거인 사냥꾼', 'Giant Slayer'], 'giant', 'red', ['정예와 군주에게 주는 피해 +{0}%', '+{0}% damage to elites and lords'], [[50, 80, 130]], (s, v) => { s.boss += v[0] / 100; }),
  p('sweeper', ['마무리하는 자', 'Finisher'], 'scythe', 'green', ['체력 40% 아래의 적에게 피해 +{0}%', '+{0}% damage below 40% HP'], [[50, 82, 130]], (s, v) => { s.low += v[0] / 100; }),
  p('first', ['첫 피', 'First Blood'], 'punch', 'red', ['체력이 가득 찬 적에게 피해 +{0}%', '+{0}% damage to full-HP foes'], [[70, 115, 190]], (s, v) => { s.full += v[0] / 100; }),
  p('thrift', ['시체 털이', 'Corpse Robber'], 'two-coins', 'gold', ['처치할 때 {0}% 확률로 금화 +1', '{0}% chance for +1 gold on a kill'], [[40, 65, 100]], (s, v) => { s.steal += v[0] / 100; }),
  p('debtor', ['피 묻은 계약', 'Blood Contract'], 'pay-money', 'gold', ['공격력 +{0}%, 대신 웨이브마다 금화 -{1}', '+{0}% attack, but -{1} gold per wave'], [[70, 110, 170], [3, 4, 5]], (s, v) => { s.atk += v[0] / 100; s.income -= v[1]; }),
  p('lazy', ['무거운 칼', 'Heavy Blade'], 'battered-axe', 'blue', ['공격 속도 -20%, 공격력 +{0}%', 'Attack speed -20%, attack +{0}%'], [[60, 95, 150]], (s, v) => { s.spd -= 0.2; s.atk += v[0] / 100; }),
  p('talker', ['속삭임', 'Whispers'], 'talk', 'blue', ['기술 대기 시간 -{0}%', 'Skill cooldown -{0}%'], [[16, 26, 38]], (s, v) => { s.cdr += v[0] / 100; }),
  p('drama', ['광기', 'Madness'], 'skull-mask', 'fire', ['기술 위력 +{0}%', 'Skill power +{0}%'], [[32, 54, 88]], (s, v) => { s.skill += v[0] / 100; }),
  p('front', ['선봉의 맹세', 'Vanguard Oath'], 'shield-reflect', 'red', ['맨 앞줄에 서면 공격력 +{0}%', '+{0}% attack in the front row'], [[42, 68, 108]], (s, v, c) => { if (c.row === 3) s.atk += v[0] / 100; }),
  p('back', ['뒤에 선 자', 'Rearguard'], 'watchtower', 'blue', ['뒤쪽 두 줄에 서면 공격력 +{0}%, 사거리 +0.8', '+{0}% attack and +0.8 range in the two back rows'], [[38, 60, 95]], (s, v, c) => { if (c.row <= 1) { s.atk += v[0] / 100; s.range += 0.8; } }),
  p('kind', ['석공의 아들', "Mason's Son"], 'trowel', 'green', ['20번 공격할 때마다 성벽 {0}% 회복', 'Repairs {0}% of the wall every 20 attacks'], [[1.2, 2, 3.4]], (s, v) => { s.heal += v[0]; }),
  p('wronged', ['누명', 'Falsely Accused'], 'despair', 'fire', ['원한 10마다 공격력 +{0}%', '+{0}% attack per 10 Grudge'], [[4, 6.5, 10]], (s, v, c) => { s.atk += (v[0] / 1000) * c.grudge; }),
  p('heavy', ['망치 손', 'Hammer Hand'], 'hammer-drop', 'gold', ['{0}% 확률로 0.6초 기절시킨다', '{0}% chance to stun for 0.6s'], [[7, 11, 17]], (s, v) => { s.stun += v[0] / 100; }),
  p('copycat', ['거울 저주', 'Mirror Curse'], 'mirror-mirror', 'blue', ['맞닿은 용병 중 가장 센 공격력의 {0}%를 더한다', 'Adds {0}% of the strongest adjacent attack'], [[14, 22, 34]], (s, v, c) => { if (c.ownAtk > 0) s.mul *= 1 + Math.min(3, ((v[0] / 100) * c.bestNeighbourAtk) / c.ownAtk); }),
  p('pike', ['갑옷 뚫는 자', 'Armour Bane'], 'cracked-shield', 'red', ['갑옷의 {0}%를 무시하고 공격력 +{1}%', 'Ignores {0}% of armour, +{1}% attack'], [[45, 70, 100], [12, 20, 32]], (s, v) => { s.pen = Math.max(s.pen, v[0] / 100); s.atk += v[1] / 100; }),
  p('chant', ['순교자', 'Martyr'], 'candle-flame', 'gold', ['맞닿은 용병의 공격력 +{0}%, 자신은 -15%', 'Adjacent mercenaries gain +{0}% attack, self -15%'], [[14, 22, 34]], (s, v) => { s.aura += v[0] / 100; s.atk -= 0.15; }),
  p('last', ['배수진', 'Last Stand'], 'broken-wall', 'fire', ['성벽 체력이 줄어든 만큼 공격력이 최대 +{0}%', 'Up to +{0}% attack as the wall falls'], [[70, 115, 185]], (s, v, c) => { s.atk += (v[0] / 100) * (1 - c.wall); }),
  p('hunt', ['피 냄새', 'Scent of Blood'], 'wolf-head', 'red', ['처치하면 3초 동안 공격 속도 +{0}%', 'Killing a foe grants +{0}% speed for 3s'], [[40, 64, 100]], (s, v) => { s.surge += v[0] / 100; }),
];
export const GREATS: (BrandDef & { a: string; b: string })[] = ([
  [p('f_rage', ['역병의 불길', 'Plaguefire'], 'burning-embers', 'fire', ['불타는 적이 쓰러지면 폭발해 공격력의 {0}배 피해', 'Burning foes explode on death for {0}x attack'], [[4, 6, 8]], (s, v) => { s.burn += 1; s.poison += 0.1; s.blast += v[0]; }), 'ember', 'toxic'],
  [p('f_coldwar', ['폭풍설', 'Thundersnow'], 'frozen-orb', 'ice', ['둔화 45%, 번개 확률 60%, 모든 피해 +{0}%', '45% slow, 60% arc, +{0}% damage'], [[15, 25, 35]], (s, v) => { s.chill = Math.max(s.chill, 0.45); s.shock += 0.6; s.mul *= 1 + v[0] / 100; }), 'cold', 'static'],
  [p('f_ten', ['천 개의 칼', 'Thousand Blades'], 'daggers', 'blue', ['항상 두 번 공격하고 공격 속도 +{0}%', 'Always attacks twice, speed +{0}%'], [[40, 55, 75]], (s, v) => { s.twin += 1; s.spd += v[0] / 100; }), 'twin', 'hasty'],
  [p('f_lotto', ['망나니의 저울', "Hangman's Scale"], 'guillotine', 'gold', ['치명타 확률 +30%, 치명타 피해 +{0}%', 'Crit chance +30%, crit damage +{0}%'], [[180, 240, 320]], (s, v) => { s.crit += 0.3; s.critDmg += v[0] / 100; }), 'lucky', 'spite'],
  [p('f_hermit', ['버려진 신의 눈', 'Eye of a Dead God'], 'third-eye', 'green', ['어디든 닿는 사거리, 공격력 +{0}%', 'Reaches anywhere, +{0}% attack'], [[130, 175, 230]], (s, v) => { s.range += 12; s.atk += v[0] / 100; }), 'loner', 'sniper'],
  [p('f_brother', ['피의 군단', 'Blood Legion'], 'crown', 'red', ['맞닿은 용병마다 공격력 +{0}%', '+{0}% attack per adjacent mercenary'], [[40, 52, 68]], (s, v, c) => { s.atk += (v[0] / 100) * Math.max(1, c.neighbours); }), 'loyal', 'front'],
  [p('f_legend', ['끝까지 남은 자', 'Last One Standing'], 'laurel-crown', 'gold', ['공격력 +60%, 웨이브마다 +{0}%씩 더 쌓인다', '+60% attack and +{0}% more every wave'], [[24, 32, 42]], (s, v, c) => { s.atk += 0.6 + (v[0] / 100) * c.grow; }), 'late', 'lazy'],
  [p('f_landlord', ['황금 저주', 'Golden Curse'], 'crown-coin', 'gold', ['웨이브마다 금화 +12, 가진 금화 10마다 공격력 +{0}% (최대 200%)', '+12 gold per wave, +{0}% attack per 10 gold held (max 200%)'], [[6, 8, 10]], (s, v, c) => { s.income += 12; s.steal += 0.4; s.atk += Math.min(2, (c.gold / 10) * (v[0] / 100)); }), 'thrift', 'debtor'],
  [p('f_nemesis', ['왕 살해자', 'Kingslayer'], 'crossed-sabres', 'red', ['정예와 군주에게 피해 +{0}%, 연속 타격마다 +16%', '+{0}% to elites and lords, +16% per consecutive hit'], [[130, 175, 230]], (s, v) => { s.boss += v[0] / 100; s.focus += 0.16; }), 'focus', 'giant'],
  [p('f_rumor', ['무너지는 하늘', 'Falling Sky'], 'meteor-impact', 'gold', ['모든 공격이 넓게 터지고 기술 위력 +{0}%', 'Every attack splashes, skill power +{0}%'], [[60, 85, 115]], (s, v) => { s.wide = Math.max(s.wide, 1.15); s.extra += 1; s.skill += v[0] / 100; }), 'nosy', 'drama'],
  [p('f_finish', ['사형 집행', 'Execution'], 'decapitation', 'green', ['체력 {0}% 아래의 보통 적을 처형한다. 가득 찬 적에게 +150%', 'Executes normal foes below {0}% HP; +150% to full HP'], [[16, 21, 28]], (s, v) => { s.exec = Math.max(s.exec, v[0] / 100); s.full += 1.5; s.low += 0.6; }), 'sweeper', 'first'],
  [p('f_monday', ['새벽의 예언', 'Dawn Prophecy'], 'moon', 'blue', ['기술 대기 시간 -45%, 웨이브 시작 12초 동안 공격 속도 +{0}%', 'Skill cooldown -45%, speed +{0}% for the first 12s'], [[80, 105, 140]], (s, v, c) => { s.cdr += 0.45; if (c.waveTime < 12) s.spd += v[0] / 100; }), 'talker', 'early'],
  [p('f_injustice', ['피의 복수', 'Vendetta'], 'volcano', 'fire', ['공격력 +50%, 원한 1마다 +{0}% 더', '+50% attack and +{0}% per point of Grudge'], [[1.6, 2.1, 2.7]], (s, v, c) => { s.atk += 0.5 + (v[0] / 100) * c.grudge; }), 'wronged', 'strong'],
  [p('f_bastion', ['무너지지 않는 자', 'The Unfallen'], 'fortress', 'gold', ['모든 피해 +{0}%, 20번 공격마다 성벽 3% 회복, 성벽 체력 +12%', '+{0}% damage, repairs 3% per 20 attacks, wall HP +12%'], [[45, 65, 90]], (s, v, c) => { s.mul *= 1 + (v[0] / 100) * (1.4 - c.wall * 0.4); s.heal += 3; s.wallhp += 0.12; }), 'kind', 'last'],
  [p('f_siege', ['성채 파괴자', 'Citadel Breaker'], 'war-pick', 'red', ['갑옷을 모두 무시하고 15% 확률로 기절, 공격력 +{0}%', 'Ignores all armour, 15% stun, +{0}% attack'], [[80, 110, 150]], (s, v) => { s.pen = 1; s.stun += 0.15; s.atk += v[0] / 100; }), 'heavy', 'pike'],
  [p('f_choir', ['죽은 자의 합창', 'Choir of the Dead'], 'haunting', 'blue', ['맞닿은 용병의 공격력 +{0}%, 공격 속도 +15%', 'Adjacent mercenaries gain +{0}% attack and +15% speed'], [[38, 52, 70]], (s, v, c) => { s.aura += v[0] / 100; s.auraSpd += 0.15; if (c.ownAtk > 0) s.mul *= 1 + Math.min(1.5, (0.2 * c.bestNeighbourAtk) / c.ownAtk); }), 'chant', 'copycat'],
] as [BrandDef, string, string][]).map(([d, a, b]) => ({ ...d, great: true, a, b }));
export const BRAND: Record<string, BrandDef> = Object.fromEntries([...BRANDS, ...GREATS].map((x) => [x.id, x]));
export function fusionOf(a: string, b: string): string | null { const f = GREATS.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); return f ? f.id : null; }
export const brandVals = (d: BrandDef, lv: number): number[] => d.v.map((r) => r[Math.min(2, lv - 1)]);
