import type { L } from '../core/i18n';
import type { Element } from './mercs';

/** 기술 하나의 모양과 값. 특성은 이 값을 바꾸고, 설명 글도 이 값에서 만든다. 그래서 글과 규칙이 어긋나지 않는다. */
export interface Skill {
  /** 누구를 노리는가 */ to: 'near' | 'spin' | 'line' | 'cluster' | 'rain' | 'single' | 'flurry' | 'cut' | 'chain' | 'shots' | 'field' | 'pull' | 'raise' | 'self';
  mult: number; r: number; n: number; times: number; el?: Element; fx: string;
  stun: number; push: number; vuln: number; exec: number; chill: number; boss: number; low: number;
  heal: number; shield: number; burst: number; gold: number; charge: number; adj: number; haste: number; rally: number; dur: number; strip: number; mark: number; blood: number; cleanse: number; kin: number; star: number;
}
export const skill = (to: Skill['to'], fx: string, o: Partial<Skill>): Skill => ({ to, fx, mult: 0, r: 0, n: 1, times: 1, stun: 0, push: 0, vuln: 0, exec: 0, chill: 0, boss: 1, low: 0, heal: 0, shield: 0, burst: 0, gold: 0, charge: 0, adj: 0, haste: 0, rally: 0, dur: 0, strip: 0, mark: 0, blood: 0, cleanse: 0, kin: 0, star: 0, ...o });
export type Op = { k: string; op: '*' | '+'; v: number };
/** 'mult*1.4 s.crit+0.1'처럼 적은 변경 목록을 읽는다. s.가 붙으면 용병의 능력치, 없으면 기술의 값이다. */
export const ops = (t: string): Op[] => t.split(' ').filter(Boolean).map((x) => { const m = /^([a-z.A-Z0-9]+)([*+])(-?[\d.]+)$/.exec(x)!; return { k: m[1], op: m[2] as '*' | '+', v: +m[3] }; });
export function patch(s: Skill, list: Op[]): Skill { const o = { ...s } as unknown as Record<string, number>; for (const x of list) if (!x.k.startsWith('s.')) o[x.k] = x.op === '*' ? o[x.k] * x.v : o[x.k] + x.v; return o as unknown as Skill; }

