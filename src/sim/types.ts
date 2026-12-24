export type Section = 'drum' | 'string' | 'wind' | 'key' | 'vocal';
export const SECTIONS: Section[] = ['drum', 'string', 'wind', 'key', 'vocal'];
export type Tag = 'flying' | 'armored' | 'giant' | 'undead' | 'machine' | 'swarm' | 'beast' | 'sweet' | 'pirate' | 'alien' | 'knight' | 'frost' | 'boss' | 'support' | 'bomber' | 'thief';
export type StatusId = 'slow' | 'freeze' | 'stun' | 'sleep' | 'burn' | 'poison' | 'weak' | 'break' | 'haste' | 'rage' | 'silence' | 'invuln' | 'mark';
export const BAD: StatusId[] = ['slow', 'freeze', 'stun', 'sleep', 'burn', 'poison', 'weak', 'break', 'silence', 'mark'];
export type Stat = 'atk' | 'hp' | 'spd' | 'aspd' | 'range' | 'dr' | 'armor' | 'crit' | 'critDmg' | 'leech' | 'kbres' | 'regen' | 'dodge' | 'thorns' | 'bounty' | 'sdur' | 'sres' | 'splash';
export type Flag = 'antiAir' | 'pierce' | 'noWeight' | 'steady' | 'cross' | 'swim' | 'unsilence' | 'cheat' | 'revive' | 'sniper' | 'leap' | 'warm' | 'surefoot' | 'phase';
export type Scope = 'self' | 'stack' | 'lane' | 'all';
export interface Cond { floors?: number; below?: number; above?: number; solo?: boolean; sect?: Section }
export type ActKind = 'heal' | 'shield' | 'groove' | 'gauge' | 'blast' | 'kb' | 'status' | 'cleanse' | 'summon' | 'cool' | 'basehp';
export interface Act { a: ActKind; v?: number; r?: number; st?: StatusId; d?: number; who?: 'self' | 'stack' | 'lane' | 'all' | 'foes' | 'foelane'; id?: string }
export type Ev = 'deploy' | 'join' | 'fall' | 'death' | 'kill' | 'hurt';
export type Eff =
  | { k: 'stat'; s: Stat; v: number; to?: Scope; if?: Cond }
  | { k: 'hit'; to?: Scope; p?: number; st?: StatusId; d?: number; v?: number; kb?: number; topple?: number; chain?: number; coin?: number; heal?: number; if?: Cond }
  | { k: 'vs'; tag: Tag; v: number; to?: Scope }
  | { k: 'tick'; every: number; do: Act; if?: Cond }
  | { k: 'on'; ev: Ev; do: Act; p?: number; cd?: number }
  | { k: 'flag'; f: Flag; to?: Scope };

export type AttackKind = 'melee' | 'shot' | 'lob' | 'beam';
export interface Attack { kind: AttackKind; range: number; cd: number; wind: number; aoe?: number; hits?: number; layer?: 'low' | 'high' | 'all'; proj?: string; air?: boolean }
export interface L10n { ko: string; en: string }

export interface UnitDef {
  id: string; name: L10n; sect?: Section; hp: number; atk: number; spd: number; kb: number; armor?: number;
  attack?: Attack; size?: number; tags?: Tag[]; weak?: Section; resist?: Section; always?: Eff[]; bounty?: number;
  siege?: boolean; suicide?: boolean; boss?: BossAct[]; split?: { id: string; n: number }; carry?: string[];
}
export type BossActKind = 'summon' | 'slam' | 'hush' | 'hop' | 'heal' | 'shield' | 'beam' | 'steal' | 'gust' | 'rage' | 'blink';
export interface BossAct { a: BossActKind; every: number; first?: number; below?: number; tele?: number; v?: number; r?: number; d?: number; id?: string; n?: number }
export interface PetDef extends UnitDef { sect: Section; cost: number; cool: number; legs: Eff[]; waist: Eff[]; head: Eff[]; evos: [EvoDef, EvoDef] }
export interface EvoDef { id: string; name: L10n; desc: L10n; atk?: number; hp?: number; spd?: number; cost?: number; attack?: Partial<Attack>; eff?: Eff[]; legs?: Eff[]; waist?: Eff[]; head?: Eff[] }

export interface CardSpec { id: string; level: number; evo?: 0 | 1 | 2; awaken?: boolean; bonus?: Eff[] }
export interface Card { spec: CardSpec; def: PetDef; atk: number; hp: number; spd: number; cost: number; cool: number; attack?: Attack; always: Eff[]; legs: Eff[]; waist: Eff[]; head: Eff[]; cd: number; cdMax: number }

export interface Rules { groove: number; cap: number; start: number; cost: number; cool: number; base: number; stackMax: number; gauge: number; throwR: number; maxUnits: number; bounty: number; stage: number; startLv: number; levels: number }
export const RULES: Rules = { groove: 1, cap: 1, start: 0, cost: 1, cool: 1, base: 1, stackMax: 3, gauge: 1, throwR: 0.75, maxUnits: 26, bounty: 1, stage: 1, startLv: 1, levels: 8 };
export interface ModSource { eff?: Eff[]; sect?: Section; pet?: string[]; foe?: boolean; rules?: Partial<Rules> }

