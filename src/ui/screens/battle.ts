import type { App, Screen } from '../../app';
import { COACH, type Coach } from '../../data/coach';
import { FOES } from '../../data/foes';
import { MAESTRO_BY } from '../../data/meta';
import { PETS } from '../../data/pets';
import { RECIPE, RECIPES } from '../../data/recipes';
import { REGIONS, STAGE } from '../../data/stages';
import type { Session } from '../../meta/profile';
import { DT, MAESTRO_SPEC, canDeploy, createBattle, deploy, drain, grooveCap, grooveRate, harmonyOf, levelCost, step, upgradeStage, useMaestro, type Battle } from '../../sim/battle';
import { SECTIONS, type BattleEvent, type DeployFail, type Section, type Stack } from '../../sim/types';
import { BattleView, type Pick } from '../../view/battleView';
import { btn, gp, h, hideTip, isPad, num, t, toast, tr, uiSound } from '../dom';
import { portrait, sectIcon, svg } from '../icons';
import { ROLE, comboOf, dialog, effs, foeTip, petTip, recipeText, roleAt } from '../parts';
import { openSettings } from './settings';

const content = { pets: PETS, foes: FOES, recipes: RECIPES };
const FAIL: Record<DeployFail, () => string> = { cooldown: () => t('아직 쉬는 중이에요', 'Still catching breath'), groove: () => t('흥이 모자라요', 'Not enough groove'), full: () => t('이 탑은 꽉 찼어요', 'This tower is full'), cap: () => t('무대가 꽉 찼어요', 'The stage is full'), range: () => t('너무 멀어서 못 던져요', 'Too far to throw'), gone: () => t('그 자리에는 놓을 수 없어요', "Can't place there"), over: () => '' };
export const goalText = (g: Battle['cfg']['goal']) => g.k === 'siege' ? t('적 본거지를 무너뜨리세요', 'Bring down the enemy base') : g.k === 'survive' && g.t > 9999 ? t('성문이 버티는 동안 계속 공연하세요', 'Play on for as long as the gate stands') : g.k === 'survive' ? t(`${g.t}초 동안 성문을 지키세요`, `Hold the gate for ${g.t} seconds`) : g.k === 'boss' ? t('보스를 쓰러뜨리세요', 'Defeat the boss') : t('공연 수레를 끝까지 데려가세요', 'Escort the show cart to the end');
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const keyName = (c: string) => c.replace(/^Key|^Digit/, '').replace('Space', '␣').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('Enter', '⏎');
type Held = { kind: 'card' | 'skill'; i: number; mode: 'drag' | 'click' | 'keys' };

