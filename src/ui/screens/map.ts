// Adventure: each region is a line of sheet music, each stage a note on the staff, played over the region's own diorama.
import * as THREE from 'three';
import type { App, Backdrop, Screen } from '../../app';
import { REGIONS, STAGE, STAGES, expectedLevel, stageConfig, stageIndex, type StageDef } from '../../data/stages';
import { cap, cleanDeck, clearedCount, countStars, isOpen, stageCoins, stageSession, totalStars } from '../../meta/profile';
import { buildDiorama, lights } from '../../view/diorama';
import { btn, clear, h, num, t, tr } from '../dom';
import { portrait, svg } from '../icons';
import { cardEl, foeEl, relicSlot, tabPad, topbar } from '../parts';
import { openBand } from './band';
import { goalText } from './battle';
import { launch, openHome, starList } from './flow';

class RegionView implements Backdrop {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 260); private time = 0; private d; private x = 11;
  constructor(region: number, quality: number) { const st = STAGES.find(s => s.region === region && s.lanes === 2 && s.goal.k === 'siege')!, cfg = { ...stageConfig(st, false), deck: [], maestro: [], mods: [] }; this.d = buildDiorama(cfg, Math.min(1, quality)); this.scene.add(this.d.root, this.d.sky); this.scene.fog = new THREE.Fog(this.d.theme.fog, 34, 95); const sun = lights(this.scene, this.d.theme, 20, false); sun.target.position.set(12, 0, 0); }
  update(dt: number) { this.time += dt; this.x = 13 + Math.sin(this.time * 0.09) * 7; this.cam.position.set(this.x, 9.5, 25); this.cam.lookAt(this.x, 1.2, -3); }
  resize(w: number, hh: number) { this.cam.aspect = w / hh; this.cam.setViewOffset(w, hh, w * 0.16, hh * 0.22, w, hh); this.cam.updateProjectionMatrix(); } dispose() { this.d.dispose(); }
}
// Vertical position on the staff for each of the ten notes, a little different tune per region.
const TUNE = [[8, 6, 7, 5, 4, 6, 3, 5, 4, 1], [5, 7, 8, 6, 7, 4, 5, 3, 4, 1], [8, 7, 5, 6, 3, 4, 6, 4, 2, 1], [6, 5, 6, 7, 4, 5, 3, 4, 2, 1], [7, 5, 7, 4, 6, 3, 5, 2, 4, 1], [8, 8, 6, 5, 7, 5, 4, 6, 3, 1], [4, 6, 5, 7, 3, 5, 4, 6, 3, 1], [7, 6, 5, 4, 6, 4, 3, 5, 2, 1]];
export function openMap(app: App, region?: number, sel?: string) {
  const s = app.save, first = STAGES.find(x => !((s.stages[x.id]?.s ?? 0) & 1) && isOpen(s, x)) ?? STAGES[STAGES.length - 1]; let reg = region ?? first.region, cur = sel ? STAGE[sel] : first.region === reg ? first : STAGES.find(x => x.region === reg)!, hard = false, bg: RegionView | null = null; const root = h('div', { class: 'screen' });
  const open = (r: number) => isOpen(s, STAGE[`${r}-1`]), items = REGIONS.map((g): [string, () => void, boolean?] => [tr(g.name), () => { if (!open(g.id)) return; reg = g.id; cur = STAGES.find(x => x.region === reg && isOpen(s, x, hard) && !((s.stages[x.id]?.[hard ? 'h' : 's'] ?? 0) & 1)) ?? STAGES.find(x => x.region === reg)!; load(); paint(); }, !open(g.id)]);
  function load() { const nb = new RegionView(reg, s.settings.quality); nb.resize(app.w, app.h); bg?.dispose(); bg = nb; scr.bg = nb; app.audio.music.play(reg); app.audio.music.mix({ string: 0.6, key: 0.7, drum: 0.3 }); }
  function node(st: StageDef, i: number) { const rec = s.stages[st.id], bits = (hard ? rec?.h : rec?.s) ?? 0, op = isOpen(s, st, hard), x = 7 + i * 9.55, y = 5.5 + TUNE[reg - 1][i] * 1.4; return h('button', { class: `node${bits & 1 ? ' done' : ''}${st.boss ? ' boss' : ''}${cur === st ? ' sel' : ''}${op ? '' : ' locked'}${st === first && !hard ? ' next' : ''}`, style: `left:${x}%;top:${y}rem`, aria: `${st.id} ${tr(st.name)}`, data: { stage: st.id }, sound: 'page', click: () => { if (cur === st && op) go(); else { cur = st; paint(); } } }, h('span', { class: 'head' }, h('i', null, st.n)), op ? h('span', { class: 'st' }, [1, 2, 4].map(b => svg('star', bits & b ? 'y' : ''))) : null, st.pet && !s.pets[st.pet] && op ? h('span', { class: 'pet' }, portrait(st.pet, 0, 'shade')) : null); }
  const go = () => { if (!isOpen(s, cur, hard)) return; launch(app, stageSession(s, cur.id, hard)); };
  function paint() {
    const g = REGIONS[reg - 1], mine = STAGES.filter(x => x.region === reg), rec = s.stages[cur.id], op = isOpen(s, cur, hard), deck = cleanDeck(s), i = stageIndex(cur), lv = Math.round(deck.cards.reduce((a, c) => a + s.pets[c].lv, 0) / Math.max(1, deck.cards.length)), rl = Math.min(cap(s), expectedLevel(i) + (hard ? 14 : 0)), hardOpen = mine.some(x => isOpen(s, x, true)), had = (hard ? rec?.h : rec?.s) ?? 0;
    clear(root).append(topbar(app, t('모험', 'Adventure'), () => openHome(app), [], ['star', 'coin'], totalStars(s)),
      h('div', { class: 'regions' }, REGIONS.map((r, k) => h('button', { class: `region${r.id === reg ? ' on' : ''}${open(r.id) ? '' : ' locked off'}`, sound: 'page', click: items[k][1] }, open(r.id) ? tr(r.name) : svg('lock'), h('small', null, open(r.id) ? `${STAGES.filter(x => x.region === r.id).reduce((a, x) => a + countStars(s.stages[x.id]?.s ?? 0) + countStars(s.stages[x.id]?.h ?? 0), 0)}/${hardOpen ? 60 : 30}` : '')))),
      h('div', { class: 'sheet' }, h('div', { style: 'padding:.8rem 1.1rem;display:flex;gap:1rem;align-items:baseline;position:relative;z-index:3;pointer-events:none' }, h('h2', null, tr(g.name)), h('span', { class: 'dim grow' }, tr(g.sub)), hardOpen ? h('div', { class: 'row', style: 'gap:.3rem;pointer-events:auto' }, btn(t('보통', 'Normal'), () => { hard = false; paint(); }, 'sm ' + (hard ? 'ghost' : 'on')), btn(t('어려운 편곡', 'Hard'), () => { hard = true; paint(); }, 'sm ' + (hard ? 'red' : 'ghost'))) : null), h('div', { class: 'lines' }), mine.map(node), h('div', { style: 'position:absolute;left:1.1rem;right:1.1rem;bottom:.7rem', class: 'row small' }, svg('bang', 's-string'), tr(g.gim))),
      h('div', { class: 'side panel' }, h('header', null, h('h2', null, `${cur.id} ${tr(cur.name)}`)), h('div', { class: 'in col', style: 'gap:.7rem' }, h('div', { class: 'd' }, goalText(cur.goal.k === 'escort' ? { k: 'escort', hp: 1 } : cur.goal)), h('div', { class: 'small dim' }, t(`길 ${cur.lanes}개`, `${cur.lanes} lane${cur.lanes > 1 ? 's' : ''}`), ' ', t('권장 레벨 ', 'Suggested level '), h('b', { class: lv + 2 < rl ? 'bad' : 'good' }, rl), t(` (우리 평균 ${lv})`, ` (yours: ${lv})`)),
        h('div', { class: 'foes' }, [...cur.foes, ...(cur.boss ? [cur.boss] : [])].map(f => foeEl(f, !!s.foes[f] || i <= clearedCount(s)))), starList(app, cur.id, had), h('div', { class: 'row small' }, h('span', null, t('보상 ', 'Reward ')), svg('coin', 'c-coin'), num(stageCoins(i) * (hard ? 1.8 : 1) * (had & 1 ? 0.45 : 1)), !(had & 1) && (cur.n === 5 || cur.n === 10) ? [svg('bag'), t('유물 선택', 'Relic choice')] : null, cur.pet && !s.pets[cur.pet] ? h('b', { class: 'good' }, t('새 단원!', 'New member!')) : null),
        h('div', { class: 'grow' }), h('div', { class: 'kv', style: 'align-items:center' }, h('h3', null, t('우리 악단', 'Our band')), btn(t('바꾸기', 'Edit'), () => openBand(app), 'sm ghost')), h('div', { class: 'row tiny', style: 'gap:.25rem;flex-wrap:wrap' }, deck.cards.map(c => cardEl(s, c, { mini: true, lv: false, click: () => openBand(app, c) })), deck.relics.map(r => relicSlot(r)))),
        h('div', { style: 'padding:.2rem 1rem 1.1rem' }, btn(op ? hard ? t('어려운 편곡으로 공연', 'Play hard') : t('공연 시작', 'Play') : t('앞 무대를 먼저 깨 주세요', 'Clear the previous stage first'), go, 'big first wide ' + (op ? hard ? 'red' : 'primary' : 'off')))));
  }
  const scr: Screen = { el: root, back: () => openHome(app), shown: () => paint(), pad: tabPad(items, () => reg - 1), dispose: () => bg?.dispose() }; load(); app.go(scr);
}
