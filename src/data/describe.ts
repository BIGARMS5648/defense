// Turns effect data into player-facing text so descriptions can never drift from what the battle does.
import { RULES, type Act, type Cond, type Eff, type Flag, type Rules, type Scope, type Stat, type StatusId, type Tag } from '../sim/types';
import { L } from './dsl';
import type { L10n } from '../sim/types';
import { SECTION_NAME } from './pets';
export type Lang = 'ko' | 'en';
export const STAT: Record<Stat, L10n> = { atk: L('공격력', 'attack'), hp: L('체력', 'health'), spd: L('이동 속도', 'move speed'), aspd: L('공격 속도', 'attack speed'), range: L('사거리', 'range'), dr: L('피해 감소', 'damage reduction'), armor: L('방어', 'armor'), crit: L('치명타 확률', 'crit chance'), critDmg: L('치명타 피해', 'crit damage'), leech: L('흡혈', 'lifesteal'), kbres: L('밀림 저항', 'knockback resist'), regen: L('초당 체력 회복', 'health regen per sec'), dodge: L('회피', 'dodge'), thorns: L('반사 피해', 'reflected damage'), bounty: L('처치 보상', 'kill bounty'), sdur: L('상태 이상 지속', 'status duration'), sres: L('상태 이상 저항', 'status resist'), splash: L('주변 피해', 'splash damage') };
export const STATUS: Record<StatusId, L10n> = { slow: L('둔화', 'Slow'), freeze: L('빙결', 'Freeze'), stun: L('기절', 'Stun'), sleep: L('수면', 'Sleep'), burn: L('화상', 'Burn'), poison: L('중독', 'Poison'), weak: L('약화', 'Weaken'), break: L('방어 파괴', 'Break'), haste: L('가속', 'Haste'), rage: L('고양', 'Fervor'), silence: L('침묵', 'Silence'), invuln: L('무적', 'Invulnerable'), mark: L('표식', 'Mark') };
export const TAG: Record<Tag, L10n> = { flying: L('비행', 'flying'), armored: L('중갑', 'armored'), giant: L('거대', 'giant'), undead: L('언데드', 'undead'), machine: L('기계', 'machine'), swarm: L('무리', 'swarm'), beast: L('짐승', 'beast'), sweet: L('디저트', 'dessert'), pirate: L('해적', 'pirate'), alien: L('외계', 'alien'), knight: L('기사', 'knight'), frost: L('서리', 'frost'), boss: L('보스', 'boss'), support: L('지원', 'support'), bomber: L('자폭', 'bomber'), thief: L('도둑', 'thief') };
const FLAG: Record<Flag, L10n> = { antiAir: L('비행 적 공격 가능', 'can hit flying foes'), pierce: L('방어 무시', 'ignores armor'), noWeight: L('위에 쌓아도 느려지지 않음', 'carries others without slowing'), steady: L('넘어지거나 밀리지 않음', 'cannot be toppled or staggered'), cross: L('옆 길의 적도 공격', 'also attacks adjacent lanes'), swim: L('밀물에 느려지지 않음', 'ignores the tide'), unsilence: L('침묵에 걸리지 않음', 'immune to Silence'), cheat: L('쓰러질 피해를 한 번 버팀', 'survives one lethal hit'), revive: L('한 번 되살아남', 'revives once'), sniper: L('체력이 가장 높은 적을 조준', 'targets the healthiest foe'), leap: L('적을 뛰어넘음', 'leaps over foes'), warm: L('빙결과 둔화에 걸리지 않음', 'immune to Freeze and Slow'), surefoot: L('함정과 시럽을 무시', 'ignores traps and syrup'), phase: L('적을 통과', 'phases through foes') };
const SCOPE: Record<Scope, L10n> = { self: L('', ''), stack: L('탑 전체 ', 'Tower: '), lane: L('같은 길 아군 ', 'Allies in lane: '), all: L('모든 아군 ', 'All allies: ') };
const pc = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 1000) / 10}%`, p0 = (v: number) => `${Math.round(v * 1000) / 10}%`, n1 = (v: number) => String(Math.round(v * 10) / 10);
const cond = (c: Cond | undefined, l: Lang) => !c ? '' : c.floors ? (l === 'ko' ? `${c.floors}층 이상일 때 ` : `With ${c.floors}+ floors, `) : c.below !== undefined ? (l === 'ko' ? `체력 ${p0(c.below)} 이하일 때 ` : `Below ${p0(c.below)} health, `) : c.above !== undefined ? (l === 'ko' ? `체력 ${p0(c.above)} 이상일 때 ` : `Above ${p0(c.above)} health, `) : c.solo ? (l === 'ko' ? '혼자일 때 ' : 'While alone, ') : c.sect ? (l === 'ko' ? `탑에 다른 ${SECTION_NAME[c.sect].ko} 동물이 있으면 ` : `With another ${SECTION_NAME[c.sect].en} member, `) : '';
const EVT = { deploy: L('등장할 때', 'On deploy'), join: L('탑에 동료가 올라탈 때', 'When a member joins'), fall: L('와르르 내려앉을 때', 'When the tower drops'), death: L('쓰러질 때', 'On defeat'), kill: L('적을 쓰러뜨릴 때', 'On kill'), hurt: L('맞을 때', 'When hit') };
export function describeAct(a: Act, l: Lang): string {
  const ko = l === 'ko', v = a.v ?? 0, who = a.who ?? (a.a === 'heal' || a.a === 'shield' || a.a === 'cleanse' ? 'stack' : 'foes'), w = ({ self: ['자신', 'self'], stack: ['탑 전체', 'the tower'], lane: ['같은 길 아군', 'allies in lane'], all: ['모든 아군', 'all allies'], foes: ['주변 적', 'nearby foes'], foelane: ['같은 길의 적', 'foes in lane'] } as const)[who][ko ? 0 : 1];
  switch (a.a) {
    case 'heal': return ko ? `${w} 체력 ${p0(v)} 회복` : `heal ${w} for ${p0(v)}`; case 'shield': return ko ? `${w}에 체력 ${p0(v)}만큼 보호막` : `shield ${w} for ${p0(v)} health`;
    case 'groove': return ko ? `흥 ${n1(v)} 획득` : `gain ${n1(v)} groove`; case 'gauge': return ko ? `지휘 게이지 ${n1(v)} 획득` : `gain ${n1(v)} baton gauge`;
    case 'blast': return ko ? `주변 적에게 공격력 ${p0(v)} 피해` : `deal ${p0(v)} attack damage nearby`; case 'kb': return ko ? `${w}을 밀쳐냄` : `push back ${w}`;
    case 'status': return ko ? `${w}에게 ${STATUS[a.st!].ko} ${n1(a.d ?? 2)}초` : `apply ${STATUS[a.st!].en} to ${w} for ${n1(a.d ?? 2)}s`; case 'cleanse': return ko ? `${w}의 상태 이상 해제` : `cleanse ${w}`;
    case 'summon': return ko ? '지원군 호출' : 'call reinforcements'; case 'cool': return ko ? `모든 카드 대기 시간 ${n1(v)}초 감소` : `reduce all card cooldowns by ${n1(v)}s`; case 'basehp': return ko ? `성문 체력 ${p0(v)} 회복` : `repair the gate by ${p0(v)}`;
  }
}
export function describe(e: Eff, l: Lang): string {
  const ko = l === 'ko', sc = 'to' in e && e.to ? SCOPE[e.to][l] : '';
  switch (e.k) {
    case 'stat': return ko ? `${cond(e.if, l)}${sc}${STAT[e.s].ko} ${pc(e.v)}` : `${cond(e.if, l)}${sc}${STAT[e.s].en} ${pc(e.v)}`;
    case 'vs': return ko ? `${sc}${TAG[e.tag].ko} 적에게 피해 ${pc(e.v)}` : `${sc}${pc(e.v)} damage to ${TAG[e.tag].en} foes`;
    case 'flag': return ko ? `${sc}${FLAG[e.f].ko}` : `${sc}${FLAG[e.f].en}`;
    case 'tick': return ko ? `${cond(e.if, l)}${n1(e.every)}초마다 ${describeAct(e.do, l)}` : `${cond(e.if, l)}every ${n1(e.every)}s, ${describeAct(e.do, l)}`;
    case 'on': return ko ? `${EVT[e.ev].ko}${e.p ? ` ${p0(e.p)} 확률로` : ''} ${describeAct(e.do, l)}` : `${EVT[e.ev].en}${e.p ? ` (${p0(e.p)})` : ''}: ${describeAct(e.do, l)}`;
    case 'hit': {
      const o: string[] = []; if (e.st) o.push(ko ? `${STATUS[e.st].ko} ${n1(e.d ?? 2)}초` : `${STATUS[e.st].en} for ${n1(e.d ?? 2)}s`); if (e.kb) o.push(ko ? '밀쳐내기' : 'knock back'); if (e.topple) o.push(ko ? '탑 넘어뜨리기' : 'topple towers'); if (e.chain) o.push(ko ? `옆 적에게 ${p0(e.chain)} 연쇄 피해` : `chain for ${p0(e.chain)} damage`); if (e.coin) o.push(ko ? `흥 ${n1(e.coin)} 훔치기` : `steal ${n1(e.coin)} groove`); if (e.heal) o.push(ko ? '탑 회복' : 'heal the tower');
      return ko ? `${sc}공격 시 ${e.p !== undefined && e.p < 1 ? `${p0(e.p)} 확률로 ` : ''}${o.join(', ')}` : `${sc}attacks ${e.p !== undefined && e.p < 1 ? `have ${p0(e.p)} chance to ` : ''}${o.join(', ')}`;
    }
  }
}
const RULE: Record<keyof Rules, (v: number, ko: boolean) => string> = {
  groove: (v, k) => (k ? '흥 회복량 ' : 'groove gain ') + pc(v - 1), cap: (v, k) => (k ? '흥 최대치 ' : 'groove cap ') + pc(v - 1), start: (v, k) => (k ? `시작 흥 +${v}` : `+${v} starting groove`), cost: (v, k) => (k ? '카드 비용 ' : 'card cost ') + pc(v - 1), cool: (v, k) => (k ? '카드 대기 시간 ' : 'card cooldown ') + pc(v - 1), base: (v, k) => (k ? '성문 체력 ' : 'gate health ') + pc(v - 1),
  stackMax: (v, k) => (k ? `탑 최대 높이 +${v}층` : `+${v} max tower floor`), gauge: (v, k) => (k ? '지휘 게이지 획득 ' : 'baton gauge gain ') + pc(v - 1), throwR: (v, k) => (k ? `탑에 올릴 수 있는 거리 +${p0(v)}` : `+${p0(v)} stacking reach`), maxUnits: (v, k) => (k ? `최대 동물 수 +${v}` : `+${v} max animals`), bounty: (v, k) => (k ? '처치 보상 ' : 'kill bounty ') + pc(v - 1), stage: (v, k) => (k ? '무대 확장 비용 ' : 'stage upgrade cost ') + pc(v - 1), startLv: (v, k) => (k ? `시작 무대 레벨 +${v}` : `+${v} starting stage level`), levels: (v, k) => (k ? `최대 무대 레벨 +${v}` : `+${v} max stage level`),
};
export const describeRules = (r: Partial<Rules>, l: Lang) => (Object.entries(r) as [keyof Rules, number][]).filter(([k]) => k in RULES).map(([k, v]) => RULE[k](v, l === 'ko'));
export function describeMod(m: { eff?: Eff[]; rules?: Partial<Rules>; sect?: keyof typeof SECTION_NAME }, l: Lang): string[] {
  const pre = m.sect ? (l === 'ko' ? `${SECTION_NAME[m.sect].ko} 동물: ` : `${SECTION_NAME[m.sect].en}: `) : ''; return [...describeRules(m.rules ?? {}, l), ...(m.eff ?? []).map(e => pre + describe(e, l))];
}
