import type { Attack, BossAct, Eff, Section, Tag, UnitDef } from '../sim/types';
import { L, fl, hit, inflict, on, st, tick } from './dsl';
import { PET_LIST } from './pets';

const mel = (cd = 1.2, o: Partial<Attack> = {}): Attack => ({ kind: 'melee', range: 1.2, cd, wind: 0.3, ...o });
const shot = (range: number, cd: number, proj: string, o: Partial<Attack> = {}): Attack => ({ kind: 'shot', range, cd, wind: 0.35, proj, ...o });
const lob = (range: number, cd: number, aoe: number, proj: string, o: Partial<Attack> = {}): Attack => ({ kind: 'lob', range, cd, wind: 0.45, aoe, proj, ...o });
interface O { sz?: number; ar?: number; tags?: Tag[]; w?: Section; r?: Section; e?: Eff[]; b?: number; boss?: BossAct[]; split?: { id: string; n: number }; carry?: string[]; suicide?: boolean }
const F = (id: string, ko: string, en: string, hp: number, atk: number, spd: number, kb: number, attack: Attack | undefined, o: O = {}): UnitDef =>
  ({ id, name: L(ko, en), hp, atk, spd, kb, attack, size: o.sz, armor: o.ar, tags: o.tags, weak: o.w, resist: o.r, always: o.e, bounty: o.b, boss: o.boss, split: o.split, carry: o.carry, suicide: o.suicide });