export interface Wave { id: string; at: number; lane?: number; n?: number; gap?: number; every?: number; until?: number; hp?: number; carry?: string[]; mul?: number }
export interface FlagDef { lane: number; x: number; kind: 'stage' | 'grave' | 'lantern'; spawn?: string; every?: number; v?: number }
export type Gimmick =
  | { k: 'hill'; lane: number; a: number; b: number } | { k: 'fog'; v: number } | { k: 'tide'; every: number; dur: number; lanes: number[] }
  | { k: 'blizzard'; every: number; dur: number } | { k: 'spikes'; lane: number; x: number; every: number; v: number }
  | { k: 'siege'; every: number; v: number } | { k: 'syrup'; lane: number; a: number; b: number } | { k: 'lowgrav' };
export type Goal = { k: 'siege' } | { k: 'survive'; t: number } | { k: 'boss' } | { k: 'escort'; hp: number };
export interface BattleConfig {
  seed: number; region: number; lanes: number; len: number; baseHp: number; enemyHp: number; power: { hp: number; atk: number };
  waves: Wave[]; gim: Gimmick[]; flags: FlagDef[]; goal: Goal; deck: CardSpec[]; maestro: string[]; mods: ModSource[]; endless?: boolean; gate?: number;
}

export interface Sheet { atk: number; max: number; spd: number; aspd: number; range: number; dr: number; armor: number; crit: number; critDmg: number; leech: number; kbres: number; regen: number; dodge: number; thorns: number; bounty: number; sdur: number; sres: number; splash: number; vs: Partial<Record<Tag, number>>; hits: Extract<Eff, { k: 'hit' }>[]; ticks: Extract<Eff, { k: 'tick' }>[]; ons: Extract<Eff, { k: 'on' }>[]; flags: Set<Flag> }
export interface Unit {
  uid: number; def: UnitDef; card: number; hp: number; c: Sheet; cd: number; wind: number; tgt: number; st: Map<StatusId, { t: number; v: number }>; shield: number;
  tm: Map<unknown, number>; kbNext: number; spent: Set<string>; mul: number; dealt: number; baseAtk: number; baseHp: number; attack?: Attack; bossT?: number[];
}
export interface Stack {
  id: number; team: 0 | 1; lane: number; x: number; units: Unit[]; kbT: number; kbV: number; stunT: number; safeT: number; fly: boolean; size: number;
  recipe: string | null; harmony: 'unison' | 'chord' | null; moving: boolean; cart?: boolean; dirty: boolean; born: number; air?: number;
}
export interface Proj { at: number; from: number; team: 0 | 1; lane: number; x0: number; x: number; tgt: number; dmg: number; src: Unit; aoe: number; layer: 'low' | 'high' | 'all'; kind: AttackKind; sprite: string; air: boolean; crit: boolean }
export interface Flight { at: number; card: number; lane: number; stack: number; x: number }
export interface FlagState extends FlagDef { owner: -1 | 0 | 1; prog: number; t: number }
export interface Telegraph { at: number; from: number; act: BossAct; uid: number; stack: number; lane: number; x: number }

export type BattleEvent =
  | { t: 'spawn'; stack: number; team: 0 | 1 } | { t: 'throw'; card: number; stack: number; lane: number; x: number; dur: number } | { t: 'join'; stack: number; uid: number }
  | { t: 'attack'; stack: number; uid: number; kind: AttackKind; tx: number } | { t: 'proj'; p: Proj } | { t: 'boom'; lane: number; x: number; r: number; team: 0 | 1; sprite?: string }
  | { t: 'hit'; stack: number; uid: number; v: number; crit: boolean; eff: -1 | 0 | 1; team: 0 | 1; x: number; lane: number; floor: number } | { t: 'miss'; stack: number; uid: number }
  | { t: 'heal'; stack: number; uid: number; v: number } | { t: 'shield'; stack: number; uid: number }
  | { t: 'death'; stack: number; uid: number; def: string; team: 0 | 1; lane: number; x: number; floor: number; coin: number; boss: boolean }
  | { t: 'fall'; stack: number; n: number; lane: number; x: number } | { t: 'topple'; stack: number; into: number[]; lane: number; x: number } | { t: 'kb'; stack: number }
  | { t: 'recipe'; id: string; stack: number; lane: number; x: number } | { t: 'harmony'; k: 'unison' | 'chord'; stack: number }
  | { t: 'base'; team: 0 | 1; v: number; lane: number } | { t: 'status'; stack: number; uid: number; st: StatusId }
  | { t: 'flag'; i: number; owner: -1 | 0 | 1 } | { t: 'tele'; tg: Telegraph } | { t: 'bossact'; a: BossActKind; stack: number; lane: number; x: number } | { t: 'boss'; def: string; stack: number }
  | { t: 'maestro'; id: string; lane: number; stack: number; x: number } | { t: 'groove'; v: number; stack: number } | { t: 'level'; lv: number } | { t: 'gim'; k: string; on: boolean; lane?: number; x?: number }
  | { t: 'bell' } | { t: 'wave'; id: string; lane: number } | { t: 'end'; win: boolean };

export interface BattleStats { deployed: number; lost: number; kills: number; towers: number; recipes: Set<string>; maestro: number; dealt: Record<string, number>; maxFloors: number; falls: number; perfect: boolean; flags: number; used: Record<string, number> }
export type DeployFail = 'cooldown' | 'groove' | 'full' | 'cap' | 'range' | 'gone' | 'over';
