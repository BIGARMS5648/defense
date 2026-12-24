import { fmt, tr } from '../core/i18n';
import { MERC, ORIGINS, ROLES, type MercDef } from '../data/mercs';
import { FUSED, PALJA, paljaVals } from '../data/palja';
import { RELIC, type Rarity } from '../data/relics';
import type { PaljaHave } from '../sim/battle';
import { T, face, h, ic, stars, type Kid } from './dom';

export const ROMAN = ['', 'I', 'II', 'III'];
export const RARE: Record<Rarity, string> = { get common() { return T('흔함', 'Common'); }, get rare() { return T('귀함', 'Rare'); }, get epic() { return T('가보', 'Heirloom'); } };
export const paljaText = (id: string, lv: number): string => fmt(PALJA[id].desc, ...paljaVals(PALJA[id], lv));
export const kindName = (k: MercDef['kind']): string => ({ slash: T('근접', 'Melee'), arrow: T('화살', 'Arrow'), orb: T('마법탄', 'Orb'), bomb: T('투척', 'Lob'), chain: T('번개', 'Chain'), dart: T('투척 단검', 'Darts'), coin: T('동전', 'Coins') })[k];
export function paljaTip(id: string, lv: number): Kid { const d = PALJA[id], f = d.fused ? FUSED.find((x) => x.id === id) : null, pairs = d.fused ? [] : FUSED.filter((x) => x.a === id || x.b === id); return [h('b.tip-h', null, tr(d.name), d.fused ? '' : ` ${ROMAN[lv]}`), h('p', null, paljaText(id, lv)), f ? h('p.dim', null, `${tr(PALJA[f.a].name)} + ${tr(PALJA[f.b].name)}`) : pairs.map((x) => h('p.dim', null, ic(PALJA[x.a === id ? x.b : x.a].icon), ` ${T('짝', 'Pair')}: ${tr(PALJA[x.a === id ? x.b : x.a].name)} → ${tr(x.name)}`))]; }
/** 팔자 부적 조각 */
export function chip(p: PaljaHave, o: { lost?: boolean; name?: boolean; up?: boolean } = {}): HTMLElement { const d = PALJA[p.id]; return h(`span.chip${d.fused ? '.fused' : ''}${o.lost ? '.lost' : ''}${o.up ? '.up' : ''}`, { tip: () => paljaTip(p.id, p.lv) }, ic(d.icon), p.lv > 1 || !d.fused ? h('em', null, d.fused ? `+${p.lv - 1}` : ROMAN[p.lv]) : null, o.name ? h('span', null, tr(d.name)) : null); }
export const emptyChip = (): HTMLElement => h('span.chip.empty');
export const roleTag = (m: MercDef): HTMLElement => h('span.tag', { style: `--c:${ROLES[m.role].color}` }, ic(ROLES[m.role].icon), tr(ROLES[m.role].name));
export const originTag = (m: MercDef): HTMLElement => h('span.tag', { style: `--c:${ORIGINS[m.origin].color}` }, ic(ORIGINS[m.origin].icon), tr(ORIGINS[m.origin].name));
export function mercTip(id: string): Kid { const m = MERC[id]; return [h('b.tip-h', null, tr(m.name)), h('p.tags', null, roleTag(m), originTag(m)), h('p', null, h('b', null, tr(m.skill)), ' ', tr(m.desc))]; }
export function mercFace(id: string, o: { star?: number; cls?: string; tip?: boolean } = {}): HTMLElement { const m = MERC[id]; return h(`span.mf${o.cls ? `.${o.cls}` : ''}${m.legend ? '.legend' : ''}`, { style: `--c:${ROLES[m.role].color}`, tip: o.tip === false ? undefined : () => mercTip(id) }, face(id), o.star ? stars(o.star) : null); }
export function relicTip(id: string): Kid { const r = RELIC[id]; return [h(`b.tip-h.${r.rarity}`, null, tr(r.name)), h('p', null, tr(r.desc))]; }
export const relicIcon = (id: string): HTMLElement => h(`span.relic.${RELIC[id].rarity}`, { tip: () => relicTip(id) }, ic(RELIC[id].icon));
export const key = (k: string): HTMLElement => h('kbd', null, k);