const pc = (x: number): string => `${Math.round(x * 100)}%`, sg = (x: number): string => (x < 0 ? '-' : '+'), n1 = (x: number): string => String(Math.round(Math.abs(x) * 10) / 10);
/** 바뀌는 값 하나를 말로 */
const WORDS: Record<string, (v: number, op: '*' | '+') => L> = {
  mult: (v, o) => (o === '*' ? [`기술 피해 ${sg(v - 1)}${pc(Math.abs(v - 1))}`, `Skill damage ${sg(v - 1)}${pc(Math.abs(v - 1))}`] : [`기술 피해에 공격력의 ${pc(v)}를 더한다`, `Adds ${pc(v)} of attack to the skill`]),
  r: (v) => [`기술 범위 ${sg(v - 1)}${pc(Math.abs(v - 1))}`, `Skill area ${sg(v - 1)}${pc(Math.abs(v - 1))}`],
  n: (v) => [`기술이 ${n1(v)}번 더 맞는다`, `Skill lands ${n1(v)} more time(s)`], times: (v) => [`기술을 연달아 ${n1(v)}번 더 쓴다`, `Repeats the skill ${n1(v)} more time(s)`],
  stun: (v) => [`기술에 맞은 적이 ${n1(v)}초 더 기절한다`, `Skill stuns for ${n1(v)}s more`], push: (v) => [`기술이 적을 ${n1(v)}칸 더 밀어낸다`, `Skill pushes ${n1(v)} further`],
  vuln: (v) => [`기술에 맞은 적이 받는 피해 +${pc(v)}`, `Skill targets take +${pc(v)} damage`], exec: (v) => [`기술이 체력 ${pc(v)} 아래의 보통 적을 바로 처형한다`, `Skill executes normal foes ${pc(v)} HP lower`],
  chill: (v) => [`기술이 적을 ${pc(v)} 느리게 한다`, `Skill slows by ${pc(v)}`], boss: (v) => [`기술이 군주와 정예에게 주는 피해 +${pc(v)}`, `Skill deals +${pc(v)} to lords and elites`], low: (v) => [`체력이 절반 아래인 적에게 기술 피해 +${pc(v)}`, `Skill deals +${pc(v)} below half HP`],
  heal: (v) => [`기술이 성벽을 ${pc(v)} 회복한다`, `Skill repairs ${pc(v)} of the wall`], shield: (v) => [`기술의 방어막 +${pc(v)}`, `Skill barrier +${pc(v)}`], burst: (v) => [`방어막이 사라질 때 공격력의 ${pc(v)}만큼 터진다`, `Barrier bursts for ${pc(v)} of attack`],
  gold: (v) => [`기술을 쓸 때 금화 +${n1(v)}`, `Skill grants +${n1(v)} gold`], charge: (v) => [`모든 용병의 기술이 ${n1(v)}초 앞당겨진다`, `All skills charge ${n1(v)}s`], adj: (v) => [`맞닿은 용병의 기술이 ${n1(v)}초 더 앞당겨진다`, `Adjacent skills charge ${n1(v)}s more`],
  haste: (v) => [`기술이 모두의 공격 속도를 ${pc(v)} 더 올린다`, `Skill raises everyone's speed ${pc(v)} more`], rally: (v) => [`기술이 모두의 공격력을 ${pc(v)} 더 올린다`, `Skill raises everyone's attack ${pc(v)} more`], dur: (v) => [`기술 효과가 ${n1(v)}초 더 간다`, `Skill lasts ${n1(v)}s longer`],
  strip: () => ['기술이 보호막과 정예의 가호를 벗긴다', 'Skill strips shields and elite wards'], mark: (v) => [`기술에 맞은 적이 금화를 ${pc(v)} 더 준다`, `Skill targets drop ${pc(v)} more gold`], blood: (v) => [`기술의 성벽 대가 ${sg(v)}${pc(Math.abs(v))}`, `Skill wall cost ${sg(v)}${pc(Math.abs(v))}`], cleanse: () => ['기술이 묶이거나 기절한 용병을 풀어 준다', 'Skill frees bound or stunned mercenaries'],
  's.surge': (v) => [`처치하면 3초 동안 공격 속도 +${pc(v)}`, `Killing a foe grants +${pc(v)} speed for 3s`], 's.blast': (v) => [`불타는 적을 처치하면 공격력의 ${pc(v)}만큼 터진다`, `Burning foes burst for ${pc(v)} of attack when slain`],
  kin: (v) => [`망자 한 명마다 ${n1(v)}발을 더 쏜다`, `+${n1(v)} shots per Dead`],
  's.atk': (v) => [`공격력 ${sg(v)}${pc(Math.abs(v))}`, `Attack ${sg(v)}${pc(Math.abs(v))}`], 's.spd': (v) => [`공격 속도 ${sg(v)}${pc(Math.abs(v))}`, `Attack speed ${sg(v)}${pc(Math.abs(v))}`], 's.crit': (v) => [`치명타 확률 +${pc(v)}`, `Crit chance +${pc(v)}`], 's.critDmg': (v) => [`치명타 피해 +${pc(v)}`, `Crit damage +${pc(v)}`], 's.range': (v) => [`사거리 ${sg(v)}${n1(v)}`, `Range ${sg(v)}${n1(v)}`],
  's.cdr': (v) => [`기술 대기 시간 -${pc(v)}`, `Skill cooldown -${pc(v)}`], 's.skill': (v) => [`기술 위력 +${pc(v)}`, `Skill power +${pc(v)}`], 's.area': (v) => [`모든 범위 +${pc(v)}`, `All areas +${pc(v)}`], 's.boss': (v) => [`군주와 정예에게 주는 피해 +${pc(v)}`, `+${pc(v)} damage to lords and elites`], 's.low': (v) => [`체력 40% 아래의 적에게 주는 피해 +${pc(v)}`, `+${pc(v)} damage below 40% HP`], 's.full': (v) => [`체력이 가득 찬 적에게 주는 피해 +${pc(v)}`, `+${pc(v)} damage to full-HP foes`],
  's.twin': (v) => [`${pc(v)} 확률로 한 번 더 공격한다`, `${pc(v)} chance to strike again`], 's.extra': (v) => [`공격이 적 ${n1(v)}명을 더 맞힌다`, `Attacks hit ${n1(v)} more foe(s)`], 's.wide': (v) => [`공격이 반경 ${n1(v)}에 퍼진다`, `Attacks splash in ${n1(v)}`], 's.burn': (v) => [`공격이 피해의 ${pc(v)}만큼 태운다`, `Attacks burn for ${pc(v)}`], 's.chill': (v) => [`공격이 ${pc(v)} 느리게 한다`, `Attacks slow by ${pc(v)}`], 's.shock': (v) => [`${pc(v)} 확률로 번개가 튄다`, `${pc(v)} chance to arc`], 's.poison': (v) => [`공격마다 초당 ${pc(v)}의 독이 쌓인다`, `Attacks stack ${pc(v)} poison per second`],
  's.stun': (v) => [`${pc(v)} 확률로 0.6초 기절시킨다`, `${pc(v)} chance to stun 0.6s`], 's.steal': (v) => [`처치할 때 ${pc(v)} 확률로 금화 +1`, `${pc(v)} chance for +1 gold per kill`], 's.income': (v) => [`웨이브마다 금화 +${n1(v)}`, `+${n1(v)} gold per wave`], 's.exec': (v) => [`체력 ${pc(v)} 아래의 보통 적을 바로 처형한다`, `Executes normal foes below ${pc(v)} HP`], 's.heal': (v) => [`20번 공격할 때마다 성벽 ${n1(v)}% 회복`, `Repairs ${n1(v)}% of the wall every 20 attacks`], 's.focus': (v) => [`같은 적을 때릴 때마다 피해 +${pc(v)}, 최대 10번`, `+${pc(v)} per consecutive hit, up to 10`], 's.pen': (v) => [`갑옷의 ${pc(v)}를 무시한다`, `Ignores ${pc(v)} of armour`], 's.aura': (v) => [`맞닿은 용병의 공격력 +${pc(v)}`, `Adjacent mercenaries gain +${pc(v)} attack`], 's.auraSpd': (v) => [`맞닿은 용병의 공격 속도 +${pc(v)}`, `Adjacent mercenaries gain +${pc(v)} speed`], 's.lone': (v) => [`맞닿은 용병이 없으면 공격력 +${pc(v)}`, `+${pc(v)} attack with nobody adjacent`], 's.front': (v) => [`맨 앞줄에 서면 공격력 +${pc(v)}`, `+${pc(v)} attack in the front row`], 's.wallhp': (v) => [`성벽 최대 체력 +${pc(v)}`, `Wall max HP +${pc(v)}`],
};
export const opText = (o: Op): L => WORDS[o.k](o.v, o.op);
export const opsText = (list: Op[]): L => [list.map((o) => opText(o)[0]).join(', '), list.map((o) => opText(o)[1]).join(', ')];
const EL: Record<Element, L> = { fire: ['화염', 'fire'], ice: ['냉기', 'frost'], volt: ['번개', 'storm'], poison: ['독', 'poison'] };
/** 기술 설명을 값에서 만든다. */
export function skillText(s: Skill): L {
  const ko: string[] = [], en: string[] = [], el = s.el ? EL[s.el] : null, dk = `공격력의 ${pc(s.mult)}만큼 ${el ? `${el[0]} ` : ''}피해`, de = `${pc(s.mult)} ${el ? `${el[1]} ` : ''}damage`, r = n1(s.r), n = Math.round(s.n);
  switch (s.to) {
    case 'near': ko.push(`성문 앞에 붙은 적 모두에게 ${dk}를 준다.`); en.push(`Deals ${de} to every foe near the wall.`); break;
    case 'spin': ko.push(`사거리 안의 모든 적에게 ${dk}를 준다.`); en.push(`Deals ${de} to every foe in range.`); break;
    case 'line': ko.push(`${n > 1 ? `${n}갈래로 ` : ''}일직선을 꿰뚫어 ${dk}를 준다.`); en.push(`Pierces ${n > 1 ? `${n} lines` : 'a line'} for ${de}.`); break;
    case 'cluster': ko.push(`적이 가장 많이 몰린 곳의 반경 ${r}에 ${dk}를 준다.`); en.push(`Deals ${de} in a radius of ${r} at the thickest crowd.`); break;
    case 'rain': ko.push(`사거리 안 ${n}곳에 떨어져 반경 ${r}마다 ${dk}를 준다.`); en.push(`Falls on ${n} spots for ${de} in a radius of ${r}.`); break;
    case 'single': ko.push(`가장 강한 적에게 ${dk}를 준다.`); en.push(`Deals ${de} to the strongest foe.`); break;
    case 'flurry': ko.push(`한 적을 ${n}번 몰아친다. 한 번에 ${dk}.`); en.push(`Strikes one foe ${n} times for ${de} each.`); break;
    case 'cut': ko.push(`전장을 가로지르며 ${n}번 벤다. 한 번에 ${dk}.`); en.push(`Dashes across the field for ${n} cuts of ${de}.`); break;
    case 'chain': ko.push(`번개가 적 ${n}명을 타고 흐르며 ${dk}를 준다.`); en.push(`Lightning leaps across ${n} foes for ${de}.`); break;
    case 'shots': ko.push(`한꺼번에 ${n}발을 쏜다. 한 발에 ${dk}.`); en.push(`Looses ${n} shots at once for ${de} each.`); break;
    case 'field': ko.push(`반경 ${r}에 ${n1(s.dur)}초 동안 남아 초당 ${dk}를 준다.`); en.push(`Leaves a zone of radius ${r} for ${n1(s.dur)}s dealing ${de} per second.`); break;
    case 'pull': ko.push(`반경 ${r} 안의 적을 한곳으로 끌어모으고 ${dk}를 준다.`); en.push(`Drags foes within ${r} together and deals ${de}.`); break;
    case 'raise': ko.push(`길 위에 망자 병사 ${n}명을 ${n1(s.dur)}초 동안 세워 적을 막는다.${s.mult ? ` 맞설 때마다 ${dk}를 준다.` : ''}`); en.push(`Raises ${n} dead soldiers on the road for ${n1(s.dur)}s to block foes${s.mult ? `, each dealing ${de}` : ''}.`); break;
    case 'self': break;
  }
  const add = (c: number | undefined, k: string, e: string): void => { if (c) { ko.push(k); en.push(e); } };
  add(s.push, `${n1(s.push)}칸 밀어낸다.`, `Pushes back ${n1(s.push)}.`); add(s.stun, `${n1(s.stun)}초 기절시킨다.`, `Stuns for ${n1(s.stun)}s.`); add(s.chill, `${pc(s.chill)} 느리게 한다.`, `Slows by ${pc(s.chill)}.`); add(s.vuln, `6초 동안 받는 피해를 ${pc(s.vuln)} 늘린다.`, `Targets take +${pc(s.vuln)} damage for 6s.`);
  add(s.exec, `체력 ${pc(s.exec)} 아래의 보통 적은 바로 처형한다.`, `Executes normal foes below ${pc(s.exec)} HP.`); add(s.boss > 1 ? 1 : 0, `군주와 정예에게는 ${pc(s.boss)}로 들어간다.`, `Deals ${pc(s.boss)} to lords and elites.`); add(s.low, `체력이 절반 아래인 적에게는 ${pc(s.low)} 더 아프다.`, `+${pc(s.low)} below half HP.`); add(s.strip, '보호막을 벗긴다.', 'Strips shields.'); add(s.mark, `맞은 적은 금화를 ${pc(s.mark)} 더 준다.`, `Marked foes drop ${pc(s.mark)} more gold.`);
  add(s.heal, `성벽을 ${pc(s.heal)} 회복한다.`, `Repairs ${pc(s.heal)} of the wall.`); add(s.shield, `성벽 체력의 ${pc(s.shield)}만큼 8초 동안 방어막을 친다.`, `Raises a barrier worth ${pc(s.shield)} of the wall for 8s.`); add(s.burst, `방어막이 사라질 때 공격력의 ${pc(s.burst)}만큼 터진다.`, `The barrier bursts for ${pc(s.burst)} of attack.`); add(s.gold, `금화 ${n1(s.gold)}${s.star ? `(별마다 +${n1(s.star)})` : ''}를 얻는다.`, `Gains ${n1(s.gold)} gold${s.star ? ` (+${n1(s.star)} per star)` : ''}.`);
  add(s.charge, `모든 용병의 기술이 ${n1(s.charge)}초 앞당겨진다.`, `Charges every skill by ${n1(s.charge)}s.`); add(s.adj, `맞닿은 용병의 기술이 ${n1(s.adj)}초 앞당겨진다.`, `Charges adjacent skills by ${n1(s.adj)}s.`); const d = n1(s.to === 'field' || s.to === 'raise' ? 6 : s.dur || 6);
  add(s.haste, `${d}초 동안 모두의 공격 속도 +${pc(s.haste)}.`, `Everyone attacks ${pc(s.haste)} faster for ${d}s.`); add(s.rally, `${d}초 동안 모두의 공격력 +${pc(s.rally)}.`, `Everyone gains +${pc(s.rally)} attack for ${d}s.`); add(s.cleanse, '묶이거나 기절한 용병을 풀어 준다.', 'Frees bound or stunned mercenaries.'); add(s.kin, `진형에 있는 망자 한 명마다 ${n1(s.kin)}발 더 쏜다.`, `+${n1(s.kin)} shot(s) per Dead in the formation.`); add(s.blood, `대가로 성벽 체력 ${pc(s.blood)}를 바친다.`, `Costs ${pc(s.blood)} of the wall.`); if (s.times > 1) { ko.push(`연달아 ${s.times}번 쓴다.`); en.push(`Repeats ${s.times} times.`); }
  return [ko.join(' '), en.join(' ')];
}
export interface Talent { id: string; name: L; ops: Op[]; desc: L }
const T = (id: string, ko: string, en: string, t: string): Talent => { const o = ops(t); return { id, name: [ko, en], ops: o, desc: opsText(o) }; };
/** 갈림길 특성. 용병마다 어울리는 것을 골라 쓴다. */
export const TALENTS: Talent[] = [
  T('edge', '벼린 기술', 'Honed Art', 'mult*1.4'), T('wide', '넓은 손', 'Broad Reach', 'r*1.35 mult*1.08'), T('echo', '메아리', 'Echo', 'times+1 mult*0.68'), T('more', '쏟아지는 분노', 'Outpouring', 'n+3'), T('few', '두 번 더', 'Twice More', 'n+2'), T('drill', '반복 훈련', 'Drilled', 's.cdr+0.22'), T('stagger', '무릎 꿇려라', 'Bring Them Low', 'stun+0.8'), T('shove', '물러서라', 'Give Ground', 'push+1.4 mult*1.12'),
  T('open', '드러난 상처', 'Open Wound', 'vuln+0.18'), T('cull', '솎아내기', 'Culling', 'exec+0.14'), T('slayer', '군주 사냥', 'Lordslayer', 'boss+0.6 s.boss+0.15'), T('finish', '마무리', 'Finisher', 'low+0.6'), T('mend', '돌 위의 기도', 'Prayer on Stone', 'heal+0.025'), T('aegis', '두꺼운 방패', 'Thick Shields', 'shield+0.06'), T('spite', '되갚음', 'Retribution', 'burst+4'), T('purse', '주머니 털기', 'Loose Change', 'gold+2.5'), T('tithe', '걷어들이기', 'Collector', 's.steal+0.45'),
  T('clock', '박자 맞추기', 'Keep Time', 'adj+2'), T('chorus', '합창', 'Chorus', 'charge+1.2'), T('drum', '북소리', 'War Drum', 'haste+0.14'), T('banner', '깃발 아래', 'Under the Banner', 'rally+0.12'), T('linger', '오래 남는 것', 'Lingering', 'dur+2'), T('frost', '언 손', 'Frozen Hands', 'chill+0.35'), T('unmask', '가면 벗기기', 'Unmask', 'strip+1 mult*1.15'), T('bounty', '현상금', 'Bounty', 'mark+0.5'), T('thinblood', '묽은 피', 'Thin Blood', 'blood+-0.01 s.atk+0.12'),
  T('brawn', '굵은 뼈', 'Brawn', 's.atk+0.28'), T('quick', '빠른 손', 'Quick Hands', 's.spd+0.24'), T('keen', '예리한 눈', 'Keen Eye', 's.crit+0.18'), T('cruel', '잔혹', 'Cruelty', 's.critDmg+0.9'), T('far', '먼 눈', 'Long Sight', 's.range+1.2 s.atk+0.1'), T('twin', '겹치기', 'Double Tap', 's.twin+0.24'), T('cleave', '휩쓸기', 'Cleave', 's.area+0.35'), T('spread', '퍼지는 타격', 'Spread', 's.extra+1'), T('sunder', '갑옷 가르기', 'Sunder', 's.pen+0.6 s.atk+0.08'),
  T('ember', '불씨', 'Embers', 's.burn+0.4'), T('rime', '서리', 'Rime', 's.chill+0.24'), T('spark', '방전', 'Discharge', 's.shock+0.35'), T('venom', '맹독', 'Venom', 's.poison+0.05'), T('concuss', '둔기', 'Blunt Force', 's.stun+0.1'), T('hunter', '큰 것부터', 'Big Game', 's.boss+0.4'), T('reap', '낫질', 'Reaping', 's.low+0.45'), T('opener', '첫 타격', 'Opening Blow', 's.full+0.7'), T('execute', '처형인', 'Executioner', 's.exec+0.08'), T('obsess', '집착', 'Obsession', 's.focus+0.1'), T('stitch', '덧대기', 'Patchwork', 's.heal+1.4'),
  T('mentor', '가르치는 자', 'Mentor', 's.aura+0.14'), T('pace', '앞에서 끄는 자', 'Pacesetter', 's.auraSpd+0.12'), T('lone', '홀로 선 자', 'Stand Alone', 's.lone+0.55'), T('van', '선봉', 'Vanguard', 's.front+0.35'), T('rampart', '산 성벽', 'Living Rampart', 's.wallhp+0.07'), T('quarter', '병참', 'Quartermaster', 's.income+6'),
  T('m_power', '숙련: 힘', 'Mastery: Might', 's.atk+0.35 s.skill+0.35'), T('m_speed', '숙련: 속도', 'Mastery: Tempo', 's.spd+0.3 s.cdr+0.15'), T('m_crit', '숙련: 급소', 'Mastery: Precision', 's.crit+0.2 s.critDmg+0.6'), T('m_art', '숙련: 기예', 'Mastery: Craft', 's.skill+0.6 s.cdr+0.12'), T('m_aid', '숙련: 헌신', 'Mastery: Devotion', 's.aura+0.12 s.auraSpd+0.1 s.cdr+0.12'), T('m_wall', '숙련: 성벽', 'Mastery: Bastion', 's.wallhp+0.08 s.atk+0.25 s.stun+0.08'), T('m_kill', '숙련: 살육', 'Mastery: Slaughter', 's.atk+0.25 s.low+0.4 s.boss+0.25'),
];
export const TALENT: Record<string, Talent> = Object.fromEntries(TALENTS.map((t) => [t.id, t]));
