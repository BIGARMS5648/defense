// Pieces shared by several screens: cards, tooltips, role text, currency bar, panels.
import type { App, Screen } from '../app';
import { describe, describeMod, STAT, TAG } from '../data/describe';
import { FOES } from '../data/foes';
import { PETS, SECTION_NAME } from '../data/pets';
import { RECIPE, RECIPES } from '../data/recipes';
import { ENCORE, RELIC, type RelicDef } from '../data/relics';
import { cardOf } from '../meta/profile';
import type { Save } from '../meta/save';
import { findRecipe, makeCard } from '../sim/battle';
import { RULES, type Attack, type Eff } from '../sim/types';
import { gp, attachTip, btn, getLang, h, num, t, tr } from './dom';
import { model, portrait, sectIcon, svg } from './icons';

export const ROLE = { legs: () => t('다리', 'Legs'), waist: () => t('허리', 'Waist'), head: () => t('머리', 'Head') };
export const roleAt = (i: number, n: number): 'legs' | 'waist' | 'head' => i === 0 ? 'legs' : i === n - 1 ? 'head' : 'waist';
export const effs = (e: Eff[]) => e.map(x => describe(x, getLang()));
export const list = (e: string[]) => h('ul', null, e.map(x => h('li', null, x)));
export const attackLine = (a?: Attack) => a ? `${a.kind === 'melee' ? t('근접', 'Melee') : a.kind === 'shot' ? t('원거리', 'Ranged') : a.kind === 'lob' ? t('투척', 'Lobbed') : t('관통파', 'Piercing wave')}${a.aoe ? t(', 범위', ', area') : ''}` : t('공격 안 함', 'No attack');
export const petCard = (s: Save, id: string) => makeCard(cardOf(s, id), PETS[id], [], RULES);
export const petName = (id: string, evo = 0) => tr(evo ? PETS[id].evos[evo - 1].name : PETS[id].name);
export function petTip(s: Save, id: string) {
  const c = petCard(s, id), p = s.pets[id], row = (k: 'legs' | 'waist' | 'head') => [h('b', null, ROLE[k]()), h('span', null, effs(c[k]).join(', '))];
  return [h('h3', null, petName(id, p?.evo)), h('div', { class: 'dim' }, tr(SECTION_NAME[PETS[id].sect]), '  Lv.', p?.lv ?? 1, ' ', attackLine(c.attack)), h('div', null, t('공격', 'Attack'), ' ', num(c.atk), ' ', t('체력', 'Health'), ' ', num(c.hp), ' ', t('사거리', 'Range'), ' ', c.attack?.range ?? 0), h('div', { class: 'role' }, row('legs'), row('waist'), row('head')), c.always.length ? h('div', { class: 'dim', style: 'margin-top:.3rem' }, t('언제나: ', 'Always: '), effs(c.always).join(', ')) : null];
}
export function cardEl(s: Save, id: string, o: { mini?: boolean; click?: () => void; sel?: boolean; locked?: boolean; lv?: boolean; key?: string } = {}) {
  const c = petCard(s, id), p = s.pets[id], e = h('button', { class: `card bg-${PETS[id].sect}${o.mini ? ' mini' : ''}${o.sel ? ' sel' : ''}${o.locked ? ' locked' : ''}`, aria: petName(id, p?.evo), data: { pet: id }, click: () => o.click?.() }, h('div', { class: 'pic' }, portrait(id, p?.evo ?? 0)), sectIcon(PETS[id].sect, 'sct'), o.lv !== false && p ? h('span', { class: 'lv' }, 'Lv.' + p.lv) : null, h('span', { class: 'cost' }, o.locked ? '?' : c.cost));
  if (!o.locked) attachTip(e, () => petTip(s, id)); return e;
}
export const starsEl = (bits: number, cls = '') => h('span', { class: 'row ' + cls, style: 'gap:.1rem' }, [1, 2, 4].map(b => svg('star', bits & b ? 'y' : '')));
export function purse(s: Save, which: ('coin' | 'score' | 'note' | 'star')[] = ['coin', 'score', 'note'], stars = 0) {
  const v = { coin: s.coins, score: s.scores, note: s.notes, star: stars }, name = { coin: t('코인: 레벨 올리기와 마을 건물에 써요.', 'Coins: spend on levels and town buildings.'), score: t('악보: 별을 따면 나와요. 진화와 각성에 써요.', 'Scores: earned with stars. Spend on evolutions and awakenings.'), note: t('빛나는 음표: 처음 깨기, 합주 발견, 업적으로 얻어요. 지휘 스킬을 배워요.', 'Shining notes: first clears, new combos and achievements. Learn conductor skills.'), star: t('모은 별', 'Stars collected') };
  return h('div', { class: 'purse' }, which.map(k => h('span', { class: 'p', tip: () => name[k] }, svg(k, 'c-' + k), num(v[k]))));
}
export function topbar(app: App, title: string, back: () => void, extra: (Node | null)[] = [], which?: ('coin' | 'score' | 'note' | 'star')[], stars = 0) { return h('div', { class: 'topbar' }, h('button', { class: 'btn sq', aria: t('뒤로', 'Back'), sound: 'back', click: back }, svg('back'), gp('B')), h('h1', null, title), extra, purse(app.save, which, stars)); }
export const relicDef = (id: string): RelicDef => RELIC[id] ?? ENCORE[id];
export const relicText = (id: string) => describeMod(relicDef(id), getLang());
export const relicTip = (id: string) => [h('h3', null, tr(relicDef(id).name)), h('ul', null, relicText(id).map(x => h('li', null, x)))];
export const relicSlot = (id: string, click?: () => void) => h('button', { class: `slot t${relicDef(id).tier}`, aria: tr(relicDef(id).name), click: () => click?.(), tip: () => relicTip(id) }, model(relicDef(id).model));
export function foeTip(id: string) { const f = FOES[id]; if (!f) return null; return [h('h3', null, tr(f.name)), f.tags?.length ? h('div', { class: 'dim' }, f.tags.filter(x => x !== 'swarm').map(x => tr(TAG[x])).join(', ')) : null, f.weak ? h('div', null, t('약점 ', 'Weak to '), sectIcon(f.weak), ' ', tr(SECTION_NAME[f.weak])) : null, f.resist ? h('div', null, t('저항 ', 'Resists '), sectIcon(f.resist), ' ', tr(SECTION_NAME[f.resist])) : null, h('div', { class: 'dim' }, attackLine(f.attack))]; }
export const foeEl = (id: string, seen = true) => { const f = FOES[id]; return h('div', { class: 'foe', tip: () => seen ? foeTip(id) : t('아직 만나지 못한 적', 'Not met yet') }, portrait(id, 0, seen ? '' : 'shade'), seen && f?.weak ? sectIcon(f.weak) : h('span', { class: 'dim' }, '?')); };
/** Best combo for ids listed bottom → top, and whether the player has already found it. */
export function comboOf(s: Save, ids: string[]) { const r = findRecipe(RECIPES, ids); return r ? { r, known: !!s.recipes[r.id] } : null; }
export const recipeText = (id: string) => effs(RECIPE[id].eff);
export const statName = (k: keyof typeof STAT) => tr(STAT[k]);
export function dialog(app: App, title: string, body: (Node | string | null)[], o: { width?: string; actions?: Node[]; close?: () => void; cls?: string } = {}): Screen {
  const close = o.close ?? (() => app.pop()); return { modal: true, back: close, el: h('div', { class: 'screen modal ' + (o.cls ?? '') }, h('div', { class: 'panel', style: `width:${o.width ?? '34rem'}` }, h('header', null, h('h2', null, title)), h('div', { class: 'in' }, body, h('div', { class: 'row mt', style: 'justify-content:flex-end' }, o.actions ?? [btn(t('닫기', 'Close'), close, 'primary first')])))) };
}
/** Tabs that LB/RB or the mouse can switch. */
export function tabs(items: [string, () => void, boolean?][], cur: number) { return h('div', { class: 'tabs' }, items.map(([n, f, off], i) => h('button', { class: `tab${i === cur ? ' on' : ''}${off ? ' off' : ''}`, sound: 'page', click: f }, n))); }
export const tabPad = (items: [string, () => void, boolean?][], cur: () => number) => (b: number) => { if (b !== 4 && b !== 5) return false; const n = items.length, k = (cur() + (b === 4 ? n - 1 : 1)) % n; if (!items[k][2]) items[k][1](); return true; };