export const FOE_LIST: UnitDef[] = [
  // 1. 나팔꽃 초원
  F('orc', '오크 졸병', 'Orc Grunt', 85, 11, 2.1, 2, mel(1.2), { w: 'string', b: 9, tags: ['swarm'] }),
  F('archer', '숲 궁수', 'Wood Archer', 70, 13, 1.9, 2, shot(5, 1.9, 'arrow'), { w: 'key', b: 12 }),
  F('worker', '망치 일꾼', 'Hammer Worker', 210, 14, 1.6, 1, mel(1.6), { ar: 5, tags: ['armored'], w: 'drum', r: 'string', b: 18 }),
  F('barrel', '통통 배럴', 'Rolling Barrel', 60, 55, 3.8, 0, mel(1, { aoe: 1.6, range: 0.7 }), { tags: ['bomber'], w: 'wind', b: 10, suicide: true }),
  F('hushcrow', '홀린 까마귀', 'Hushed Crow', 75, 13, 2.6, 2, mel(1.3), { tags: ['flying', 'beast'], w: 'vocal', b: 14 }),
  F('B_orc', '오크 대장 우르크', 'Warchief Urk', 2600, 44, 1, 2, mel(2, { aoe: 1.8, range: 1.8 }), { sz: 2.4, ar: 4, tags: ['boss', 'giant'], w: 'string', b: 150, boss: [{ a: 'slam', every: 13, tele: 1.8, v: 1, r: 4.5 }, { a: 'summon', every: 16, first: 8, id: 'orc', n: 3 }, { a: 'rage', every: 20, first: 1, below: 0.4, v: 0.5, d: 10 }] }),
  // 2. 속삭임 묘지
  F('skeleton', '달그락 해골', 'Rattle Bones', 95, 15, 2.2, 1, mel(1.1), { e: [fl('revive')], tags: ['undead'], w: 'drum', r: 'string', b: 11 }),
  F('zombie', '느릿 좀비', 'Slow Zombie', 330, 17, 1.1, 1, mel(1.6), { e: [inflict('weak', 0.4, 4, 0.25), st('regen', 0.01)], tags: ['undead'], w: 'key', b: 18 }),
  F('ghost', '속삭임 유령', 'Whisper Ghost', 90, 15, 2.2, 2, mel(1.3), { e: [st('dodge', 0.25), inflict('silence', 0.2, 2)], tags: ['flying', 'undead'], w: 'vocal', r: 'drum', b: 16 }),
  F('pumpkin', '폭탄 호박', 'Bomb Pumpkin', 100, 80, 3, 0, mel(1, { aoe: 1.9, range: 0.7 }), { tags: ['bomber', 'undead'], w: 'wind', b: 14, suicide: true }),
  F('keeper', '묘지기', 'Grave Keeper', 240, 10, 1.6, 2, mel(1.6), { e: [tick(4, { a: 'heal', v: 0.12, who: 'lane' })], tags: ['support'], w: 'string', b: 26 }),
  F('B_vamp', '뱀파이어 백작', 'Count Vesper', 2800, 40, 1.5, 3, mel(1.4, { aoe: 1.4, range: 1.6 }), { sz: 1.9, e: [st('leech', 0.35)], tags: ['boss', 'undead'], w: 'vocal', b: 170, boss: [{ a: 'summon', every: 14, first: 6, id: 'ghost', n: 2 }, { a: 'hush', every: 18, first: 12, tele: 2, d: 5 }, { a: 'blink', every: 15, first: 10, tele: 0.7, v: 5 }, { a: 'heal', every: 16, below: 0.5, tele: 2.6, v: 0.12 }] }),
  // 3. 뼈다귀 해적만
  F('raider', '날치기 해적', 'Snatcher Pirate', 130, 14, 2.9, 2, mel(0.9), { e: [hit({ p: 0.6, coin: 7 }), on('kill', { a: 'groove', v: 15 })], tags: ['pirate', 'thief'], w: 'wind', b: 15 }),
  F('gunner', '포격수', 'Deck Gunner', 150, 38, 1.4, 2, lob(7.5, 3, 1.3, 'cannonball'), { tags: ['pirate', 'machine'], w: 'key', b: 24 }),
  F('crew', '목말 해적단', 'Shoulder Crew', 150, 15, 2, 1, mel(1.1), { tags: ['pirate'], w: 'drum', b: 13, carry: ['raider', 'raider'] }),
  F('rower', '쪽배 돌격대', 'Rowboat Rush', 280, 24, 3.4, 1, mel(1.4, { aoe: 1 }), { sz: 1.5, e: [fl('swim'), hit({ p: 0.4, kb: 1.8 })], tags: ['pirate'], w: 'string', b: 24 }),
  F('rum', '럼주 폭탄', 'Rum Bomb', 130, 110, 2.6, 0, mel(1, { aoe: 2.1, range: 0.7 }), { e: [inflict('burn', 1, 4, 0.2)], tags: ['bomber', 'pirate'], w: 'wind', b: 16, suicide: true }),
  F('B_ship', '유령선 침묵호', 'The Mute Galleon', 3600, 46, 0.8, 1, lob(9, 2.8, 1.8, 'cannonball', { hits: 3 }), { sz: 4, ar: 5, e: [fl('swim')], tags: ['boss', 'giant', 'pirate'], w: 'key', r: 'drum', b: 200, boss: [{ a: 'summon', every: 12, first: 7, id: 'raider', n: 3, r: 1 }, { a: 'gust', every: 20, first: 14, tele: 2, v: 4 }, { a: 'steal', every: 17, first: 11, tele: 1.6, v: 0.35 }, { a: 'hop', every: 22, below: 0.6, tele: 1.5 }] }),
  // 4. 자장가 설산
  F('ginger', '생강빵 병정', 'Ginger Trooper', 90, 14, 2.8, 1, mel(0.9), { tags: ['swarm', 'frost'], w: 'wind', b: 8 }),
  F('snowman', '눈사람', 'Snowman', 300, 18, 1.4, 1, mel(1.5), { e: [inflict('slow', 0.4, 2.5, 0.35)], tags: ['frost'], w: 'key', b: 18, split: { id: 'snowball', n: 2 } }),
  F('snowball', '꼬마 눈덩이', 'Snowball', 80, 10, 2.8, 0, mel(1), { tags: ['frost', 'swarm'], w: 'key', b: 4 }),
  F('snowhat', '눈 던지는 신사', 'Sir Snowlob', 160, 26, 1.5, 2, lob(6.5, 2.4, 1.1, 'snow'), { e: [inflict('freeze', 0.25, 1.2)], tags: ['frost'], w: 'string', b: 22 }),
  F('reindeer', '폭주 순록', 'Stampede Reindeer', 340, 34, 4, 2, mel(1.7, { aoe: 1 }), { e: [hit({ p: 0.35, topple: 1 })], tags: ['beast', 'frost'], w: 'drum', b: 26 }),
  F('nutcracker', '호두까기 근위병', 'Nutcracker Guard', 420, 24, 1.4, 1, mel(1.4), { ar: 11, tags: ['armored', 'knight'], w: 'vocal', r: 'string', b: 28 }),
  F('B_snow', '눈사람 대왕', 'King Snowdrift', 4000, 46, 0.9, 2, mel(2.2, { aoe: 2, range: 2.2 }), { sz: 3, e: [inflict('freeze', 0.3, 1.2)], tags: ['boss', 'giant', 'frost'], w: 'key', b: 220, boss: [{ a: 'gust', every: 16, first: 10, tele: 1.8, v: 3.5 }, { a: 'summon', every: 13, first: 6, id: 'snowball', n: 4 }, { a: 'shield', every: 22, first: 15, tele: 1.2, v: 0.12 }, { a: 'slam', every: 15, below: 0.55, tele: 1.7, v: 1.1, r: 5 }] }),
  // 5. 메아리 미궁
  F('merc', '방패 용병', 'Shield Merc', 340, 22, 1.8, 1, mel(1.2), { ar: 8, e: [st('dr', 0.15)], tags: ['armored'], w: 'drum', b: 22 }),
  F('shaman', '오크 주술사', 'Orc Shaman', 200, 14, 1.6, 2, shot(4.5, 1.8, 'orb'), { e: [tick(5, { a: 'status', who: 'lane', st: 'haste', d: 4, v: 0.4 })], tags: ['support'], w: 'string', b: 28 }),
  F('mimic', '미믹 상자', 'Mimic Chest', 480, 56, 2.4, 1, mel(1.8), { ar: 4, e: [st('crit', 0.3)], tags: ['armored'], w: 'wind', b: 60 }),
  F('echo', '메아리 유령', 'Echo Wraith', 170, 20, 2.2, 1, mel(1.2), { e: [st('dodge', 0.25)], tags: ['flying', 'undead'], w: 'vocal', b: 16, split: { id: 'echolet', n: 2 } }),
  F('echolet', '작은 메아리', 'Echolet', 70, 12, 2.8, 0, mel(1.1), { tags: ['flying', 'undead', 'swarm'], w: 'vocal', b: 5 }),
  F('spearorc', '창 오크', 'Spear Orc', 220, 30, 2.2, 1, mel(1.4, { range: 2.6, layer: 'all' }), { w: 'key', b: 18 }),
  F('B_golem', '미궁 수호상', 'Labyrinth Colossus', 5200, 60, 0.7, 0, mel(2.6, { aoe: 2.2, range: 2.4, layer: 'all' }), { sz: 2.8, ar: 14, tags: ['boss', 'giant', 'armored', 'machine'], w: 'drum', r: 'string', b: 240, boss: [{ a: 'slam', every: 12, first: 7, tele: 2, v: 0.9, r: 6 }, { a: 'shield', every: 18, first: 10, tele: 1, v: 0.1 }, { a: 'beam', every: 17, first: 13, below: 0.7, tele: 2.4, v: 1.3 }, { a: 'summon', every: 15, below: 0.5, id: 'echolet', n: 4, r: 1 }] }),
  // 6. 침묵의 왕성
  F('soldier', '왕성 병사', 'Castle Soldier', 240, 24, 2.1, 2, mel(1.1), { ar: 5, tags: ['knight'], w: 'wind', b: 15 }),
  F('knight', '강철 기사', 'Iron Knight', 620, 40, 1.6, 1, mel(1.5, { aoe: 0.9 }), { ar: 18, tags: ['armored', 'knight'], w: 'drum', r: 'key', b: 34 }),
  F('ram', '공성추', 'Siege Ram', 900, 80, 1.2, 0, mel(3, { range: 1.4 }), { sz: 2, ar: 10, e: [hit({ topple: 1 }), hit({ kb: 2 })], tags: ['machine', 'armored'], w: 'key', b: 40 }),
  F('ballista', '왕실 발리스타', 'Royal Ballista', 260, 62, 1.1, 1, shot(9, 3.2, 'bolt', { layer: 'all', wind: 0.8 }), { sz: 1.6, tags: ['machine'], w: 'string', b: 34 }),
  F('catapult', '투석기', 'Catapult', 320, 90, 1, 1, lob(10, 4.2, 1.8, 'boulder', { wind: 0.9 }), { sz: 1.8, tags: ['machine'], w: 'vocal', b: 38 }),
  F('banner', '군기병', 'Banner Bearer', 320, 14, 1.8, 2, mel(1.4), { e: [st('dr', 0.2, 'lane'), st('atk', 0.2, 'lane')], tags: ['support', 'knight'], w: 'string', b: 36 }),
  F('B_king', '검은 기사왕', 'The Black Regent', 5600, 70, 1.3, 2, mel(1.7, { aoe: 1.8, range: 2 }), { sz: 2.2, ar: 16, tags: ['boss', 'giant', 'knight', 'armored'], w: 'wind', r: 'drum', b: 260, boss: [{ a: 'hop', every: 16, first: 12, tele: 1.4 }, { a: 'slam', every: 13, first: 7, tele: 1.6, v: 0.9, r: 4.5 }, { a: 'summon', every: 18, first: 9, id: 'soldier', n: 3 }, { a: 'rage', every: 18, below: 0.45, tele: 1.5, v: 0.6, d: 10 }] }),
  // 7. 달콤 왕국
  F('muffin', '머핀 졸개', 'Muffin Minion', 150, 18, 2.4, 1, mel(1), { tags: ['swarm', 'sweet'], w: 'wind', b: 8 }),
  F('donut', '굴러라 도넛', 'Rolling Donut', 260, 36, 4.4, 1, mel(1.3), { e: [hit({ p: 0.4, topple: 1 })], tags: ['sweet'], w: 'drum', b: 18 }),
  F('burger', '층층 버거', 'Stacked Burger', 900, 34, 1.2, 1, mel(1.6, { aoe: 1 }), { sz: 1.5, ar: 6, tags: ['sweet', 'giant'], w: 'key', b: 36, split: { id: 'muffin', n: 3 } }),
  F('icecream', '아이스크림 마녀', 'Gelato Witch', 260, 34, 1.7, 2, lob(6.5, 2.3, 1.4, 'scoop'), { e: [inflict('slow', 0.7, 3, 0.45)], tags: ['sweet', 'frost'], w: 'string', b: 28 }),
  F('lolly', '막대사탕 치유사', 'Lolly Healer', 300, 14, 1.8, 2, mel(1.5), { e: [tick(3.5, { a: 'heal', v: 0.13, who: 'lane' }), tick(6, { a: 'cleanse', who: 'lane' })], tags: ['support', 'sweet'], w: 'vocal', b: 34 }),
  F('soda', '흔들린 탄산', 'Shaken Soda', 180, 170, 3.2, 0, mel(1, { aoe: 2.2, range: 0.7 }), { e: [hit({ kb: 2 })], tags: ['bomber', 'sweet'], w: 'wind', b: 18, suicide: true }),
  F('candyfly', '솜사탕 비행선', 'Cotton Blimp', 320, 26, 1.9, 1, lob(3.5, 1.9, 1.1, 'candy'), { sz: 1.4, tags: ['flying', 'sweet'], w: 'vocal', b: 28 }),
  F('B_cake', '생일 케이크 대왕', 'Emperor Gateau', 7200, 64, 0.8, 1, mel(2.2, { aoe: 2.2, range: 2.2 }), { sz: 3.4, tags: ['boss', 'giant', 'sweet'], w: 'drum', b: 280, boss: [{ a: 'summon', every: 11, first: 6, id: 'muffin', n: 4, r: 1 }, { a: 'heal', every: 19, first: 14, tele: 3, v: 0.1 }, { a: 'gust', every: 17, first: 11, tele: 1.8, v: 3 }, { a: 'beam', every: 15, below: 0.5, tele: 2.2, v: 1.2 }] }),
  // 8. 고요의 달
  F('ufo', '정찰 접시', 'Scout Saucer', 260, 30, 2.6, 1, shot(4, 1.4, 'laser'), { tags: ['flying', 'alien', 'machine'], w: 'vocal', b: 20 }),
  F('ufobeam', '광선 접시', 'Beam Saucer', 420, 46, 1.8, 1, { kind: 'beam', range: 5, cd: 2.8, wind: 0.7, proj: 'laser' }, { sz: 1.4, tags: ['flying', 'alien', 'machine'], w: 'string', b: 34 }),
  F('alien', '보라 외계인', 'Violet Alien', 300, 34, 2.6, 2, shot(3.6, 1.2, 'laser'), { e: [inflict('silence', 0.2, 2.5)], tags: ['alien'], w: 'drum', b: 18 }),
  F('robot', '정적 로봇', 'Static Robot', 820, 46, 1.5, 1, mel(1.4), { ar: 22, tags: ['armored', 'machine', 'alien'], w: 'key', r: 'vocal', b: 36 }),
  F('turret', '이동 포탑', 'Walker Turret', 520, 40, 1.1, 1, shot(7, 1, 'laser', { hits: 2 }), { sz: 1.6, ar: 8, tags: ['machine', 'alien'], w: 'wind', b: 38 }),
  F('astro', '길 잃은 비행사', 'Lost Astronaut', 460, 30, 2, 2, mel(1.2), { e: [tick(7, { a: 'shield', v: 0.3, who: 'lane' })], tags: ['support', 'alien'], w: 'string', b: 34 }),
  F('mothership', '모선', 'Mothership', 5200, 50, 0.8, 0, { kind: 'beam', range: 7, cd: 3, wind: 0.9, proj: 'laser' }, { sz: 3.4, ar: 10, tags: ['boss', 'giant', 'flying', 'alien', 'machine'], w: 'vocal', b: 240, boss: [{ a: 'summon', every: 12, first: 6, id: 'ufo', n: 2, r: 1 }, { a: 'beam', every: 15, first: 10, tele: 2.2, v: 1.2 }, { a: 'hop', every: 18, first: 14, tele: 1.4 }] }),
  F('B_silence', '침묵의 지휘자', 'Maestro Silence', 9000, 74, 1, 3, { kind: 'beam', range: 6, cd: 2.2, wind: 0.6, proj: 'void' }, { sz: 2.2, ar: 12, e: [st('leech', 0.1)], tags: ['boss', 'giant'], w: 'key', b: 400, boss: [{ a: 'hush', every: 17, first: 9, tele: 2.2, d: 6 }, { a: 'summon', every: 14, first: 6, id: 'alien', n: 3, r: 1 }, { a: 'hop', every: 19, first: 15, tele: 1.3 }, { a: 'beam', every: 14, below: 0.7, tele: 2, v: 1.4 }, { a: 'gust', every: 18, below: 0.5, tele: 1.8, v: 3.5 }, { a: 'heal', every: 24, below: 0.35, tele: 3.2, v: 0.14 }] }),
];
/** Pets hypnotised by the Silence appear as mini-bosses in the stage where they are rescued. */
for (const p of PET_LIST) {
  if (p.id === 'cat' || p.id === 'dog' || p.id === 'chick') continue;
  FOE_LIST.push({ id: 'h_' + p.id, name: L('홀린 ' + p.name.ko, 'Hushed ' + p.name.en), hp: p.hp * 4 + 500, atk: p.atk * 1.1 + 6, spd: Math.min(2.2, p.spd * 0.7), kb: 3, attack: p.attack, size: 1.7, armor: p.armor,
    tags: ['beast', 'giant'], weak: ({ drum: 'string', string: 'key', key: 'wind', wind: 'vocal', vocal: 'drum' } as const)[p.sect], always: p.always, bounty: 90 });
}
export const FOES: Record<string, UnitDef> = Object.fromEntries(FOE_LIST.map(f => [f.id, f]));
