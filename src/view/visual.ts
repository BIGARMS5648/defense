// How each unit looks: which Kenney model it uses, how tall it stands and what it carries.
import { FOES } from '../data/foes';
import { PETS } from '../data/pets';
export interface Prop { m: string; at: [number, number, number]; r?: [number, number, number]; s: number; tint?: number; bone?: string; hat?: boolean }
export interface Look { m: string; h: number; stand: number; tint?: number; mono?: number; props?: Prop[]; move: 'rig' | 'hop' | 'roll' | 'glide'; fly?: number; yaw?: number; scale?: number }
const p = (m: string, x: number, y: number, z: number, s: number, o: Partial<Prop> = {}): Prop => ({ m, at: [x, y, z], s, ...o });
const hand = (m: string, s: number, r: [number, number, number] = [0, 0, 0], o: Partial<Prop> = {}): Prop => ({ m, at: [0, 0, 0], s: s * 0.56, r, bone: 'arm-right', ...o });
const GOLD = 0xffc83a, H = Math.PI / 2;
const crown = (y = 1.4): Prop => p('ca/tower-top', 0, y, 0, 0.95, { tint: GOLD, hat: true });

/** Accessories for each evolution, in the pet's own model space (cube body is about 1.25 wide, its top at y 1.43, facing +z). */
export const EVO: Record<string, { props?: Prop[]; tint?: number; mono?: number }> = {
  catA: { props: [p('fo/frying-pan', 0.72, 0.75, 0.25, 1.15, { r: [0.2, 0.6, 1.2], tint: 0xb5682f }), p('fo/chopstick', 0.86, 0.95, 0.45, 1.1, { r: [0.6, 0, 1], tint: 0xf4e3c0 })] },
  catB: { props: [p('fo/croissant', 0, 1.62, 0, 0.55, { r: [H, 0, 0.6], tint: 0xffe27a, hat: true })], tint: 0x8e9be8 },
  dogA: { props: [p('pi/barrel', 0, 0.75, 0.98, 0.8, { r: [H, 0, 0], tint: 0xff8a70 })] },
  dogB: { props: [p('mc/shield-round', 0.72, 0.7, 0.3, 0.75, { r: [0, H, 0] }), p('ca/flag-pennant', -0.5, 1.2, -0.45, 0.9)] },
  chickA: { props: [p('na/flower_redA', 0, 1.36, 0.1, 0.6, { hat: true }), p('na/plant_flatTall', 0, 0.7, -0.75, 0.9, { tint: 0x3fb68b, r: [-0.6, 0, 0] })], tint: 0xffd9a0 },
  chickB: { props: [p('ho/wreath-decorated', 0, 0.62, 0.7, 0.7)] },
  bunnyA: { props: [p('fo/carrot', 0.55, 0.85, -0.45, 1.05, { r: [-1.1, 0.2, 0] }), p('fo/carrot', -0.55, 0.85, -0.45, 1.05, { r: [-1.1, -0.2, 0] })] },
  bunnyB: { props: [p('na/flower_yellowA', 0.36, 1.38, 0.2, 0.62, { hat: true })], tint: 0xd6f5c6 },
  donkeyA: { props: [p('pi/crate', 0.8, 0.72, -0.1, 0.62), p('pi/barrel', -0.82, 0.72, -0.1, 0.62, { r: [0, 0, H] })] },
  donkeyB: { props: [p('mc/shield-rectangle', 0, 0.62, 0.95, 0.95)] },
  pigA: { props: [p('md/coin', 0, 1.62, 0, 0.62, { hat: true }), p('md/coin', 0.7, 0.8, 0.2, 0.45, { r: [0, H, 0] })], tint: 0xffd0d8 },
  pigB: { props: [p('na/plant_flatShort', 0, 1.38, 0, 0.6, { hat: true })], tint: 0xa9805a },
  cowA: { props: [p('pi/cannon', 0.82, 0.8, 0.2, 0.95, { r: [-0.6, 0, 0], tint: GOLD })] },
  cowB: { props: [p('ca/flag-banner-short', 0.72, 0.9, 0.35, 1.2, { r: [0, H, 0] }), p('na/flower_redB', 0.36, 1.38, 0.2, 0.6, { hat: true })] },
  monkeyA: { props: [p('pi/cannon', 0.8, 0.85, 0.15, 1.15)] },
  monkeyB: { props: [p('fo/banana', 0, 1.58, 0, 0.75, { r: [0, 0, 0.4], hat: true })] },
  caterpillarA: { props: [p('na/flower_redA', 0.3, 1.36, 0.1, 0.6, { hat: true }), p('na/flower_yellowA', -0.3, 1.36, -0.1, 0.6, { hat: true }), p('na/flower_purpleA', 0, 1.36, -0.35, 0.6, { hat: true })] },
  caterpillarB: { tint: 0xfff0d2, props: [p('na/plant_bushSmall', 0, 1.3, -0.3, 0.8, { hat: true })] },
  fishA: { props: [p('td/detail-crystal', 0.72, 0.4, 0, 0.8, { tint: 0xff8fb0 }), p('td/detail-crystal', -0.72, 0.4, 0, 0.8, { tint: 0xffb36b })] },
  fishB: { props: [p('md/weapon-spear', 0.85, 0.8, 0.2, 1.3, { tint: GOLD })], tint: 0x9fd0ff },
  foxA: { props: [p('sp/rocket_baseA', 0.72, 0.9, -0.1, 0.6, { r: [0.5, 0, 0], tint: 0xff7058 }), p('ho/snowflake-a', 0, 1.7, 0, 0.5, { tint: 0xffd23f, hat: true })] },
  foxB: { props: [p('fo/croissant', 0.5, 0.95, -0.85, 0.9, { r: [0.5, 0.6, 0.6], tint: 0xfff4e6 }), p('fo/croissant', -0.5, 0.95, -0.85, 0.9, { r: [0.5, -0.6, -0.6], tint: 0xfff4e6 }), p('fo/croissant', 0, 1.25, -0.9, 0.9, { r: [0.9, 0, 0], tint: 0xfff4e6 })], tint: 0xffe9dc },
  penguinA: { props: [p('td/snow-detail-crystal', 0.8, 0.5, 0.1, 0.9), p('td/snow-detail-crystal', -0.8, 0.5, 0.1, 0.9)] },
  penguinB: { props: [crown()] },
  parrotA: { props: [p('sp/satelliteDish', 0, 1.55, 0, 0.7, { hat: true })] },
  parrotB: { props: [p('pi/flag-pirate-pennant', -0.4, 1.3, -0.4, 1.1)] },
  wolfA: { tint: 0xdfe9ff, props: [p('fo/croissant', 0, 1.62, 0, 0.5, { r: [H, 0, 0.6], tint: 0xf2f6ff, hat: true })] },
  wolfB: { tint: 0xb0a0b8, props: [p('ca/flag-pennant', -0.45, 1.2, -0.45, 1)] },
  beeA: { props: [crown()] },
  beeB: { props: [p('md/weapon-spear', 0, 0.55, 0.9, 1.25, { r: [H, 0, 0] })], tint: 0xffc070 },
  hogA: { props: [p('ma/weapon-spear', 0.75, 0.6, 0.5, 1.2, { r: [H, 0, 0] }), p('ma/weapon-spear', -0.75, 0.6, 0.5, 1.2, { r: [H, 0, 0] })] },
  hogB: { props: [p('mc/shield-rectangle', 0, 0.62, 0.95, 0.95), p('mc/shield-rectangle', 0.74, 0.65, 0, 0.8, { r: [0, H, 0] })], tint: 0xb9c2cc },
  giraffeA: { props: [p('mf/weapon-bow', 0.82, 0.8, 0.3, 1.3, { tint: 0xb5682f })] },
  giraffeB: { props: [p('ho/lantern', 0, 1.7, 0.1, 0.6, { hat: true })], tint: 0xffe7b0 },
  crowA: { props: [p('fo/chopstick', 0.5, 0.75, 0.75, 1.2, { r: [0, 0, H], tint: 0xdfe6f2 })] },
  crowB: { props: [p('md/coin', 0.3, 1.6, 0, 0.42, { hat: true }), p('td/detail-crystal', -0.3, 1.38, 0, 0.6, { hat: true })] },
  pandaA: { props: [p('na/crops_bambooStageB', 0.82, 0.3, 0.2, 1.4)] },
  pandaB: { props: [p('ho/sock-red', 0.1, 1.6, -0.1, 0.62, { r: [0, 0, Math.PI], hat: true })] },
  elephantA: { props: [p('su/bucket', 0, 1.5, 0, 0.7, { hat: true })], tint: 0xb8dcff },
  elephantB: { props: [p('mc/shield-rectangle', 1.0, 0.7, 0.05, 1.05, { r: [0, H, 0] }), p('mc/shield-rectangle', -1.0, 0.7, 0.05, 1.05, { r: [0, -H, 0] })], tint: 0xc4c9d6 },
  tigerA: { props: [p('su/tool-axe-upgraded', 0.8, 0.8, 0.2, 1.25, { r: [0.2, 0, 1], tint: GOLD })] },
  tigerB: { props: [p('na/tree_pineSmallA', -0.35, 1.35, -0.2, 0.55, { hat: true }), p('na/rock_smallA', 0.3, 1.38, 0, 0.6, { hat: true })], tint: 0xfff0d8 },
  lionA: { props: [p('fo/whisk', 0.62, 0.8, 0.75, 1, { r: [0.5, 0, -0.4], tint: 0xe6e9f2 })] },
  lionB: { props: [crown(1.5)] },
  snowtigerA: { props: [p('ho/snowflake-a', 0, 1.05, -0.95, 1.2)] },
  snowtigerB: { props: [p('ho/snowflake-c', 0, 1.8, 0, 0.62, { hat: true })], tint: 0xcfe4ff },
  unicornA: { props: [p('td/detail-crystal-large', 0.78, 0.4, -0.1, 0.8, { tint: 0xc6a0ff }), p('td/detail-crystal-large', -0.78, 0.4, -0.1, 0.8, { tint: 0x9fd0ff })] },
  unicornB: { props: [p('ho/snowflake-b', 0, 1.05, -0.95, 1.25, { tint: 0xffe27a })], tint: 0xfff3cf },
};
export const petModel = (id: string) => 'pet/' + (['donkey', 'fox', 'penguin', 'wolf', 'panda', 'crow', 'bee', 'snowtiger', 'unicorn'].includes(id) ? id : 'animal-' + id);
export const PET_SCALE = 0.74, PET_STAND = 1.4;

