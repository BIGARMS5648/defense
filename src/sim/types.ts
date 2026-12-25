import type { AtkKind, Element, MercDef, Role } from '../data/mercs';
import type { Stats } from '../data/brands';
import type { Affix, BossAct, BossDef, EnemyDef } from '../data/enemies';
import type { StageDef } from '../data/stages';
import type { Op, Skill } from '../data/skills';
import type { WorkId } from '../data/works';

export interface DeckMerc { id: string; lv: number; /** 5레벨과 15레벨 갈림길에서 고른 쪽 (0은 아직 안 고름) */ t5: 0 | 1 | 2; t15: 0 | 1 | 2 }
export interface BrandHave { id: string; lv: number }
/** 원정에서 다음 싸움으로 넘어가는 것들 */
export interface Carry { units: { id: string; star: number; brands: BrandHave[]; grow: number; worth: number; c: number; r: number }[]; relics: string[]; wall: number; gold: number; open: number[]; works: { i: number; id: WorkId; lv: number }[]; grudge: number; drafts: number; levy: number }
/** 한 판을 만드는 데 필요한 모든 것. 그대로 저장했다가 되살릴 수 있도록 값만 담는다. */
export interface BattleConf {
  seed: number; stage: StageDef; deck: DeckMerc[]; commander: string; tactics: string[]; diff: number; abyss: number; rules: string[]; endless?: boolean;
  /** 요새, 지휘관의 기술 나무, 장비가 부대 전체에 주는 값 */ mods?: Op[]; /** 역할마다 장비가 주는 능력치 */ gear?: Partial<Record<Role, Op[]>>;
  wall?: number; gold?: number; cells?: number; grudge?: number; rerolls?: number; atk?: number;
  brands?: string[]; relics?: string[]; works?: WorkId[];
  /** 원정: 몇 웨이브째부터 이어지는가, 무엇을 들고 왔는가 */ from?: number; carry?: Carry; /** 보스 연전: 웨이브마다 나올 군주 */ gauntlet?: string[];
}
export type Aim = 'first' | 'strong' | 'weak' | 'near' | 'support';
export interface Unit {
  uid: number; id: string; def: MercDef; star: number; col: number; row: number; x: number; z: number; brands: BrandHave[];
  lv: number; skill: Skill; ops: Op[]; grow: number; worth: number; hits: number; focusId: number; focusN: number; aim: Aim;
  cd: number; skillT: number; skillCd: number; stun: number; seize: number; mute: number; sick: number; surge: number; swing: number; castAt: number; born: number; from?: { x: number; z: number; at: number };
  s: Stats; atk: number; period: number; range: number; dealt: number; near: number; solo: boolean; /** 왕의 칙령으로 잠시 오른 별 */ lent: number;
}
export interface Enemy {
  id: number; def: EnemyDef; boss?: BossDef; elite: boolean; affix: Affix[]; hp: number; max: number; armor: number; x: number; z: number; lane: number; r: number; size: number;
  speed: number; dmg: number; cd: number; born: number; atWall: boolean; hitAt: number; swing: number; dead: boolean; gold: number; stolen: number;
  burn: number; burnT: number; chill: number; chillT: number; poison: number; poisonT: number; stun: number; vuln: number; vulnT: number; mark: number; markT: number; crack: number; react: number; snare: number; snareT: number;
  shield: number; phase: boolean; burrow: boolean; hidden: boolean; lit: boolean; used: boolean; haste: boolean; cover: boolean; minion: boolean; timer: number;
  act: BossAct | null; actT: number; actN: number; next: number; guard: number; splitAt: number; charge: number; cells: number[]; stunRes: number; fury: boolean; gate: number;
}
/** 길을 막는 우리 편 망자 병사 */
export interface Soldier { id: number; lane: number; x: number; z: number; hp: number; max: number; until: number; born: number; cd: number; atk: number; u: Unit | null; swing: number; dead: boolean }
/** 땅에 남는 기술 */
export interface Zone { id: number; x: number; z: number; r: number; band: boolean; until: number; next: number; born: number; dps: number; mult: number; u: Unit | null; el?: Element; chill: number; vuln: number; fx: string }
export interface Work { id: WorkId; lv: number; site: number; x: number; z: number; cd: number; down: number; at: number; spent: number }
export interface Grave { type: string; x: number; z: number; t: number }
export interface Shot { id: number; kind: AtkKind; x: number; z: number; tx: number; tz: number; target: number; t: number; dur: number; u: Unit; mult: number; el?: Element; splash: number; pierce: number; proc: boolean; skill: Skill | null }
export interface Ev { t: string; x?: number; z?: number; x2?: number; z2?: number; r?: number; n?: number; id?: string; uid?: number; crit?: boolean; el?: string; star?: number; jackpot?: boolean; a?: string[]; cells?: number[]; big?: boolean }
export type Pending = { k: 'brand'; uid: number | null; opts: string[]; lv: number } | { k: 'relic'; opts: string[] } | { k: 'pick'; a: number; b: number; opts: string[]; star: number };
export type Cmd =
  | { k: 'summon' } | { k: 'merge'; a: number; b: number } | { k: 'move'; a: number; c: number; r: number } | { k: 'fire'; a: number } | { k: 'unlock'; c: number; r: number }
  | { k: 'choose'; i: number; o: number; uid?: number } | { k: 'reroll'; i: number } | { k: 'tactic'; i: number; x?: number; z?: number; uid?: number } | { k: 'call' }
  | { k: 'wish'; id: string | null } | { k: 'hold'; v: boolean } | { k: 'aim'; a: number; m: Aim } | { k: 'peel'; a: number }
  | { k: 'build'; i: number; id: WorkId } | { k: 'raise'; i: number } | { k: 'raze'; i: number } | { k: 'levy' };
export interface Odd { id: string; p: number; tag: 'twin' | 'legend' | 'wish' | 'kin' | '' }