/** One battle: owns the simulation clock, the HUD and every way of giving orders. `done` runs after the curtain call. */
export function battleScreen(app: App, ses: Session, done: (b: Battle) => void, quit: () => void): Screen & { b: Battle; view: BattleView } {
  const s = app.save, set = s.settings, b = createBattle(ses.cfg, content), au = app.audio;
  const view = new BattleView(b, { quality: set.quality, shake: set.shake, numbers: set.numbers, sound: (n, o) => au.play(n, o) }); view.dist = view.distTo = [18, 18, 21, 26][b.cfg.lanes] ?? 26; au.pan = x => (x - view.camX) / Math.max(8, view.halfWidth());
  let acc = 0, speed = [1, 2, 3].includes(set.speed) ? set.speed : 1, paused = false, ended = false, endT = 0, slowT = 0, slowK = 1, hudT = 0, musT = 0, held: Held | null = null, mx = app.w / 2, my = app.h / 2, sx = 0, sy = 0, down: { x: number; y: number; cam: number; moved: boolean } | null = null, tgt: { lane: number; k: number } = { lane: 0, k: 0 }, cursor = 0, queue: { i: number; to: { lane: number; stack?: number }; until: number } | null = null, coach: { c: Coach; age: number; el: HTMLElement; dep: number } | null = null, lastBase = b.baseHp, dangerT = 0, hoverT = 0; const seenDebut = new Set<string>();
  // ───── HUD elements ─────
  const field = h('div', { class: 'field', style: 'position:absolute;inset:0' }), chip = h('div', { class: 'chip', style: 'display:none' }), danger = h('div', { class: 'danger' }), arrow = h('div', { class: 'arrow', style: 'display:none' }, svg('arrow')); (arrow.firstChild as HTMLElement).style.transform = 'rotate(90deg)';
  const cards = b.cards.map((c, i) => {
    const e = h('button', { class: `card bg-${c.def.sect}`, aria: tr(c.def.name), data: { i: String(i), pet: c.def.id }, tip: () => held || coach ? null : petTip(s, c.def.id) }, h('div', { class: 'pic' }, portrait(c.def.id, c.spec.evo ?? 0)), sectIcon(c.def.sect, 'sct'), h('span', { class: 'key' }, keyName(set.keys['card' + (i + 1)] ?? String(i + 1))), h('div', { class: 'cool', style: 'transform:scaleY(0)' }), h('span', { class: 'cost' }, c.cost)); e.tabIndex = -1;
    e.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); mx = sx = ev.clientX; my = sy = ev.clientY; if (held?.kind === 'card' && held.i === i) { drop(); return; } hold({ kind: 'card', i, mode: 'drag' }); }); return { e, cool: e.querySelector('.cool') as HTMLElement, st: '' };
  });
  const skills = [0, 1, 2].map(i => { const id = b.cfg.maestro[i], m = MAESTRO_BY[id], e = h('button', { class: 'skill' + (m ? '' : ' none'), aria: m ? tr(m.name) : '', data: { skill: String(i) }, tip: () => m ? [h('h3', null, tr(m.name)), tr(m.desc), h('div', { class: 'dim' }, t('지휘봉 게이지 ', 'Baton gauge '), MAESTRO_SPEC[id].cost)] : null }, m ? [svg(m.icon), h('span', { class: 'key' }, keyName(set.keys['skill' + (i + 1)] ?? 'QWE'[i])), gp(['Y', 'LT', 'RT'][i]), h('span', { class: 'n' }, MAESTRO_SPEC[id].cost)] : null); e.tabIndex = -1; e.addEventListener('pointerdown', ev => { if (ev.button || !m) return; ev.preventDefault(); mx = sx = ev.clientX; my = sy = ev.clientY; pickSkill(i, 'drag'); }); return e; });
  const gv = h('span', null, '0'), gc = h('small', null, ''), gm = h('i', null), gr = h('small', { style: 'margin-left:auto' }, ''), upCost = h('span', null, ''), up = btn([svg('groove'), h('span', { class: 'ul' }, t('무대 키우기', 'Grow stage')), upCost, gp('X')], () => doUpgrade(), 'primary up', { tip: () => [h('h3', null, t('무대 키우기', 'Grow the stage')), t('흥이 더 빨리 차고 더 많이 모입니다.', 'Groove fills faster and the cap rises.')] }); up.tabIndex = -1;
  const bm = h('i', null), homeM = h('i', null), foeM = h('i', null), homeN = h('span', null, ''), foeN = h('span', null, ''), map = h('canvas', { width: 640, height: 64 } as never), mc = map.getContext('2d')!, ck = h('span', null, '0:00'), ckl = h('small', null, ''), bossN = h('span', null, ''), bossM = h('i', null), bossBar = h('div', { class: 'bossbar', style: 'display:none' }, bossN, h('div', { class: 'meter' }, bossM)); map.width = 640; map.height = 64;
  const spd = btn(svg('speed'), () => cycleSpeed(), 'sq spd', { title: t('빠르기', 'Speed') }), spdN = h('span', { style: 'font-size:1rem' }, ''); spd.append(spdN); const pauseB = btn(svg('pause'), () => openPause(), 'sq', { title: t('일시정지', 'Pause') }); spd.tabIndex = pauseB.tabIndex = -1;
  const helpA = h('span', null), helpB = h('span', null), help = () => { helpA.replaceChildren(gp('A'), held ? t('여기에 내보내기', 'Send here') : t('고른 동물 들기', 'Pick up')); helpB.replaceChildren(...(held ? [gp('B'), t('내려놓기', 'Put back')] : [gp('LB'), gp('RB'), t('동물 고르기', 'Choose')])); }; help();
  const el = h('div', { class: 'screen hud' }, field, danger,
    h('div', { class: 'top' }, h('div', { class: 'row' }, pauseB, spd), h('div', { class: 'track' }, h('div', { class: 'basebar home' }, t('브레멘 성문 ', 'Bremen gate '), homeN, h('div', { class: 'meter' }, homeM)), map, h('div', { class: 'basebar away' }, foeN, h('div', { class: 'meter' }, foeM))), h('div', { class: 'clock' }, ck, ckl)), bossBar,
    h('div', { class: 'bottom' }, h('div', { class: 'groove' }, h('div', { class: 'v' }, gv, gc, gr), h('div', { class: 'meter' }, gm), up), h('div', { class: 'cards' }, cards.map(c => c.e)), h('div', { class: 'skills' }, h('div', { class: 'meter', style: 'margin-top:.1rem' }, bm), h('div', { class: 'set' }, skills))), h('div', { class: 'padhelp' }, helpA, helpB), chip, arrow);
  /** What the right-hand bar tracks depends on the goal: a base, the cart's road, the clock or the boss. */
  function foeGoal(boss?: { hp: number; c: { max: number } }): [number, string] {
    const g = b.cfg.goal; if (b.cfg.endless) return [1, t('끝없는 행렬', 'Endless parade')];
    if (g.k === 'escort') { const cart = b.stacks.find(x => x.cart), k = cart ? cart.x / b.cfg.len : 0; return [k, t('수레가 온 길 ', 'Cart on its way ') + Math.round(Math.max(0, Math.min(1, k)) * 100) + '%']; }
    if (g.k === 'survive') { const k = Math.max(0, 1 - b.t / g.t); return [k, t('남은 공연 ', 'Show left ') + Math.round(k * 100) + '%']; }
    if (g.k === 'boss') return boss ? [boss.hp / boss.c.max, t('보스 ', 'Boss ') + Math.ceil(boss.hp / boss.c.max * 100) + '%'] : [1, t('보스가 오고 있어요', 'The boss is coming')];
    return [b.enemyHp / b.enemyMax, t('적 본거지 ', 'Enemy base ') + num(Math.max(0, b.enemyHp))];
  }
  const banner = (msg: string, cls = '', sub = '') => { el.querySelectorAll('.banner').forEach(x => x.remove()); const e = h('div', { class: 'banner ' + cls }, h('span', null, msg), sub ? h('small', null, sub) : null); el.append(e); setTimeout(() => e.remove(), 1950); };

  // ───── orders ─────
  function hold(x: Held) { hideTip(); held = x; uiSound('pickup'); if (x.mode === 'keys') autoTarget(); paint(); }
  function drop() { held = null; view.preview(null); view.previewLane(null); chip.style.display = 'none'; paint(); }
  function paint() { cards.forEach((c, i) => c.e.classList.toggle('sel', held?.kind === 'card' && held.i === i || (!held && isPad() && cursor === i))); skills.forEach((c, i) => c.classList.toggle('sel', held?.kind === 'skill' && held.i === i)); help(); }
  const own = (lane: number) => b.stacks.filter(x => x.team === 0 && x.lane === lane && (x.cart ? held?.kind === 'card' : true)).sort((p, q) => p.x - q.x);
  const choices = (lane: number): (Stack | null)[] => held?.kind === 'card' ? [null, ...own(lane).filter(x => { const r = canDeploy(b, held!.i, x.id); return r !== 'full' && r !== 'range' && r !== 'gone'; })] : MAESTRO_SPEC[b.cfg.maestro[held?.i ?? 0]]?.target === 'stack' ? own(lane).filter(x => !x.cart) : [null];
  function autoTarget() { const threat = [...Array(b.cfg.lanes).keys()].map(l => b.stacks.filter(x => x.team === 1 && x.lane === l).reduce((a, x) => a + (b.cfg.len - x.x) * x.units.length, 0) - own(l).reduce((a, x) => a + x.units.length * 9, 0)); if (tgt.lane >= b.cfg.lanes || held?.kind === 'skill' || b.stats.deployed < 1) tgt.lane = threat.indexOf(Math.max(...threat)); const c = choices(tgt.lane); tgt.k = Math.min(Math.max(0, c.length - 1), Math.max(0, tgt.k)); }
  function moveTarget(dl: number, dk: number) { if (!held) return; if (held.mode !== 'keys') { held.mode = 'keys'; autoTarget(); } tgt.lane = (tgt.lane + dl + b.cfg.lanes) % b.cfg.lanes; const n = Math.max(1, choices(tgt.lane).length); tgt.k = dl ? Math.min(tgt.k, n - 1) : (tgt.k + dk + n) % n; uiSound('hover'); }
  function aim(): Pick | null {
    if (!held) return null; const kind = held.kind === 'card' ? 'deploy' : MAESTRO_SPEC[b.cfg.maestro[held.i]].target as 'stack' | 'lane';
    if (held.mode === 'keys') { const c = choices(tgt.lane), x = c[Math.min(tgt.k, c.length - 1)]; if (held.kind === 'skill' && kind === 'stack' && !x) return null; return { lane: tgt.lane, x: x ? x.x : 1, stack: x?.id }; }
    if (my > app.h * 0.8 || my < app.h * 0.1) return null; const p = view.pick(mx, my, app.w, app.h, kind); if (kind === 'stack' && p?.stack === undefined) return null; return p;
  }
  function order(keep = false) {
    if (!held || ended) return; const p = aim(); if (!p) { drop(); return; }
    if (held.kind === 'skill') { if (cast(held.i, p)) drop(); else uiSound('deny'); return; }
    const i = held.i, r = canDeploy(b, i, p.stack); if (r === 'ok') { deploy(b, i, { lane: p.lane, stack: p.stack }); queue = null; } else if (r === 'groove' && b.groove + grooveRate(b) * 3 >= b.cards[i].cost || r === 'cooldown' && b.cards[i].cd < 3) { queue = { i, to: { lane: p.lane, stack: p.stack }, until: b.t + 4 }; uiSound('hover'); toast(t('준비되는 대로 내보낼게요', 'Queued. Going out as soon as possible')); } else { uiSound('deny'); toast(FAIL[r](), 'red'); if (r !== 'full' && r !== 'range') return; }
    if (!keep) drop();
  }
  function cast(i: number, p: { lane: number; stack?: number }) { const ok = useMaestro(b, i, p); if (!ok) toast(b.gauge < MAESTRO_SPEC[b.cfg.maestro[i]].cost ? t('지휘봉 게이지가 모자라요', 'The baton is not charged yet') : t('지금은 쓸 수 없어요', "Can't use that right now"), 'red'); return ok; }
  function pickSkill(i: number, mode: Held['mode']) { const id = b.cfg.maestro[i]; if (!id || ended) return; if (b.gauge < MAESTRO_SPEC[id].cost) { uiSound('deny'); cast(i, { lane: 0 }); return; } if (MAESTRO_SPEC[id].target === 'none') { cast(i, { lane: 0 }); return; } if (held?.kind === 'skill' && held.i === i) { if (mode === 'keys') order(); else drop(); return; } hold({ kind: 'skill', i, mode }); }
  function pickCard(i: number) { if (!b.cards[i] || ended) return; if (held?.kind === 'card' && held.i === i) { held.mode === 'keys' ? order() : (held.mode = 'keys', autoTarget()); return; } cursor = i; hold({ kind: 'card', i, mode: 'keys' }); }
  function doUpgrade() { if (!upgradeStage(b)) { uiSound('deny'); if (b.lv < b.rules.levels) toast(FAIL.groove(), 'red'); } }
  function cycleSpeed() { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; set.speed = speed; app.touch(); }

  // ───── pointer ─────
  const move = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; if (held?.mode === 'keys' && Math.hypot(e.movementX, e.movementY) > 2) held.mode = 'click'; if (down) { const dx = e.clientX - down.x; if (Math.abs(dx) > 6) down.moved = true; if (down.moved) view.pan(-(e.movementX / app.w) * view.halfWidth() * 2); } };
  const upEv = (e: PointerEvent) => { mx = e.clientX; my = e.clientY; if (held?.mode === 'drag') { if (Math.hypot(mx - sx, my - sy) > 16 && my < app.h * 0.8) order(); else if (Math.hypot(mx - sx, my - sy) > 16) drop(); else held.mode = 'click'; } down = null; };
  const wheel = (e: WheelEvent) => { view.zoom(e.deltaY > 0 ? 1.08 : 0.93); };
  field.addEventListener('pointerdown', e => { hideTip(); if (e.button === 2) { drop(); return; } mx = e.clientX; my = e.clientY; if (held) order(e.shiftKey); else down = { x: mx, y: my, cam: view.camX, moved: false }; });
  field.addEventListener('dblclick', () => { view.follow = true; }); addEventListener('pointermove', move); addEventListener('pointerup', upEv); field.addEventListener('wheel', wheel, { passive: true });
  map.addEventListener('pointerdown', e => { const go = (x: number) => { const r = map.getBoundingClientRect(); view.follow = false; view.camTo = (x - r.left) / r.width * b.cfg.len; }; go(e.clientX); map.setPointerCapture(e.pointerId); map.onpointermove = v => go(v.clientX); map.onpointerup = () => { map.onpointermove = null; }; }); map.addEventListener('dblclick', () => { view.follow = true; });

  // ───── pause ─────
  function openPause() {
    if (ended || app.top !== scr) return; drop(); paused = true; au.play('open'); const resume = () => { paused = false; acc = 0; app.pop(); }, st = ses.kind === 'stage' ? STAGE[ses.stage] : null, known = RECIPES.filter(r => s.recipes[r.id] && r.need.every(n => b.cards.some(c => c.def.id === n)));
    app.push({ ...dialog(app, st ? `${st.id} ${tr(st.name)}` : t('잠시 쉬는 시간', 'Intermission'), [
      h('p', null, goalText(b.cfg.goal)), st ? h('p', { class: 'dim small' }, tr(REGIONS[st.region - 1].gim)) : null,
      known.length ? h('div', { class: 'mt' }, h('h3', null, t('지금 악단으로 할 수 있는 합주', 'Combos this band can play')), h('div', { class: 'col mt', style: 'max-height:15rem;overflow:auto;gap:.35rem' }, known.map(r => h('div', { class: 'item', style: 'padding:.35rem .6rem' }, h('div', { class: 'row', style: 'gap:.1rem' }, r.need.map(n => h('div', { style: 'width:2.5rem;height:2.5rem' }, portrait(n)))), h('div', { class: 'grow' }, h('b', null, tr(r.name)), h('div', { class: 'small dim' }, recipeText(r.id).join(', '))))))) : null,
    ], { width: '38rem', close: resume, actions: [btn(t('그만두기', 'Give up'), () => app.ask(t('공연을 그만둘까요?', 'Leave the show?'), ses.kind === 'tour' ? t('순회공연에서는 이번 무대가 패배로 처리됩니다.', 'On tour this counts as a lost show.') : ses.kind === 'endless' ? t('지금까지의 기록으로 끝납니다.', 'Your time so far will be recorded.') : t('이번 전투의 보상은 받을 수 없습니다.', 'You will get no rewards for this battle.'), t('그만두기', 'Give up'), () => { app.pop(); quit(); }, true), 'ghost'), btn(t('설정', 'Settings'), () => openSettings(app, true), ''), btn(t('이어서 하기', 'Resume'), resume, 'primary first')] }) });
  }
  const vis = () => { if (document.hidden) openPause(); }; document.addEventListener('visibilitychange', vis);

  // ───── tutorial ─────
  function tickCoach(dt: number) {
    if (coach) { coach.age += dt; if (coach.c.done(b, coach.age) || ended) { coach.el.remove(); arrow.style.display = 'none'; if (!s.seen.includes('c-' + coach.c.id)) s.seen.push('c-' + coach.c.id); app.touch(); coach = null; } else place(); return; }
    if (ended) return; const c = COACH.find(c => (!c.stage || (ses.kind === 'stage' && ses.stage === c.stage)) && !s.seen.includes('c-' + c.id) && c.when(b)); if (!c) return;
    const e = h('div', { class: 'coach', style: c.at ? '' : 'left:1.2rem;top:6rem' }, portrait(c.who), h('div', null, tr(c.text))); hideTip(); el.append(e); coach = { c, age: 0, el: e, dep: b.stats.deployed }; uiSound('open'); place();
  }
  function place() {
    if (!coach) return; const at = coach.c.at; coach.el.style.visibility = held ? 'hidden' : ''; const r = coach.el.getBoundingClientRect(); if (!at) return; let x: number, y: number;
    if (at === 'stack') { const st = b.stacks.find(q => q.team === 0 && !q.cart && q.units.length < b.rules.stackMax); if (!st) { arrow.style.display = 'none'; return; } const p = view.project(st.x, view.topOf(st.id) + 1.1, view.z(st.lane), app.w, app.h); x = p.x; y = p.y; } else { const q = el.querySelector(at)!.getBoundingClientRect(); x = q.left + q.width / 2; y = q.top; }
    if (held && at !== 'stack') { arrow.style.display = 'none'; return; } arrow.style.display = ''; const a = arrow.offsetWidth; arrow.style.left = x - a / 2 + 'px'; arrow.style.top = y - a * 1.35 + 'px'; coach.el.style.left = Math.max(12, Math.min(app.w - r.width - 12, x - r.width / 2)) + 'px'; coach.el.style.top = Math.max(app.h * 0.12, y - a * 1.6 - r.height) + 'px';
  }

  // ───── events from the simulation ─────
  function onEvents(evs: BattleEvent[]) {
    for (const e of evs) {
      if (e.t === 'recipe') { const fresh = !s.recipes[e.id] && !seenDebut.has(e.id); if (fresh) { seenDebut.add(e.id); banner(tr(RECIPE[e.id].name), 'gold', t('새 합주 발견! ', 'New combo! ') + recipeText(e.id).join(', ')); slowK = 0.35; slowT = 0.7; } else toast('♪ ' + tr(RECIPE[e.id].name), 'gold'); }
      else if (e.t === 'bell') banner(t('성문 종이 울린다!', 'The gate bell rings!'), 'gold', t('적이 모두 물러납니다. 지금 다시 쌓으세요!', 'Every foe is thrown back. Rebuild now!'));
      else if (e.t === 'boss') banner(tr(FOES[e.def].name), '', t('조용히 하라는 그림자가 다가옵니다', 'A hush falls over the road'));
      else if (e.t === 'wave' && !s.foes[e.id] && !seenDebut.has(e.id) && FOES[e.id] && !FOES[e.id].tags?.includes('boss')) { seenDebut.add(e.id); if (b.t > 1 || b.tick > 4) debut(e.id); }
      else if (e.t === 'death' && e.boss) { slowK = 0.18; slowT = 1.1; } else if (e.t === 'gim' && e.on && (e.k === 'tide' || e.k === 'blizzard')) toast(e.k === 'tide' ? t('밀물이 들어와요', 'The tide is coming in') : t('눈보라! 3층으로 붙으세요', 'Blizzard! Huddle in towers of three'));
      else if (e.t === 'level') au.play('levelup'); else if (e.t === 'flag') toast(e.owner === 0 ? t('무대를 차지했어요', 'We took the stage') : t('무대를 빼앗겼어요', 'We lost a stage'), e.owner === 0 ? '' : 'red');
      else if (e.t === 'end') { ended = true; endT = 0; drop(); hideTip(); chip.style.display = 'none'; el.querySelectorAll('.debut').forEach(x => x.remove()); slowK = 0.3; slowT = 0.9; banner(e.win ? t('앙코르!', 'Encore!') : t('막이 내렸습니다', 'Curtain down'), e.win ? 'gold' : 'navy'); }
    }
  }
  function debut(id: string) { el.querySelectorAll('.debut').forEach(x => x.remove()); const e = h('div', { class: 'coach debut', style: 'right:1.2rem;top:6rem;width:19rem;pointer-events:none' }, portrait(id), h('div', { class: 'small' }, foeTip(id))); el.append(e); setTimeout(() => e.remove(), 6500); }

  // ───── per-frame HUD ─────
  function hint() {
    if (!held) { hoverT = 0; chip.style.display = 'none'; if (ended || isPad() || down || my > app.h * 0.8 || my < app.h * 0.11 || !el.matches(':hover')) return; let best: Stack | null = null, bd = 52; for (const x of b.stacks) { const p = view.project(x.x, view.topOf(x.id) * 0.5, view.z(x.lane), app.w, app.h), d = Math.hypot(p.x - mx, (p.y - my) * 0.7); if (d < bd) { bd = d; best = x; } } if (!best) return; const p = view.project(best.x, view.topOf(best.id) + 1.1, view.z(best.lane), app.w, app.h);
      if (best.team === 1) show(p.x, p.y, foeTip(best.units[0].def.id), 'f' + best.id); else show(p.x, p.y, [best.units.map((u, i) => u.card < 0 ? null : h('div', null, sectIcon(b.cards[u.card].def.sect), ' ', ROLE[roleAt(i, best!.units.length)](), ' ', tr(u.def.name), ' ', Math.ceil(u.hp / u.c.max * 100), '%')).reverse(), best.recipe ? h('div', { class: 'rc' }, '♪ ', tr(RECIPE[best.recipe].name)) : best.harmony ? h('div', { class: 'rc' }, best.harmony === 'unison' ? t('♪ 유니즌', '♪ Unison') : t('♪ 화음', '♪ Chord')) : null], 'o' + best.id + best.units.length + best.units.map(u => Math.ceil(u.hp / u.c.max * 20)).join()); return; }
    const p = aim(); if (held.kind === 'skill') { view.previewLane(p ? p.lane : null, p?.stack); if (p) { const m = MAESTRO_BY[b.cfg.maestro[held.i]], q = at(p); show(q.x, q.y, [h('b', null, tr(m.name)), tr(m.desc)], 's' + held.i); } else chip.style.display = 'none'; return; }
    view.preview(p, held.i); if (!p) { chip.style.display = 'none'; return; } const c = b.cards[held.i], st = p.stack !== undefined ? b.stacks.find(x => x.id === p.stack) : undefined, r = canDeploy(b, held.i, p.stack), q = at(p), bad = r === 'full' || r === 'range' || r === 'cap' || r === 'gone';
    if (bad) { show(q.x, q.y, [h('b', null, FAIL[r]())], 'x' + r, true); return; } const ids = [...(st?.units.filter(u => u.card >= 0).map(u => u.def.id) ?? []), c.def.id], n = ids.length, role = roleAt(n - 1, n), cb = comboOf(s, ids), prev = st ? comboOf(s, ids.slice(0, -1)) : null, hm = harmonyOf(ids.map(i => PETS[i].sect)), wait = r !== 'ok' ? FAIL[r]() : '';
    show(q.x, q.y, [h('b', null, n === 1 ? t('새 탑의 다리', 'Legs of a new tower') : t(`${n}층 ${ROLE[role]()}`, `${ROLE[role]()}, floor ${n}`)), effs(c[role]).map(x => h('div', null, x)), cb && cb.r.id !== prev?.r.id ? h('div', { class: 'rc' }, cb.known ? '♪ ' + tr(cb.r.name) : t('♪ 처음 듣는 합주가 될 것 같아요', '♪ This might be a combo you have never heard')) : null, hm ? h('div', { class: 'rc' }, hm === 'unison' ? t('♪ 유니즌: 공격 +35%', '♪ Unison: attack +35%') : t('♪ 화음: 체력 +20%, 재생', '♪ Chord: health +20%, regen')) : null, wait ? h('div', { style: 'color:#ff9a8a' }, wait) : null], `d${held.i}-${p.stack ?? 'g'}-${n}-${wait}`);
  }
  const at = (p: Pick) => { const st = p.stack !== undefined ? b.stacks.find(x => x.id === p.stack) : undefined; return view.project(st ? st.x : Math.max(1.4, 1), st ? view.topOf(st.id) + 1.5 : 1.9, view.z(p.lane), app.w, app.h); };
  let chipKey = ''; function show(x: number, y: number, body: unknown, key: string, no = false) { if (key !== chipKey || chip.style.display === 'none') { chipKey = key; chip.className = 'chip' + (no ? ' no' : ''); chip.replaceChildren(); const add = (v: unknown): void => { if (Array.isArray(v)) v.forEach(add); else if (v) chip.append(v as Node | string); }; add(body); chip.style.display = ''; } const w = chip.offsetWidth / 2 + 8; chip.style.left = Math.max(w, Math.min(app.w - w, x)) + 'px'; chip.style.top = Math.max(chip.offsetHeight + app.h * 0.11, y) + 'px'; }
  function hud() {
    const cap = grooveCap(b); gv.textContent = String(Math.floor(b.groove)); gc.textContent = '/ ' + cap; gr.textContent = `+${grooveRate(b).toFixed(1)}`; gm.style.transform = `scaleX(${Math.min(1, b.groove / cap)})`; const max = b.lv >= b.rules.levels; upCost.textContent = max ? t('최대', 'Max') : String(levelCost(b)); up.classList.toggle('off', max || b.groove < levelCost(b)); (up.querySelector('.ul') as HTMLElement).textContent = t('무대 ', 'Stage ') + b.lv;
    b.cards.forEach((c, i) => { const o = cards[i], st = c.cd > 0 ? 'cd' : b.groove < c.cost ? 'poor' : 'ok'; o.cool.style.transform = `scaleY(${c.cd > 0 ? c.cd / c.cdMax : 0})`; if (st !== o.st) { o.e.classList.toggle('poor', st === 'poor'); if (st === 'ok' && o.st) { o.e.classList.remove('ready'); void o.e.offsetWidth; o.e.classList.add('ready'); } o.st = st; } });
    bm.style.transform = `scaleX(${b.gauge / 100})`; bm.style.transformOrigin = 'left'; skills.forEach((e, i) => { const id = b.cfg.maestro[i]; if (id) e.classList.toggle('ok', b.gauge >= MAESTRO_SPEC[id].cost); });
    homeM.style.transform = `scaleX(${Math.max(0, b.baseHp / b.baseMax)})`; homeM.style.transformOrigin = 'left'; homeN.textContent = num(Math.max(0, b.baseHp)); const boss = b.stacks.flatMap(x => x.units).find(u => u.def.tags?.includes('boss')); const [fk, fs] = foeGoal(boss); foeM.style.transform = `scaleX(${Math.max(0, Math.min(1, fk))})`; foeN.textContent = fs;
    ck.textContent = b.cfg.goal.k === 'survive' && !b.cfg.endless ? clock(Math.max(0, b.cfg.goal.t - b.t)) : clock(b.t); ckl.textContent = b.cfg.endless ? t('버틴 시간', 'survived') : b.cfg.goal.k === 'survive' ? t('남은 시간', 'left') : b.cfg.goal.k === 'boss' ? t('보스를 쓰러뜨리기', 'beat the boss') : b.cfg.goal.k === 'escort' ? t('수레 지키기', 'guard the cart') : t('본거지 부수기', 'break the base'); spdN.textContent = '×' + speed;
    bossBar.style.display = boss ? '' : 'none'; if (boss) { bossN.textContent = tr(boss.def.name); bossM.style.transform = `scaleX(${Math.max(0, boss.hp / boss.c.max)})`; bossM.style.transformOrigin = 'left'; }
    const w = 640, H = 64, L = b.cfg.len, X = (x: number) => 14 + x / L * (w - 28), Y = (l: number) => H * (l + 0.5) / b.cfg.lanes; mc.clearRect(0, 0, w, H); mc.fillStyle = '#2b567c'; for (let l = 0; l < b.cfg.lanes; l++) mc.fillRect(8, Y(l) - 5, w - 16, 10); const hw = view.halfWidth(); mc.strokeStyle = 'rgba(255,255,255,.75)'; mc.lineWidth = 3; mc.strokeRect(X(Math.max(-0.4, view.camX - hw)), 2, X(Math.min(L + 0.4, view.camX + hw)) - X(Math.max(-0.4, view.camX - hw)), H - 4);
    for (const f of b.flags) { mc.fillStyle = f.owner === 0 ? '#ffc233' : f.owner === 1 ? '#ef5b45' : '#cfe0ea'; mc.fillRect(X(f.x) - 2, Y(f.lane) - 11, 4, 20); mc.beginPath(); mc.moveTo(X(f.x) + 2, Y(f.lane) - 11); mc.lineTo(X(f.x) + 15, Y(f.lane) - 5); mc.lineTo(X(f.x) + 2, Y(f.lane)); mc.fill(); }
    for (const x of b.stacks) { const r = x.team ? Math.min(11, 5 + x.size * 1.8) : 4.5 + x.units.length * 1.6; mc.fillStyle = x.team ? '#ff7a62' : x.cart ? '#fff' : '#7be0b4'; mc.beginPath(); if (x.team) { mc.moveTo(X(x.x) - r, Y(x.lane)); mc.lineTo(X(x.x) + r * 0.8, Y(x.lane) - r); mc.lineTo(X(x.x) + r * 0.8, Y(x.lane) + r); } else mc.arc(X(x.x), Y(x.lane), r, 0, 7); mc.fill(); }
    if (b.baseHp < lastBase - 0.5) { dangerT = 0.5; lastBase = b.baseHp; } danger.style.opacity = String(Math.max(dangerT > 0 ? 0.75 : 0, b.baseHp < b.baseMax * 0.3 && !ended ? 0.4 : 0));
  }
  function mix() { const n: Partial<Record<Section, number>> = {}; for (const x of b.stacks) if (x.team === 0) for (const u of x.units) if (u.card >= 0) { const k = b.cards[u.card].def.sect; n[k] = (n[k] ?? 0) + 1; } const l: Partial<Record<Section, number>> = {}; for (const k of SECTIONS) l[k] = n[k] ? Math.min(1, 0.6 + n[k]! * 0.13) : k === 'drum' ? 0.3 : k === 'string' ? 0.38 : k === 'key' ? 0.12 : 0; au.music.mix(l, b.bossIn ? 1 : b.baseHp < b.baseMax * 0.35 ? 1.4 : 0); }

  const scr: Screen & { b: Battle; view: BattleView } = {
    el, b, view, bg: { scene: view.scene, cam: view.cam, update: dt => view.update(paused || app.top !== scr ? 0 : dt * Math.min(2, Math.max(1, speed * 0.8)) * (slowT > 0 ? slowK : 1), Math.min(1, acc / DT)), resize: (w, hh) => view.resize(w, hh, 0.19) },
    shown() { if (paused && app.top === scr) { paused = false; acc = 0; } app.ren.compile(view.scene, view.cam); },
    frame(dt) {
      const live = app.top === scr && !paused; if (live) {
        tickCoach(dt); const frozen = coach?.c.pause && !ended && b.stats.deployed === coach.dep, slow = held && set.slow && !frozen ? 0.28 : 1; slowT = Math.max(0, slowT - dt); acc += frozen ? 0 : dt * speed * slow * (slowT > 0 ? slowK / speed : 1); let n = 0;
        while (acc >= DT && n++ < 12) { step(b); view.stepped(); acc -= DT; if (queue && !b.over) { if (b.t > queue.until) queue = null; else { const r = canDeploy(b, queue.i, queue.to.stack); if (r === 'ok') { deploy(b, queue.i, queue.to); queue = null; } else if (r !== 'groove' && r !== 'cooldown') queue = null; } } if (b.over && ended) break; } if (n >= 12) acc = 0;
        if (held?.kind === 'card' && held.mode !== 'drag' && b.over) drop(); const evs = drain(b); view.events(evs); onEvents(evs); hint(); if ((hudT -= dt) <= 0) { hudT = 0.05; hud(); } if ((musT -= dt) <= 0) { musT = 0.4; mix(); } dangerT = Math.max(0, dangerT - dt); hoverT += dt; if (ended) { endT += dt; if (endT > 3.1) { endT = -1e9; done(b); } }
      }
    },
    back() { if (held) drop(); else openPause(); },
    key(code) {
      const k = set.keys, hit = Object.keys(k).find(a => k[a] === code); if (code === 'Escape') { if (held) drop(); else openPause(); return true; } if (!hit && code !== 'ArrowLeft' && code !== 'ArrowRight') return code === 'Tab'; if (code === 'ArrowLeft') { held ? moveTarget(0, -1) : view.pan(-4); return true; } if (code === 'ArrowRight') { held ? moveTarget(0, 1) : view.pan(4); return true; }
      if (hit!.startsWith('card')) pickCard(+hit!.slice(4) - 1); else if (hit!.startsWith('skill')) pickSkill(+hit!.slice(5) - 1, 'keys'); else if (hit === 'upgrade') doUpgrade(); else if (hit === 'pause') openPause(); else if (hit === 'speed') cycleSpeed(); else if (hit === 'laneUp') moveTarget(-1, 0); else if (hit === 'laneDown') moveTarget(1, 0); else if (hit === 'confirm') order(); return true;
    },
    pad(p) {
      if (p === 9) openPause(); else if (p === 1) { if (held) drop(); else return true; } else if (p === 0) { if (held) { held.mode = 'keys'; order(); } else pickCard(cursor); } else if (p === 14 || p === 15) { const d = p === 14 ? -1 : 1; if (held) moveTarget(0, d); else { cursor = (cursor + d + b.cards.length) % b.cards.length; uiSound('hover'); } } else if (p === 12 || p === 13) { if (held) moveTarget(p === 12 ? -1 : 1, 0); } else if (p === 4 || p === 5) { const d = p === 4 ? -1 : 1; cursor = (cursor + d + b.cards.length) % b.cards.length; if (held?.kind === 'card') hold({ kind: 'card', i: cursor, mode: 'keys' }); else uiSound('hover'); } else if (p === 2) doUpgrade(); else if (p === 3) pickSkill(0, 'keys'); else if (p === 6) pickSkill(1, 'keys'); else if (p === 7) pickSkill(2, 'keys'); else if (p === 8) cycleSpeed(); else if (p === 11) view.follow = true; paint(); return true;
    },
    axis(x, y, dt) { if (x) view.pan(x * dt * 26); if (y) view.zoom(1 + y * dt * 0.9); },
    dispose() { removeEventListener('pointermove', move); removeEventListener('pointerup', upEv); document.removeEventListener('visibilitychange', vis); hideTip(); view.dispose(); au.pan = () => 0; },
  };
  view.resize(app.w, app.h, 0.19); hud(); au.music.play(b.cfg.region); mix();
  { const st = ses.kind === 'stage' ? STAGE[ses.stage] : null; setTimeout(() => { if (!ended) banner(st ? `${st.id} ${tr(st.name)}` : t('공연 시작', 'Showtime'), 'navy', goalText(b.cfg.goal)); }, 250); } return scr;
}