const L = (m: string, h: number, o: Partial<Look> = {}): Look => ({ m, h, stand: h * 0.95, move: 'rig', ...o });
const SWORD = hand('md/weapon-sword', 0.9, [0, 0, 0]);
const FOE_LOOK: Record<string, Look> = {
  orc: L('md/character-orc', 1.15), archer: L('mf/character-archer', 1.15, { props: [hand('mf/weapon-bow', 0.85, [0, H, 0])] }), worker: L('mc/character-worker', 1.2, { props: [hand('su/tool-hammer', 0.9)] }), barrel: L('pi/barrel', 0.95, { move: 'roll', tint: 0xff9a7a }), hushcrow: L('pet/crow', 1.05, { fly: 1.9, tint: 0xa58cc8 }),
  B_orc: L('md/character-orc', 3, { tint: 0xffb0a0, props: [hand('md/weapon-sword', 1.2), p('ca/tower-top', 0, 0.74, 0, 0.34, { tint: GOLD, bone: 'head' })] }),
  skeleton: L('gy/character-skeleton', 1.15), zombie: L('gy/character-zombie', 1.25), ghost: L('gy/character-ghost', 1.15, { fly: 1.3 }), pumpkin: L('gy/pumpkin-carved', 0.95, { move: 'roll' }), keeper: L('gy/character-keeper', 1.2, { props: [hand('gy/lantern-candle', 0.6)] }), B_vamp: L('gy/character-vampire', 2.6),
  raider: L('mc/character-raider', 1.15, { props: [SWORD] }), gunner: L('pi/cannon-mobile', 1.1, { move: 'hop' }), crew: L('mc/character-male-c', 1.15), rower: L('pi/boat-row-small', 0.8, { move: 'glide', props: [p('mc/character-raider', 0, 0.3, 0, 2.4)] }), rum: L('pi/bottle-large', 1.2, { move: 'hop', tint: 0xff9070 }), B_ship: L('pi/ship-ghost', 6.2, { move: 'glide' }),
  ginger: L('ho/gingerbread-man', 1.05, { move: 'hop' }), snowman: L('ho/snowman', 1.25, { move: 'hop' }), snowball: L('ho/snowman', 0.75, { move: 'hop' }), snowhat: L('ho/snowman-hat', 1.45, { move: 'hop' }), reindeer: L('ho/reindeer', 1.5, { move: 'hop' }), nutcracker: L('ho/nutcracker', 1.55, { move: 'hop' }), B_snow: L('ho/snowman-hat', 3.9, { move: 'hop', tint: 0xcfe0ff }),
  merc: L('md/character-human', 1.2, { props: [hand('md/weapon-sword', 0.9), { m: 'md/shield-round', at: [0, 0, 0], s: 0.42, bone: 'arm-left' }] }), shaman: L('md/character-orc', 1.2, { tint: 0xc7a0ff, props: [hand('gy/candle-multiple', 0.55), p('na/flower_purpleA', 0, 0.72, 0, 0.4, { bone: 'head' })] }), mimic: L('md/chest', 1.05, { move: 'hop' }), echo: L('gy/character-ghost', 1.25, { fly: 1.4, tint: 0x8fe0f0 }), echolet: L('gy/character-ghost', 0.8, { fly: 1.5, tint: 0x8fe0f0 }), spearorc: L('md/character-orc', 1.25, { tint: 0xffe0a0, props: [hand('md/weapon-spear', 1.1)] }), B_golem: L('ma/statue', 4.4, { move: 'hop', tint: 0xd8d0ff }),
  soldier: L('mc/character-soldier', 1.15, { props: [SWORD] }), knight: L('mc/character-knight', 1.4, { props: [hand('mc/weapon-sword', 0.9), { m: 'mc/shield-rectangle', at: [0, 0, 0], s: 0.42, bone: 'arm-left' }] }), ram: L('ca/siege-ram', 1.6, { move: 'glide', yaw: -H }), ballista: L('ca/siege-ballista', 1.3, { move: 'glide', yaw: -H }), catapult: L('ca/siege-catapult', 1.5, { move: 'glide', yaw: -H }), banner: L('ma/character-soldier', 1.2, { props: [hand('ca/flag-banner-long', 1.1)] }), B_king: L('mc/character-knight', 2.8, { mono: 0.75, tint: 0x8a86a8, props: [hand('mc/weapon-sword', 1.3), p('ca/tower-top', 0, 0.76, 0, 0.36, { tint: 0xc9a0ff, bone: 'head' })] }),
  muffin: L('fo/muffin', 0.9, { move: 'hop' }), donut: L('fo/donut-sprinkles', 1.15, { move: 'roll', scale: 4.2 }), burger: L('fo/burger-double', 1.5, { move: 'hop' }), icecream: L('fo/ice-cream', 1.5, { move: 'hop' }), lolly: L('fo/lollypop', 1.6, { move: 'hop' }), soda: L('fo/soda-bottle', 1.4, { move: 'hop' }), candyfly: L('fo/cupcake', 1.2, { move: 'glide', fly: 2.1, tint: 0xffd0f0 }), B_cake: L('fo/cake-birthday', 2.9, { move: 'hop' }),
  ufo: L('td/enemy-ufo-a', 0.85, { move: 'glide', fly: 1.9 }), ufobeam: L('td/enemy-ufo-c', 1.1, { move: 'glide', fly: 2.1 }), alien: L('mc/character-alien', 1.2, { props: [hand('mc/weapon-shooter', 0.9)] }), robot: L('mc/character-robot', 1.5), turret: L('sp/turret_double', 1.4, { move: 'glide' }), astro: L('sp/astronautA', 1.35, { move: 'hop' }), mothership: L('td/enemy-ufo-d', 3, { move: 'glide', fly: 2.6 }),
  B_silence: L('gy/character-vampire', 2.9, { mono: 1, tint: 0xb8b8d8, props: [hand('fo/chopstick', 1.1, [0, 0, 0], { tint: 0xffffff }), p('ho/snowflake-c', 0, 0.45, -0.4, 1.1, { tint: 0x8f7cff })] }),
  cart: L('pi/crate', 1.0, { move: 'glide' }),
};
const cache = new Map<string, Look>();
export function lookOf(id: string, evo = 0): Look {
  const key = id + evo, c = cache.get(key); if (c) return c; let out: Look;
  if (PETS[id]) { const e = evo ? EVO[id + (evo === 1 ? 'A' : 'B')] : undefined; out = { m: petModel(id), h: 1.05, stand: PET_STAND * PET_SCALE, move: 'rig', scale: PET_SCALE, ...e, fly: PETS[id].tags?.includes('flying') ? 0.5 : undefined }; }
  else if (id.startsWith('h_')) { const p = id.slice(2); out = { m: petModel(p), h: 1.8, stand: PET_STAND * 1.35, move: 'rig', scale: 1.35, tint: 0xb79ae6, fly: PETS[p].tags?.includes('flying') ? 1.6 : undefined }; }
  else { const l = FOE_LOOK[id]; if (!l) throw new Error('no look for ' + id); out = FOES[id]?.tags?.includes('flying') && !l.fly ? { ...l, fly: 1.7 } : l; }
  cache.set(key, out); return out;
}
export const LOOK_IDS = Object.keys(FOE_LOOK);
