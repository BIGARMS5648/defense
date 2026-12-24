import { fmt, num, tr } from '../core/i18n';
import { ACT_NAME, WAVE_TAG } from '../data/words';
import { WEATHER, type WeatherId } from '../data/weather';
import { AFFIX, BOSS, ENEMY } from '../data/enemies';
import { KING } from '../data/kings';
import { MERC, ORIGINS, ROLES, type Origin, type Role } from '../data/mercs';
import { PALJA, fusionOf } from '../data/palja';
import { RELIC } from '../data/relics';
import { GOALS, REGIONS, TILES, buildWave, type WaveDef } from '../data/stages';
import { Battle, COLS, DT, ROWS, SLOT, type Aim, type BattleConf, type Cmd, type Enemy, type Ev, type Pending, type Unit } from '../sim/battle';
import { MODEL } from '../data/mercs';
import { BattleView } from '../view/battleview';
import { audio } from '../audio/audio';
import type { App, Screen } from '../app';
import { goalMet } from '../meta/progress';
import { BUILD } from '../meta/save';
import { RARE, ROMAN, chip, emptyChip, key, kindName, mercFace, originTag, paljaText, relicIcon, roleTag } from './cards';
import { T, add, cls, css, face, fill, h, hideTip, ic, set, stars, tip, toast, type Kid } from './dom';
import { modal, modals, topModal, type Modal } from './modal';
import type { PadKey } from './nav';
import { Guide } from './guide';

export interface BattleOpts { mode: 'stage' | 'endless' | 'daily'; stage: string; hard: number; conf: BattleConf; resume?: { log: [number, Cmd][]; tick: number }; town: Record<string, number>; day?: string }
const AIMS: [Aim, string, string, string][] = [['first', '앞선 놈', 'First', 'sprint'], ['strong', '센 놈', 'Strongest', 'biceps'], ['weak', '약한 놈', 'Weakest', 'sword-wound'], ['near', '가까운 놈', 'Nearest', 'bullseye']];

export class BattleScreen implements Screen {
  readonly root: HTMLElement; readonly b: Battle; readonly view: BattleView; private acc = 0; paused = false; speed: number; private hudT = 0; private saveT = 0; private el: Record<string, HTMLElement> = {}; private done = false; private overT = 0;
  private drag: { uid: number; x: number; y: number; on: boolean; id: number; touch: boolean } | null = null; private over: { c: number; r: number } | null = null; private kingAim = -1; private giveCharm: { i: number; o: number } | null = null;
  private snooze = new Set<Pending>(); private openAt = 0; private choice: { p: Pending; m: Modal } | null = null; private suggestT = 0; private suggestion: [Unit, Unit] | null = null; private cursor: { c: number; r: number } | null = null; private carry = 0; private statsOpen = false; private banner = 0; private enemySel = 0; readonly guide: Guide; private last: Record<string, string> = {}; private off: (() => void)[] = [];
  constructor(readonly app: App, readonly o: BattleOpts) {
    this.b = o.resume ? Battle.replay(o.conf, o.resume.log, o.resume.tick) : new Battle(o.conf); this.b.ev = []; this.speed = app.save.settings.speed; this.view = app.view; this.view.reset(this.b); this.view.numbers = app.save.settings.numbers; this.view.onEvent = (e) => this.event(e); app.g.world.set(o.conf.stage.region); app.g.shot = null; app.g.cut();
    this.root = h('div.battle'); this.build(); this.input(); this.guide = new Guide(this); if (o.resume) this.pause(true); else { const n = o.mode === 'stage' ? ENEMY[o.conf.stage.intro ?? ''] : undefined; if (n && !app.save.seen.includes(`enemy:${n.id}`)) this.say(`${T('새 손님', 'New guest')}: ${tr(n.name)}`, tr(n.note), 'boss', n.id); else this.say(this.title(), o.mode === 'daily' ? T('오늘은 모두 같은 용병으로 겨룬다', 'Same roster for everyone today') : ''); for (const e of o.conf.stage.pool) app.seenRaw(`enemy:${e}`); } audio.music(`region${o.conf.stage.region}`);
  }
  title(): string { return this.o.mode === 'endless' ? T('끝없는 야근', 'Endless Overtime') : this.o.mode === 'daily' ? T('오늘의 운세', "Today's Fortune") : `${this.o.stage} ${tr(this.o.conf.stage.name)}`; }
  static models(c: BattleConf): string[] { const legends = ['hero', 'bone_king', 'chicken', 'deer', 'drake', 'ghost']; const en = c.stage.pool.concat(c.endless ? Object.keys(ENEMY) : []); return [...new Set([...c.deck.map((d) => MODEL[d.id] ?? d.id), ...legends, ...en.map((e) => ENEMY[e].model), ...(c.endless ? REGIONS.map((r) => BOSS[r.boss]) : c.stage.index === 5 ? [BOSS[REGIONS[c.stage.region].boss]] : []).flatMap((x) => [x.model, ENEMY[x.adds].model]), 'p_barrier_half', 'p_column', 'p_pillar', 'p_banner_red', 'p_v_bomb_teamRed', 'king', 'fortune'])]; }

  // ───────── 화면 뼈대
  private build(): void {
    const E = this.el, b = this.b, S = this.app.save;
    const sp = (n: number): HTMLElement => h('button.sp', { onclick: () => { audio.sfx('tick'); this.setSpeed(n); }, 'aria-label': `${n}x` }, `${n}×`);
    E.wallFill = h('i.fill'); E.wallGhost = h('i.ghost'); E.wallShield = h('i.shield'); E.wallNum = h('span.num'); E.sp1 = sp(1); E.sp2 = sp(2); E.sp3 = sp(3); E.waves = h('div.waves'); E.haz = h('button.haz.hide', { tip: () => { const z = this.b.haz; return z ? [h('b.tip-h', null, tr(WEATHER[z.id].name)), h('p', null, tr(WEATHER[z.id].desc))] : []; } }); E.call = h('button.call', { onclick: () => this.call() }); E.bonds = h('div.bonds'); E.relics = h('div.relics'); E.notes = h('div.notes'); E.card = h('div.card.hide'); E.stats = h('div.stats.hide'); E.boss = h('div.bossbar.hide');
    E.wall = h('div.wall', { tip: () => [h('b.tip-h', null, T('성벽', 'The Wall')), h('p', null, T('무너지면 진다. 괴물이 닿으면 깎인다.', 'If it falls, you lose. Monsters chip it on contact.'))] }, h('span.king', null, face('king')), h('div.bar', null, E.wallGhost, E.wallFill, E.wallShield, E.wallNum));
    E.gold = h('span.goldn'); E.cost = h('span.costn'); E.summonWhy = h('small');
    E.summon = h('button.summon', { onclick: () => this.summon(), 'aria-label': T('소환', 'Summon') }, h('span.seal', null, T('소환', 'Summon')), h('span.price', null, ic('two-coins'), E.cost), E.summonWhy, key('Space'));
    E.purse = h('div.purse', { tip: () => [h('b.tip-h', null, T('금화', 'Gold')), h('p', null, T('괴물을 잡거나 웨이브가 끝나면 들어온다. 소환과 칸 열기에 쓴다.', 'Earned from kills and waves. Spend it on summons and tiles.'))] }, ic('two-coins'), E.gold);
    E.kings = h('div.kings', null, b.conf.kings.map((id, i) => { const k = KING[id], n = h('button.kingb', { onclick: () => this.king(i), 'aria-label': tr(k.name), tip: () => [h('b.tip-h', null, tr(k.name)), h('p', null, tr(k.desc)), h('p.dim', null, `${T('대기', 'Cooldown')} ${Math.round(k.cd * b.mods.kingCd)}${T('초', 's')}`)] }, h('span.cd'), ic(k.icon), h('em'), key(i ? 'W' : 'Q'), h('small', null, tr(k.name))); E[`king${i}`] = n; return n; }));
    E.grudgeFill = h('i.fill'); E.grudgeTxt = h('small'); E.wishFace = h('span.wf');
    E.grudge = h('button.grudge', { onclick: () => this.wishPicker(), tip: () => [h('b.tip-h', null, T('억울함', 'Grievance')), h('p', null, T('합쳐서 엉뚱한 용병이 나오거나 성벽이 깎이면 쌓인다. 가득 차면 다음 합성 결과를 직접 고른다.', 'Fills when merges go wrong or the wall is hurt. When full, you choose the next merge result.')), h('p', null, T('누르면 찜할 용병을 고른다. 찜한 용병은 합성에서 잘 나온다.', 'Click to pick a wished mercenary, who shows up more often in merges.'))] }, E.wishFace, h('span.gm', null, h('span.gl', null, T('억울함', 'Grievance')), h('span.gbar', null, E.grudgeFill), E.grudgeTxt));
    E.hint = h('button.hintb', { onclick: () => this.suggest(), tip: () => [h('b.tip-h', null, T('추천 합성', 'Suggest a merge')), h('p', null, T('가장 좋아 보이는 둘을 보여 준다. 한 번 더 누르면 합친다.', 'Shows the best pair. Press again to merge them.'))] }, ic('two-shadows'), h('span', null, T('추천 합성', 'Suggest')), key('M'));
    E.trash = h('div.trash', null, ic('exit-door'), h('span')); E.odds = h('div.odds.hide'); E.banner = h('div.banner.hide'); E.guide = h('div.guide.hide'); E.aimtip = h('div.aimtip.hide'); E.vign = h('div.vign');
    const top = h('header.top', null, h('div.tl', null, E.wall), h('div.tc', null, h('div.rope', null, E.waves, E.call), E.haz, E.boss), h('div.tr', null, h('button.icb', { onclick: () => this.pause(true), 'aria-label': T('일시정지', 'Pause') }, ic('pause-button')), h('div.speeds', null, E.sp1, E.sp2, E.sp3), h('button.icb', { onclick: () => this.toggleStats(), 'aria-label': T('피해 기록', 'Damage') }, ic('podium'))));
    const bottom = h('footer.bottom', null, E.trash, h('div.bl', null, E.kings), h('div.bc', null, E.purse, E.summon, E.hint), h('div.br', null, E.grudge));
    add(this.root, [E.vign, top, h('aside.left', null, E.bonds), h('aside.right', null, E.relics, E.notes, E.stats, E.card), bottom, E.odds, E.banner, E.guide, E.aimtip]); this.setSpeed(S.settings.speed); this.hud(true);
  }
  resize(): void { this.frameIn(); this.app.g.cut(); }
  /** 위아래 정보에 가리지 않게 카메라가 쓸 자리를 정한다. 세로 화면에서는 정보 카드가 뜨면 판을 그 위로 올린다. */
  private frameIn(): void {
    if (this.drag?.on) return; const top = this.root.querySelector('.top')!.getBoundingClientRect(), bot = this.root.querySelector('.bottom')!.getBoundingClientRect(), tall = innerHeight > innerWidth * 1.05, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), card = tall && !this.el.card.classList.contains('hide') ? this.el.card.getBoundingClientRect().height + rem * 1.6 : 0;
    this.app.g.insets = { l: 0, r: 0, t: top.bottom * (tall ? 0.9 : 0.75), b: tall ? Math.max(rem * 12.4, card) : (innerHeight - bot.top) * 0.96 };
  }
  setSpeed(n: number): void { this.speed = n; this.app.save.settings.speed = n; for (const i of [1, 2, 3]) cls(this.el[`sp${i}`], 'on', i === n); }
  get stopped(): boolean { return this.paused || modals() > 0 || this.guide.freeze; }
  leave(): void { this.view.onEvent = null; for (const f of this.off) f(); hideTip(); }

  // ───────── 매 프레임
  frame(dt: number): void {
    const b = this.b, v = this.view, slow = v.slow > 0 ? 0.3 : 1; v.slow = Math.max(0, v.slow - dt); const sdt = this.stopped ? 0 : Math.min(dt, 0.1) * (b.over ? 0.5 : this.speed) * slow;
    if (!b.over) { this.acc += sdt; let n = 0; while (this.acc >= DT && n++ < 14 && !b.over) { this.acc -= DT; v.pre(); b.step(); v.drain(); if (this.stopped) break; } if (this.acc > DT) this.acc = 0; }
    v.drain(); v.hover = this.over; v.frame(dt, sdt, Math.min(1, this.acc / DT)); this.kingGuests(dt, sdt); this.bars();
    if ((this.hudT -= dt) <= 0) { this.hudT = 0.1; this.hud(); } if (this.suggestT > 0 && (this.suggestT -= dt) <= 0) { this.suggestion = null; this.showOdds(null); }
    if (this.banner > 0 && (this.banner -= dt) <= 0) this.el.banner.classList.add('hide'); this.pendings(dt); this.guide.update(dt);
    if ((this.saveT += dt) > 5 && !b.over) { this.saveT = 0; this.keep(); }
    if (b.over && !this.done) { if (this.overT === 0) this.onOver(); if ((this.overT += dt) > 2.1) { this.done = true; this.app.finish(this); } }
  }
  /** 성벽 뒤에서 국왕과 점복이가 구경하며 반응한다. */
  private guests = { king: { clip: 'idle', t: 0, till: 0 }, fortune: { clip: 'idle', t: 0, till: 0 } };
  react(who: 'king' | 'fortune', clip: string, s: number): void { const g = this.guests[who]; g.clip = clip; g.t = 0; g.till = s; }
  private kingGuests(dt: number, sdt: number): void { const A = this.app.g.actors, over = this.b.over; for (const [who, x] of [['king', -4.15], ['fortune', 4.15]] as const) { const g = this.guests[who]; g.t += Math.max(dt * 0.7, sdt * 0.7); if (g.till > 0 && (g.till -= dt) <= 0) { g.clip = 'idle'; g.t = 0; } const c = over === 'win' ? 'cheer' : over === 'lose' && A.hasClip(who, 'sad') ? 'sad' : g.clip; A.push(who, { x, y: 0, z: 0.35, rot: x < 0 ? 0.35 : -0.35, s: 1.12, clip: A.hasClip(who, c) ? c : 'idle', t: g.t }); } }
  private bars(): void {
    const b = this.b, E = this.el, f = Math.max(0, b.wall / b.wallMax); css(E.wallFill, 'width', `${(f * 100).toFixed(1)}%`); css(E.wallGhost, 'width', `${(f * 100).toFixed(1)}%`); css(E.wallShield, 'width', `${Math.min(100, (b.shield / b.wallMax) * 100).toFixed(1)}%`); set(E.wallNum, `${Math.ceil(Math.max(0, b.wall))}/${Math.ceil(b.wallMax)}`); cls(E.wall, 'low', f < 0.35); css(E.vign, 'opacity', f < 0.35 && !b.over ? String(0.35 + (0.35 - f) * 1.6) : '0');
    b.conf.kings.forEach((id, i) => { const n = E[`king${i}`], cd = Math.max(0, b.kingCd[i]), k = KING[id], max = k.cd * b.mods.kingCd; css(n, '--cd', `${Math.min(1, cd / max) * 360}deg`); cls(n, 'ready', cd <= 0); cls(n, 'aiming', this.kingAim === i); set(n.querySelector('em')!, cd > 0 ? Math.ceil(cd) : ''); });
    css(E.grudgeFill, 'width', `${b.grudge}%`);
  }
  hud(force = false): void {
    const b = this.b, E = this.el, once = (k: string, v: string, f: () => void): void => { if (force || this.last[k] !== v) { this.last[k] = v; f(); } };
    set(E.gold, num(b.gold)); const cost = b.cost, cell = b.freeCell(); set(E.cost, cost || T('공짜', 'Free')); cls(E.summon, 'off', b.gold < cost || !cell); set(E.summonWhy, !cell ? T('빈칸이 없다', 'No free tile') : b.gold < cost ? T('금화가 모자라다', 'Not enough gold') : '');
    const canCall = b.spawned && b.wave + 1 < b.waves && b.nextIn > 0; const bonus = Math.floor(b.nextIn * 0.5 * b.mods.callBonus);
    once('call', canCall ? `${Math.ceil(b.nextIn)}|${bonus}` : b.wave + 1 >= b.waves ? 'last' : 'wait', () => { cls(E.call, 'off', !canCall); fill(E.call, canCall ? [h('b', null, b.wave < 0 ? T('시작하기', 'Start') : T('다음 웨이브', 'Next wave')), h('span', null, `${Math.ceil(b.nextIn)}${T('초', 's')}`), bonus ? h('em', null, `+${bonus}`, ic('two-coins')) : null, key('N')] : h('span.quiet', null, b.wave + 1 >= b.waves ? T('마지막 웨이브', 'Final wave') : T('괴물이 몰려오는 중', 'Incoming')))});
    once('waves', String(b.wave), () => this.waveSlips());
    once('bonds', JSON.stringify(b.bonds), () => { const all = [...b.bonds].sort((x, y) => y.step - x.step || y.n - x.n).filter((x) => x.n > 0); fill(E.bonds, all.map((x) => { const d = x.kind === 'role' ? ROLES[x.id as Role] : ORIGINS[x.id as Origin], next = [2, 3, 4][Math.min(2, x.step)]; return h(`div.bond${x.step ? '.on' : ''}`, { style: `--c:${d.color}`, tip: () => [h('b.tip-h', null, tr(d.name)), h('p.dim', null, T('서로 다른 용병의 수로 센다', 'Counts different mercenaries')), d.steps.map((s, i) => h(`p${x.step === i + 1 ? '.now' : x.step > i ? '' : '.dim'}`, null, `${i + 2} · ${tr(s)}`)), h('p.faces', null, b.conf.deck.filter((m) => MERC[m.id].role === x.id || MERC[m.id].origin === x.id).map((m) => mercFace(m.id, { cls: b.units.some((u) => u.id === m.id) ? '' : 'gone', tip: false })))] }, h('span.bi', null, ic(d.icon)), h('span.bt', null, h('b', null, tr(d.name)), h('small', null, `${x.n}/${next}`)), h('span.bp', null, [0, 1, 2].map((i) => h(`i${x.step > i ? '.on' : ''}`)))); })); });
    once('relics', b.relics.join(), () => fill(E.relics, b.relics.map(relicIcon)));
    once('notes', b.pending.map((p, i) => `${p.k}${i}${this.snooze.has(p)}`).join(), () => fill(E.notes, b.pending.map((p) => this.snooze.has(p) ? h('button.note', { onclick: () => { this.snooze.delete(p); this.openAt = 0; } }, ic(p.k === 'relic' ? 'locked-chest' : p.k === 'charm' ? 'papers' : 'despair'), h('span', null, p.k === 'relic' ? T('보물 고르기', 'Pick a treasure') : p.k === 'charm' ? T('부적 고르기', 'Pick a charm') : T('상담 받기', 'Consult'))) : null)));
    const full = b.grudge >= 100; cls(E.grudge, 'full', full); set(E.grudgeTxt, full ? (b.hold ? T('아껴 두는 중', 'Saved for later') : T('다음 합성은 직접 고른다', 'You pick the next merge')) : b.wish ? `${T('찜', 'Wish')}: ${tr(MERC[b.wish].name).split(' ').pop()}` : T('찜할 용병 고르기', 'Pick a wish'));
    { const z = b.haz; cls(E.haz, 'hide', !z); if (z) { const d = WEATHER[z.id]; once('haz', z.id, () => { fill(E.haz, ic(d.icon), h('b', null, tr(d.name)), E.hazT ??= h('small')); E.haz.style.setProperty('--c', d.color); }); cls(E.haz, 'soon', z.warn > 0); set(E.hazT, `${Math.ceil(z.warn > 0 ? z.warn : z.t)}${T('초', 's')}`); } }
    once('wish', String(b.wish), () => fill(E.wishFace, b.wish ? face(b.wish) : face('fortune')));
    once('card', this.cardKey(), () => { this.card(); this.frameIn(); }); if (this.statsOpen) this.drawStats();
    const boss = b.enemies.find((e) => e.boss && !e.dead); cls(E.boss, 'hide', !boss); if (boss) { once('bossid', String(boss.id), () => fill(E.boss, face(boss.boss!.id), h('div', null, h('b', null, tr(boss.boss!.name)), h('span.bar', null, h('i.fill')), h('small')))); css(E.boss.querySelector('.fill') as HTMLElement, 'width', `${(boss.hp / boss.max) * 100}%`); set(E.boss.querySelector('small')!, boss.act ? tr(ACT_NAME[boss.act]) : boss.guard > 0 ? T('웅크리는 중: 피해가 거의 안 들어간다', 'Guarding: takes little damage') : tr(boss.boss!.note)); cls(E.boss, 'acting', !!boss.act); }
    cls(E.hint, 'on', !!this.suggestion);
  }
  waveOf(i: number): WaveDef { const st = this.b.conf.stage, e = this.b.conf.endless; return buildWave({ id: st.id, pool: st.pool, region: st.region, waves: e ? Math.floor(i / 10) * 10 + 10 : st.waves, boss: e ? REGIONS[Math.floor(i / 10) % REGIONS.length].boss : st.index === 5 ? REGIONS[st.region].boss : null }, i, this.b.conf.hard); }
  private waveSlips(): void {
    const b = this.b, tot = b.waves, from = tot === Infinity ? Math.max(0, b.wave - 1) : 0, to = tot === Infinity ? from + 8 : tot, list: Kid[] = [];
    for (let i = from; i < to; i++) { const w = this.waveOf(i), k = WAVE_TAG[w.tag], sum = new Map<string, number>(); for (const g of w.groups) sum.set(g.type, (sum.get(g.type) ?? 0) + g.n); list.push(h(`span.slip.${w.tag}${i < b.wave ? '.past' : i === b.wave ? '.now' : ''}`, { tip: () => [h('b.tip-h', null, `${i + 1}${T('웨이브', '')} ${tr(k.name)}`), w.boss ? h('p.foe', null, face(w.boss), h('span', null, tr(BOSS[w.boss].name), h('small', null, tr(BOSS[w.boss].note)))) : null, [...sum].map(([id, n]) => h('p.foe', null, face(id), h('span', null, `${tr(ENEMY[id].name)} ×${n}`, h('small', null, tr(ENEMY[id].note)))))] }, w.boss ? face(w.boss) : k.icon ? ic(k.icon) : null, h('b', null, i + 1))); }
    fill(this.el.waves, h('span.wv', null, `${Math.max(1, b.wave + 1)}`, h('small', null, tot === Infinity ? T('웨이브', 'wave') : `/${tot}`)), list);
  }
  say(big: string, small = '', c = '', who?: string): void { fill(this.el.banner, who ? face(who) : null, h('div', null, h('b', null, big), small ? h('span', null, small) : null)); this.el.banner.className = `banner ${c}`; void this.el.banner.offsetWidth; this.el.banner.classList.add('show'); this.banner = who ? 3.4 : 2.2; }

  // ───────── 고른 용병이나 괴물의 정보
  private cardKey(): string { const u = this.b.unit(this.view.selected); if (u) return `u${u.uid}|${u.star}|${Math.round(u.atk)}|${u.period.toFixed(2)}|${u.palja.map((p) => p.id + p.lv).join()}|${u.aim}|${this.b.wish}|${Math.floor(this.b.time)}|${u.col}${u.row}`; const e = this.b.enemies.find((x) => x.id === this.enemySel && !x.dead); return e ? `e${e.id}|${Math.round(e.hp)}` : ''; }
  private card(): void {
    const b = this.b, C = this.el.card, u = b.unit(this.view.selected), e = this.b.enemies.find((x) => x.id === this.enemySel && !x.dead); cls(C, 'hide', !u && !e); if (!u) { if (e) this.enemyCard(e); return; }
    const d = u.def, slot = SLOT(u.star), stat = (icon: string, name: string, v: string): Kid => h('span.st', { 'aria-label': name, tip: () => name }, ic(icon), v), tile = b.tile(u);
    fill(C, h('div.ch', null, mercFace(u.id, { cls: 'big', tip: false }), h('div', null, h('b.nm', null, tr(d.name)), stars(u.star), h('div.tags', null, roleTag(d), originTag(d)))),
      h('div.sts', null, stat('broadsword', T('공격력', 'Attack'), num(u.atk)), stat('stopwatch', T('초당 공격', 'Attacks per second'), (1 / u.period).toFixed(2)), stat('bullseye', T('사거리', 'Range'), u.range.toFixed(1)), stat('podium', T('이번 판에 준 피해', 'Damage dealt'), num(u.dealt)), tile ? h('span.st', { style: `--c:${TILES[tile].color}`, cls: 'tl', tip: () => [h('b.tip-h', null, tr(TILES[tile].name)), tr(TILES[tile].desc)] }, ic(TILES[tile].icon)) : null),
      h('p.sk', null, h('b', null, tr(d.skill)), ` ${tr(d.desc)}${u.awk ? ` ${tr(d.awk)}` : ''}`),
      h('div.pal', null, Array.from({ length: slot }, (_, i) => { const p = u.palja[i]; return p ? h('p', null, chip(p), h('span', null, h('b', null, tr(PALJA[p.id].name)), ' ', paljaText(p.id, p.lv))) : h('p.dim.ep', null, emptyChip(), h('span', null, T('빈 팔자 칸', 'Empty Fate slot'))); })),
      h('div.aim', { role: 'group' }, AIMS.map(([a, ko, en, icon]) => h(`button${u.aim === a ? '.on' : ''}`, { onclick: () => { audio.sfx('tick'); this.act({ k: 'aim', a: u.uid, m: a }); }, 'aria-label': T(ko, en) }, ic(icon), h('small', null, T(ko, en))))),
      h('div.row', null, h(`button.btn.sm${b.wish === u.id ? '.on' : ''}`, { onclick: () => { audio.sfx('tick'); this.act({ k: 'wish', id: b.wish === u.id ? null : u.id }); }, disabled: !b.conf.deck.some((m) => m.id === u.id) }, ic('hearts'), b.wish === u.id ? T('찜 풀기', 'Unwish') : T('찜하기', 'Wish')), h('button.btn.sm', { onclick: () => this.fire(u.uid), disabled: b.units.length < 2 }, ic('exit-door'), `${T('해고', 'Fire')} +${Math.max(1, Math.floor(u.worth * b.mods.refund))}`)), h('button.x', { onclick: () => this.select(0), 'data-back': true, 'aria-label': T('닫기', 'Close') }, '×'));
  }
  private enemyCard(e: Enemy): void { fill(this.el.card, h('div.ch', null, face(e.boss?.id ?? e.def.id, 'big'), h('div', null, h('b.nm', null, tr(e.boss?.name ?? e.def.name)), h('span.bar', null, h('i.fill', { style: `width:${(e.hp / e.max) * 100}%` })), h('small', null, `${num(Math.max(0, e.hp))} / ${num(e.max)}`))), h('p.sk', null, tr(e.boss?.note ?? e.def.note)), e.affix.length ? h('p.sk', null, `${T('정예', 'Elite')}: ${e.affix.map((a) => tr(AFFIX[a])).join(', ')}`) : null, h('div.sts', null, h('span.st', { tip: () => T('갑옷: 한 대마다 이만큼 피해가 준다', 'Armour: reduces each hit') }, ic('shield'), String(Math.round(this.b.armorOf(e)))), h('span.st', { tip: () => T('성벽 피해', 'Wall damage') }, ic('stone-wall'), String(Math.round(e.dmg))))); }
  select(uid: number): void { this.view.selected = uid; this.enemySel = 0; this.hud(); this.root.classList.toggle('has-card', !!uid); }
  private toggleStats(): void { this.statsOpen = !this.statsOpen; cls(this.el.stats, 'hide', !this.statsOpen); audio.sfx('tick'); if (this.statsOpen) this.drawStats(); }
  private drawStats(): void { const l = Object.entries(this.b.dealt).sort((x, y) => y[1] - x[1]).slice(0, 8), m = l[0]?.[1] || 1, tot = l.reduce((s, x) => s + x[1], 0) || 1; fill(this.el.stats, h('b', null, T('용병별 피해', 'Damage by mercenary')), l.length ? l.map(([id, n]) => h('p', null, MERC[id] ? face(id) : ic('lightning-storm'), h('span.bar', null, h('i.fill', { style: `width:${(n / m) * 100}%;background:${MERC[id] ? ROLES[MERC[id].role].color : '#f5be3b'}` }), h('small', null, `${num(n)} · ${Math.round((n / tot) * 100)}%`)))) : h('p.dim', null, T('아직 기록이 없다', 'Nothing yet'))); }

  // ───────── 명령
  act(c: Cmd): boolean { const ok = this.b.do(c); this.view.drain(); this.hudT = 0; if (ok) this.keep(); return ok; }
  summon(): void { const b = this.b; if (!this.act({ k: 'summon' })) { audio.sfx('deny'); this.el.summon.classList.remove('shake'); void this.el.summon.offsetWidth; this.el.summon.classList.add('shake'); if (!b.freeCell()) toast(T('빈칸이 없다. 합치거나 자물쇠 칸을 연다.', 'No free tile. Merge, or unlock a tile.')); } }
  call(): void { if (!this.act({ k: 'call' })) audio.sfx('deny'); }
  fire(uid: number): void { if (this.act({ k: 'fire', a: uid })) { if (this.view.selected === uid) this.select(0); } else { audio.sfx('deny'); toast(T('마지막 한 명은 해고할 수 없다.', 'You cannot fire your last mercenary.')); } }
  merge(a: Unit, b: Unit): boolean { this.suggestion = null; this.suggestT = 0; this.showOdds(null); const ok = this.act({ k: 'merge', a: a.uid, b: b.uid }); if (ok && this.view.selected && !this.b.unit(this.view.selected)) this.select(0); this.openAt = 0; return ok; }
  king(i: number): void { const id = this.b.conf.kings[i]; if (!id || this.b.over) return; if (this.b.kingCd[i] > 0) { audio.sfx('deny'); return; } if (this.kingAim === i) { this.stopAim(); return; } const k = KING[id]; if (k.aim === 'none') { if (this.act({ k: 'king', i })) this.kingCast(id); else audio.sfx('deny'); return; } this.stopAim(); this.kingAim = i; audio.sfx('tick'); this.view.pickUnits = k.aim === 'unit'; fill(this.el.aimtip, `${tr(k.name)}: ${k.aim === 'point' ? T('떨어뜨릴 곳을 누른다', 'choose where to strike') : T('용병을 고른다', 'choose a mercenary')}`); cls(this.el.aimtip, 'hide', false); if (k.aim === 'point') { const front = this.b.enemies.filter((e) => !e.dead).sort((x, y) => x.z - y.z)[0]; this.view.aim = { x: front?.x ?? 0, z: -(front?.z ?? 6), r: 1.6, unit: false }; } }
  private kingCast(id: string): void { this.react('king', 'point', 1.2); this.say(tr(KING[id].name), '', 'mini'); }
  stopAim(): void { this.kingAim = -1; this.giveCharm = null; this.view.aim = null; this.view.pickUnits = false; cls(this.el.aimtip, 'hide', true); }
  best(): [Unit, Unit] | null {
    const b = this.b; let top: [Unit, Unit] | null = null, bs = -1e9; for (const x of b.units) for (const y of b.units) { if (!b.canMerge(x, y)) continue; const hh = b.inherit(x, y, x.star + 1), leg = b.odds(x, y).filter((o) => o.tag === 'legend').reduce((s, o) => s + o.p, 0); const s = hh.fused.length * 50 + leg * 60 + hh.keep.reduce((n, p) => n + p.lv * 2, 0) - hh.lost.length * 3 - x.star * 2 + (b.tile(y) ? 3 : 0) + (y.def.range < 4 === (y.row === 2) ? 1.5 : 0) - (x.seize + y.seize > 0 ? 9 : 0); if (s > bs) { bs = s; top = [x, y]; } } return top;
  }
  suggest(): void { if (this.suggestion && this.b.canMerge(this.suggestion[0], this.suggestion[1]) && this.b.unit(this.suggestion[0].uid) && this.b.unit(this.suggestion[1].uid)) { const [x, y] = this.suggestion; this.merge(x, y); return; } const p = this.best(); if (!p) { audio.sfx('deny'); toast(T('별이 같은 두 용병이 없다. 더 부른다.', 'No two mercenaries share a star level yet.')); return; } audio.sfx('tick'); this.suggestion = p; this.suggestT = 4.5; this.showOdds(p[0], p[1]); this.hudT = 0; }
  private wishPicker(): void {
    const b = this.b, draw = (): Kid => [h('h2', null, T('누구를 찜할까', 'Who do you wish for?')), h('p.lead', null, T('찜한 용병은 합성에서 더 자주 나온다. 찜한 용병이 나오지 않으면 억울함이 쌓인다.', 'Wished mercenaries appear more in merges. Missing out builds Grievance.')), h('div.wishes', null, b.conf.deck.map((m) => h(`button.wishb${b.wish === m.id ? '.on' : ''}`, { onclick: () => { this.act({ k: 'wish', id: b.wish === m.id ? null : m.id }); audio.sfx('pick'); m2.close(); } }, mercFace(m.id, { tip: false }), h('span', null, tr(MERC[m.id].name)), h('small', null, `${tr(ROLES[MERC[m.id].role].name)} · ${tr(ORIGINS[MERC[m.id].origin].name)}`)))), h('label.check', null, (() => { const c = h('input', { type: 'checkbox' }) as HTMLInputElement; c.checked = b.hold; c.onchange = () => { this.act({ k: 'hold', v: c.checked }); }; return c; })(), T('억울함이 가득 차도 바로 쓰지 않고 아껴 둔다', 'Save a full Grievance instead of using it right away'))]; const m2 = modal(draw(), { cls: 'wide' });
  }
  /** 합치면 무엇이 될지 놓기 전에 모두 보여 준다. */
  private showOdds(a: Unit | null, b?: Unit): void {
    const O = this.el.odds; if (!a || !b) { cls(O, 'hide', true); this.last.odds = ''; return; } const B = this.b, k = `${a.uid}-${b.uid}`, v = this.view.vis(b), at = this.app.g.project(v.x, 1.5, v.z);
    if (this.last.odds !== k) { this.last.odds = k; const inh = B.inherit(a, b, a.star + 1), o = B.odds(a, b), jp = B.jackpotChance(b);
      fill(O, h('div.oh', null, stars(a.star + 1), h('span', null, `${T('대박', 'Jackpot')} ${Math.round(jp * 100)}%`, h('small', null, a.star + 2 <= 7 ? ` ★${a.star + 2}` : ''))), B.grudge >= 100 && !B.hold ? h('p.gg', null, ic('despair'), T('이번에는 직접 고른다!', 'This time, you choose!')) : null,
        h('div.of', null, o.slice(0, 9).map((x) => h(`span.o${x.tag ? `.${x.tag}` : ''}`, null, mercFace(x.id, { tip: false }), h('b', null, `${x.p < 0.01 ? '<1' : Math.round(x.p * 100)}%`)))),
        h('div.oi', null, inh.fused.length ? h('p.fz', null, ic('papers'), `${T('기구한 팔자', 'Twisted Fate')}: ${inh.fused.map((f) => tr(PALJA[f].name)).join(', ')}`) : null, h('div', null, inh.keep.length ? inh.keep.map((p) => chip(p, { up: inh.up.includes(p.id) || inh.fused.includes(p.id) })) : h('small', null, T('물려받을 팔자 없음', 'No Fates to inherit')), inh.lost.map((p) => chip(p, { lost: true }))), inh.lost.length ? h('small', null, T('줄 그은 팔자는 칸이 모자라 버려진다', 'Struck-out Fates are lost: no slot left')) : null)); cls(O, 'hide', false); }
    const r = O.getBoundingClientRect(), side = at.x > innerWidth / 2 ? -1 : 1; let x = at.x + side * innerHeight * 0.09 - (side < 0 ? r.width : 0), y = at.y - r.height * 0.55; if (innerWidth < innerHeight) { x = at.x - r.width / 2; y = at.y - r.height - innerHeight * 0.045; } O.style.transform = `translate(${Math.max(8, Math.min(innerWidth - r.width - 8, x))}px,${Math.max(8, Math.min(innerHeight - r.height - 8, y))}px)`;
  }

  // ───────── 고르기 창 (보물, 부적, 상담)
  private pendings(dt: number): void {
    const b = this.b; if (this.choice && !b.pending.includes(this.choice.p)) { this.choice.m.close(); this.choice = null; } if (this.choice || modals() || this.drag?.on || this.giveCharm || b.over || this.paused || this.guide.freeze) return; const p = b.pending.find((x) => !this.snooze.has(x)); if (!p) { this.openAt = 0; return; } if ((this.openAt += dt) < (p.k === 'pick' ? 0 : 0.75)) return; this.openAt = 0; this.open(p);
  }
  private open(p: Pending): void {
    const b = this.b, idx = (): number => b.pending.indexOf(p), end = (): void => { this.choice?.m.close(); this.choice = null; }, later = (): void => { this.snooze.add(p); end(); this.hudT = 0; }; hideTip(); this.stopAim(); audio.sfx(p.k === 'relic' ? 'chest' : 'paper'); let kids: Kid, n = 0, pick: (i: number) => void;
    if (p.k === 'relic') {
      pick = (i) => { if (!p.opts[i]) return; const at = idx(); audio.sfx('relic'); end(); this.act({ k: 'choose', i: at, o: i }); }; n = p.opts.length;
      const draw = (): Kid => [h('h2', null, T('왕의 보물창고', "The King's Vault")), h('p.lead', null, T('하나만 가져갈 수 있다. 이번 판 내내 쓴다.', 'Take one. It lasts for this battle.')), h('div.choices', null, p.opts.map((id, i) => { const r = RELIC[id]; return h(`button.pick.${r.rarity}`, { onclick: () => pick(i), 'data-first': i === 0 }, h('span.rb', null, RARE[r.rarity]), h('span.pi', null, ic(r.icon)), h('b', null, tr(r.name)), h('p', null, tr(r.desc)), key(String(i + 1))); })), h('div.row.center', null, h('button.btn', { disabled: b.rerolls <= 0 && b.gold < 12, onclick: () => { const at = idx(); if (this.act({ k: 'reroll', i: at })) { audio.sfx('paper'); fill(this.choice!.m.body, draw()); } else audio.sfx('deny'); } }, ic('cycle'), b.rerolls > 0 ? `${T('다시 뽑기', 'Reroll')} (${T('무료', 'free')} ${b.rerolls})` : [`${T('다시 뽑기', 'Reroll')} 12`, ic('two-coins')]), h('button.btn', { onclick: () => { const at = idx(); audio.sfx('coin'); end(); this.act({ k: 'choose', i: at, o: -1 }); } }, ic('two-coins'), `${T('대신 금화', 'Take gold')} +${15 + b.wave * 3}`), h('button.btn', { onclick: later, 'data-back': true }, T('나중에', 'Later')))]; kids = draw();
    } else if (p.k === 'charm') {
      const u = p.uid ? b.unit(p.uid) : undefined; n = p.opts.length;
      pick = (i) => { const id = p.opts[i]; if (!id) return; const at = idx(); if (u) { audio.sfx('stamp'); end(); this.act({ k: 'choose', i: at, o: i }); } else { this.snooze.add(p); end(); this.giveCharm = { i: at, o: i }; this.view.pickUnits = true; fill(this.el.aimtip, `${tr(PALJA[id].name)}: ${T('붙일 용병을 고른다', 'choose who gets it')}`); cls(this.el.aimtip, 'hide', false); } };
      const have = u?.palja ?? [], full = !!u && have.length >= SLOT(u.star);
      kids = [h('h2', null, T('팔자 상담소', "Fortune Teller's Hut")), u ? h('div.who', null, mercFace(u.id, { star: u.star, tip: false }), h('div', null, h('b', null, tr(u.def.name)), h('div', null, have.map((x) => chip(x, { name: true })), Array.from({ length: Math.max(0, SLOT(u.star) - have.length) }, emptyChip)))) : h('p.lead', null, T('누구에게나 붙일 수 있는 부적이다.', 'A charm you can put on anyone.')),
        h('div.choices', null, p.opts.map((id, i) => { const d = PALJA[id], same = have.find((x) => x.id === id), mate = have.map((x) => fusionOf(x.id, id)).find(Boolean), lv = Math.min(3, (same?.lv ?? 0) + p.lv), mateHave = have.find((x) => fusionOf(x.id, id)); return h(`button.pick.charm.${d.tone}`, { onclick: () => pick(i), 'data-first': i === 0 }, h('span.pi', null, ic(d.icon)), h('b', null, `${tr(d.name)} ${ROMAN[lv]}`), h('p', null, paljaText(id, lv)), h('small', null, same ? (same.lv >= 3 ? T('이미 3단계다', 'Already level III') : `${ROMAN[same.lv]} → ${ROMAN[lv]}`) : mate ? (mateHave!.lv >= 2 && lv >= 2 ? `${T('합쳐진다!', 'Fuses!')} ${tr(PALJA[mate].name)}` : `${T('짝', 'Pair')}: ${tr(PALJA[mateHave!.id].name)} → ${tr(PALJA[mate].name)}`) : full ? T('가장 약한 팔자를 밀어낸다', 'Replaces the weakest Fate') : ''), key(String(i + 1))); })),
        h('div.row.center', null, h('button.btn', { onclick: () => { const at = idx(); audio.sfx('coin'); end(); this.act({ k: 'choose', i: at, o: -1 }); } }, ic('two-coins'), `${T('대신 금화', 'Take gold')} +${8 + b.wave}`), h('button.btn', { onclick: later, 'data-back': true }, T('나중에', 'Later')))];
    } else {
      n = p.opts.length; pick = (i) => { if (!p.opts[i]) return; const at = idx(); end(); this.react('fortune', 'cheer', 2); this.act({ k: 'choose', i: at, o: i }); };
      kids = [h('h2', null, T('억울함 접수 완료', 'Grievance Accepted')), h('p.lead', null, T('이번만이야. 셋 중 누가 될지 네가 골라.', 'Just this once. You pick who comes out.')), h('div.choices', null, p.opts.map((id, i) => { const m = MERC[id]; return h('button.pick.merc', { onclick: () => pick(i), 'data-first': i === 0 }, mercFace(id, { cls: 'big', star: p.star, tip: false }), h('b', null, tr(m.name)), h('span.tags', null, roleTag(m), originTag(m)), h('p', null, h('b', null, tr(m.skill)), ' ', tr(m.desc)), h('small', null, `${kindName(m.kind)}`), key(String(i + 1))); })), h('div.row.center', null, h('button.btn', { onclick: () => { const at = idx(); end(); this.act({ k: 'choose', i: at, o: -1 }); }, 'data-back': true }, T('합치지 않기', 'Do not merge')))];
    }
    const m = modal(kids, { cls: `choice m-${p.k}`, back: false }); m.onKey = (k) => { const i = +k - 1; if (i >= 0 && i < n) { pick(i); return true; } return false; }; this.choice = { p, m }; this.app.tipOnce(p.k);
  }

  // ───────── 사건
  private event(e: Ev): void {
    const b = this.b; const pan = Math.max(-1, Math.min(1, (e.x ?? 0) / 5));
    switch (e.t) {
      case 'wave': { const t = WAVE_TAG[(e.id ?? 'normal') as keyof typeof WAVE_TAG]; this.hudT = 0; if (e.id !== 'boss') this.say(`${e.n! + 1}${T('웨이브', '')}${T('', ' wave')}`, e.id === 'normal' ? '' : tr(t.line), e.id === 'normal' ? 'mini' : ''); audio.sfx(e.id === 'normal' ? 'horn' : 'horn2'); audio.intensity(Math.min(1, (e.n! + 1) / Math.min(10, b.waves))); this.keep(); break; }
      case 'boss': { const d = BOSS[e.id ?? '']; if (d) this.say(`${tr(d.title)} ${tr(d.name)}`, `“${tr(d.line)}”`, 'boss', d.id); audio.sfx('boss'); audio.music('boss'); this.react('king', 'hit', 1.2); break; }
      case 'merge': audio.sfx(e.big ? 'legend' : e.jackpot ? 'jackpot' : 'merge', { rate: 0.9 + (e.star ?? 1) * 0.06 }); if (e.jackpot || e.big) { this.react('king', 'cheer', 2); this.react('fortune', 'cheer', 2); } if (e.a?.length) { audio.sfx('fuse'); for (const f of e.a) this.app.seen('fusedKinds', f); } if (e.big) this.app.seen('legendKinds', e.id!); this.app.seenMerc(e.id!); break;
      case 'summon': audio.sfx('summon', { pan }); this.app.seenMerc(e.id!); break; case 'charm': audio.sfx(e.a?.length ? 'fuse' : 'stamp'); for (const f of e.a ?? []) this.app.seen('fusedKinds', f); break;
      case 'fire': audio.sfx('door'); break; case 'unlock': audio.sfx('unlock'); break; case 'gold': audio.sfx('coin', { vol: 0.35 }); break; case 'relic': toast([ic(RELIC[e.id!].icon), ' ', tr(RELIC[e.id!].name)]); break; case 'promote': audio.sfx('jackpot'); break;
      case 'grudge': audio.sfx('grudge'); this.react('fortune', 'nod', 2); toast([face('fortune'), T('억울함이 가득 찼다. 다음 합성은 직접 고른다.', 'Grievance is full. You choose the next merge.')], 3600); this.app.tipOnce('grudge'); break;
      case 'hit': if (e.crit) audio.sfx('crit', { vol: 0.5, pan }); else audio.sfx('hit', { vol: 0.35, pan }); break; case 'shoot': audio.sfx(e.id === 'arrow' ? 'arrow' : e.id === 'bomb' ? 'throw' : 'cast', { vol: 0.3, pan }); break; case 'slash': audio.sfx('slash', { vol: 0.35, pan }); break; case 'die': audio.sfx(e.big ? 'bossdie' : 'die', { vol: e.big ? 1 : 0.4, pan }); if (e.big) { audio.music(`region${b.conf.stage.region}`); this.view.slow = Math.max(this.view.slow, 0.9); } break;
      case 'fx': audio.sfx(({ thunder: 'thunder', freezeall: 'ice', ice: 'ice', fire: 'fire', boom: 'boom', smash: 'boom', egg: 'boom', axe: 'boom', spin: 'spin', line: 'beam', push: 'push', roar: 'roar', heal: 'heal', coins: 'coin' } as Record<string, string>)[e.id ?? ''] ?? 'cast', { vol: 0.7, pan }); break; case 'react': audio.sfx(e.id === 'steam' ? 'steam' : 'shatter', { vol: 0.6, pan }); break; case 'bolt': audio.sfx('zap', { vol: 0.35, pan }); break;
      case 'wall': audio.sfx('wallhit', { vol: e.big ? 1 : 0.5, pan }); if (e.big) this.react('king', 'hit', 0.8); this.el.wall.classList.remove('jolt'); void this.el.wall.offsetWidth; this.el.wall.classList.add('jolt'); break; case 'heal': audio.sfx('heal'); break;
      case 'hazwarn': { const d = WEATHER[e.id as WeatherId]; audio.sfx(d.id === 'sand' ? 'gust' : d.good ? 'relic' : 'warn', { vol: 0.7 }); if (this.app.seenRaw(`tip:w-${d.id}`)) toast([ic(d.icon), h('span', null, h('b', null, tr(d.name)), ' ', tr(d.tip))], 7000, 'tipt'); else this.say(tr(d.name), '', 'mini'); break; }
      case 'haz': audio.sfx(({ fog: 'steam', icicle: 'ice', wisp: 'heal', lava: 'fire' } as Record<string, string>)[e.id ?? ''] ?? 'gust', { vol: 0.8 }); break;
      case 'warn': audio.sfx('warn'); break; case 'bossact': audio.sfx(({ seize: 'stamp', freeze: 'ice', breath: 'fire', shuffle: 'spin', summon: 'curse' } as Record<string, string>)[e.id ?? ''] ?? 'roar'); if (e.id === 'seize') this.app.tipOnce('seize'); break; case 'freed': audio.sfx('unlock'); break; case 'peel': audio.sfx('paper'); break; case 'steal': audio.sfx('coin'); toast([ic('swap-bag'), ` ${T('도둑이 금화를 훔쳤다! 잡으면 돌려받는다.', 'A thief took gold! Defeat it to get it back.')}`], 1800); break; case 'say': if (e.id === 'interrupt') this.say(T('돌진을 끊었다!', 'Charge interrupted!'), '', 'mini'); break; case 'king': this.react('king', 'point', 1.2); break;
    }
    this.guide?.event(e);
  }
  private onOver(): void { const w = this.b.over === 'win'; this.view.finish = this.b.over; this.stopAim(); this.cancelDrag(); this.showOdds(null); this.select(0); audio.music(null); audio.sfx(w ? 'win' : 'lose'); if (w) this.app.g.zoom(0.1); else { this.app.g.shake(1); } this.say(w ? T('성벽을 지켰다!', 'The wall holds!') : T('성벽이 무너졌다', 'The wall has fallen'), '', w ? 'win' : 'lose'); this.app.save.run = null; }
  /** 하던 판을 적어 둔다. 껐다 켜도 이어진다. */
  keep(): void { const b = this.b, o = this.o; if (b.over || (b.wave < 0 && !b.log.length)) return; this.app.save.run = { mode: o.mode, stage: o.mode === 'daily' ? o.day ?? o.stage : o.stage, seed: b.conf.seed, hard: b.conf.hard, deck: b.conf.deck, kings: b.conf.kings, log: b.log, tick: b.tick, build: BUILD, town: o.town }; if (this.saveT === 0 || b.log.length % 4 === 0) this.app.persist(); }
  pause(on: boolean): void {
    if (this.b.over || this.paused === on) return; if (!on) { this.paused = false; audio.duck(false); return; } this.paused = true; this.cancelDrag(); audio.duck(true); this.keep(); this.app.persist(); const st = this.b.conf.stage;
    const m = modal([h('h2', null, T('잠깐 멈춤', 'Paused')), h('p.lead', null, this.title()), this.o.mode === 'stage' ? h('ul.goals', null, st.goals.map((g, i) => h(`li${(this.app.save.stages[st.id]?.goals ?? 0) & (1 << i) ? '.got' : ''}`, null, fmt(GOALS[g.kind], g.n)))) : null, h('div.col', null, h('button.btn.red.big', { 'data-first': true, 'data-back': true, onclick: () => m.close() }, T('계속하기', 'Resume')), h('button.btn', { onclick: () => this.app.settings() }, T('설정', 'Settings')), h('button.btn', { onclick: () => this.app.help() }, T('도움말', 'How to play')), h('button.btn', { onclick: () => { m.close(); this.app.home(); } }, T('저장하고 나가기', 'Save and leave')), h('button.btn', { onclick: () => this.app.ask(T('이 판을 포기할까? 지금까지 얻은 보상만 받는다.', 'Give up this battle? You keep partial rewards.'), T('포기한다', 'Give up'), () => { m.close(); this.b.over = 'lose'; }) }, T('포기하기', 'Give up')))], { cls: 'small', back: false, onClose: () => this.pause(false) });
  }

  // ───────── 마우스, 손가락
  private cellAt(x: number, y: number, lift = 0): { c: number; r: number } | null { const p = this.app.g.pick(x, y, lift), c = Math.round(p.x + 3), r = Math.round(-p.z); return c >= 0 && c < COLS && r >= 0 && r < ROWS && Math.abs(p.x + 3 - c) < 0.52 && Math.abs(-p.z - r) < 0.56 ? { c, r } : null; }
  private unitAt(x: number, y: number): Unit | null { const g = this.app.g; let best: Unit | null = null, bd = 1e9; const w = Math.abs(g.project(1, 0.5, -1).x - g.project(0, 0.5, -1).x); for (const u of this.b.units) { const v = this.view.vis(u), p = g.project(v.x, 0.5, v.z), d = Math.hypot(p.x - x, (p.y - y) * 0.85); if (d < w * 0.56 && d < bd) { bd = d; best = u; } } return best; }
  private input(): void {
    const c = this.app.canvas, on = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void): void => { c.addEventListener(k, f as EventListener); this.off.push(() => c.removeEventListener(k, f as EventListener)); };
    on('pointerdown', (e) => {
      this.cursor = null; audio.unlock(); if (this.b.over) return; if (e.button === 2) { this.cancelDrag(); this.stopAim(); this.select(0); return; } (document.activeElement as HTMLElement | null)?.blur?.();
      if (this.kingAim >= 0) { const id = this.b.conf.kings[this.kingAim], k = KING[id]; if (k.aim === 'point') { const p = this.app.g.pick(e.clientX, e.clientY); if (this.act({ k: 'king', i: this.kingAim, x: p.x, z: -p.z })) this.kingCast(id); this.stopAim(); } else { const u = this.unitAt(e.clientX, e.clientY); if (u && this.act({ k: 'king', i: this.kingAim, uid: u.uid })) this.kingCast(id); else audio.sfx('deny'); this.stopAim(); } return; }
      const u = this.unitAt(e.clientX, e.clientY); if (this.giveCharm) { this.give(u); return; }
      if (u) { if (u.seize > 0) { this.act({ k: 'peel', a: u.uid }); return; } c.setPointerCapture(e.pointerId); this.drag = { uid: u.uid, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, touch: e.pointerType !== 'mouse' }; return; }
      const cell = this.cellAt(e.clientX, e.clientY); if (cell && !this.b.isOpen(cell.c, cell.r)) { this.unlock(cell); return; }
      const g = this.app.g, en = this.b.enemies.filter((q) => !q.dead).map((q) => { const p = g.project(q.x, q.size * 0.5, -q.z); return { q, d: Math.hypot(p.x - e.clientX, p.y - e.clientY) }; }).sort((x, y) => x.d - y.d)[0]; this.select(0); if (en && en.d < innerHeight * 0.05 * Math.max(1, en.q.size)) { this.enemySel = en.q.id; this.hud(); }
    });
    on('pointermove', (e) => {
      const d = this.drag; if (this.view.aim && this.kingAim >= 0) { const p = this.app.g.pick(e.clientX, e.clientY); this.view.aim.x = p.x; this.view.aim.z = Math.max(-15, Math.min(-3, p.z)); }
      if (!d) { this.over = this.b.over ? null : this.cellAt(e.clientX, e.clientY); return; } if (d.id !== e.pointerId) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > (d.touch ? 9 : 5)) { d.on = true; this.root.classList.add('dragging'); this.select(d.uid); this.suggestion = null; audio.sfx('lift'); const u = this.b.unit(d.uid); if (u) set(this.el.trash.querySelector('span')!, `${T('해고', 'Fire')} +${Math.max(1, Math.floor(u.worth * this.b.mods.refund))}`); hideTip(); }
      if (d.on) this.dragTo(e.clientX, e.clientY, d.touch);
    });
    const up = (e: PointerEvent): void => { const d = this.drag; if (!d || d.id !== e.pointerId) return; if (!d.on) { this.drag = null; const u = this.b.unit(d.uid); audio.sfx('tick'); this.select(this.view.selected === d.uid ? 0 : (u?.uid ?? 0)); return; } this.drop(e.clientX, e.clientY); };
    on('pointerup', up); on('pointercancel', () => this.cancelDrag()); on('contextmenu', (e) => e.preventDefault()); on('pointerleave', () => { if (!this.drag) this.over = null; });
  }
  private dragTo(x: number, y: number, touch: boolean): void {
    const d = this.drag!, g = this.app.g, u = this.b.unit(d.uid); if (!u) { this.cancelDrag(); return; } const lift = touch ? innerHeight * 0.035 : 0, p = g.pick(x, y - lift, 0.45), old = this.view.hand; this.view.hand = { uid: d.uid, x: p.x, z: p.z + 0.25, vx: old ? old.vx * 0.7 + (p.x - old.x) * 18 : 0 };
    const t = this.unitAtDrop(x, y - lift, u); this.over = t ? { c: t.col, r: t.row } : this.cellAt(x, y - lift, 0.25); this.showOdds(t && this.b.canMerge(u, t) ? u : null, t ?? undefined); cls(this.el.trash, 'hot', this.inTrash(x, y));
  }
  private unitAtDrop(x: number, y: number, me: Unit): Unit | null { const g = this.app.g, w = Math.abs(g.project(1, 0.4, -1).x - g.project(0, 0.4, -1).x); let best: Unit | null = null, bd = w * 0.62; for (const u of this.b.units) { if (u === me) continue; const p = g.project(u.x, 0.4, -u.z), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = u; } } return best; }
  private inTrash(x: number, y: number): boolean { const r = this.el.trash.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }
  private drop(x: number, y: number): void {
    const d = this.drag!, u = this.b.unit(d.uid), lift = d.touch ? innerHeight * 0.035 : 0; if (!u) { this.cancelDrag(); return; } if (this.inTrash(x, y)) { this.cancelDrag(); this.fire(d.uid); return; }
    const t = this.unitAtDrop(x, y - lift, u), cell = t ? { c: t.col, r: t.row } : this.cellAt(x, y - lift, 0.25); const v = this.view.vis(u); if (this.view.hand) { v.x = this.view.hand.x; v.z = this.view.hand.z; } this.cancelDrag(); this.place(u, t, cell);
  }
  private place(u: Unit, t: Unit | null, cell: { c: number; r: number } | null): void { if (t && this.b.canMerge(u, t)) { this.merge(u, t); this.select(0); return; } if (cell && this.b.isOpen(cell.c, cell.r) && this.act({ k: 'move', a: u.uid, c: cell.c, r: cell.r })) { audio.sfx('drop'); this.select(0); if (t && t.star !== u.star) this.app.tipOnce('swap'); return; } audio.sfx('drop'); this.select(0); }
  cancelDrag(): void { this.drag = null; this.carry = 0; this.view.hand = null; this.over = null; this.root.classList.remove('dragging'); cls(this.el.trash, 'hot', false); this.showOdds(null); }
  private unlock(c: { c: number; r: number }): void { if (!this.act({ k: 'unlock', c: c.c, r: c.r })) { audio.sfx('deny'); toast([`${T('이 칸을 여는 데 금화', 'This tile costs')} ${this.b.unlockCost}`, ic('two-coins')], 1600); } }
  private give(u: Unit | null): void { const g = this.giveCharm!; if (!u) { this.stopAim(); return; } const at = g.i; this.stopAim(); audio.sfx('stamp'); this.act({ k: 'choose', i: at, o: g.o, uid: u.uid }); }

  // ───────── 글쇠, 패드
  key(e: KeyboardEvent): boolean {
    const m = topModal(); if (m) return m.onKey?.(e.key) ?? false; if (this.b.over) return false; const k = e.key.toLowerCase(), c = e.code;
    if (c === 'Space') this.summon(); else if (k === 'n' || c === 'KeyN') this.call(); else if (c === 'KeyM') this.suggest(); else if (k === '1' || k === '2' || k === '3') this.setSpeed(+k); else if (c === 'KeyQ') this.king(0); else if (c === 'KeyW') this.king(1); else if (k === 'escape') { if (this.kingAim >= 0 || this.giveCharm) this.stopAim(); else if (this.drag || this.carry) this.cancelDrag(); else if (this.view.selected) this.select(0); else this.pause(true); } else if (c === 'KeyP') this.pause(true); else if (k === 'tab') this.toggleStats(); else if ((c === 'KeyX' || k === 'delete') && this.view.selected) this.fire(this.view.selected); else if (k.startsWith('arrow')) this.step(k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0, k === 'arrowup' ? 1 : k === 'arrowdown' ? -1 : 0); else if (k === 'enter') this.cursorPress(); else return false; return true;
  }
  private step(dx: number, dz: number): void {
    if (this.view.aim && this.kingAim >= 0) { this.view.aim.x = Math.max(-3.5, Math.min(3.5, this.view.aim.x + dx * 0.7)); this.view.aim.z = Math.max(-15, Math.min(-3, this.view.aim.z - dz * 0.7)); return; }
    const c = this.cursor ?? { c: 3, r: 1 }; this.cursor = this.cursor ? { c: Math.max(0, Math.min(COLS - 1, c.c + dx)), r: Math.max(0, Math.min(ROWS - 1, c.r + dz)) } : c; this.over = this.cursor; audio.sfx('tick', { vol: 0.4 });
    const t = this.b.at(this.cursor.c, this.cursor.r), u = this.b.unit(this.carry); if (u) { this.view.hand = { uid: u.uid, x: this.cursor.c - 3, z: -this.cursor.r, vx: 0 }; this.showOdds(t && this.b.canMerge(u, t) ? u : null, t); } else this.select(t?.uid ?? 0);
  }
  private cursorPress(): void {
    if (this.view.aim && this.kingAim >= 0) { const id = this.b.conf.kings[this.kingAim]; if (this.act({ k: 'king', i: this.kingAim, x: this.view.aim.x, z: -this.view.aim.z })) this.kingCast(id); this.stopAim(); return; }
    if (!this.cursor) { this.step(0, 0); return; } const { c, r } = this.cursor, t = this.b.at(c, r) ?? null;
    if (this.kingAim >= 0) { const id = this.b.conf.kings[this.kingAim]; if (t && this.act({ k: 'king', i: this.kingAim, uid: t.uid })) this.kingCast(id); else audio.sfx('deny'); this.stopAim(); return; } if (this.giveCharm) { this.give(t); return; }
    const u = this.b.unit(this.carry); if (u) { this.carry = 0; this.view.hand = null; this.showOdds(null); this.root.classList.remove('dragging'); if (t !== u) this.place(u, t, { c, r }); return; }
    if (t) { if (t.seize > 0) { this.act({ k: 'peel', a: t.uid }); return; } this.carry = t.uid; this.select(t.uid); this.view.hand = { uid: t.uid, x: c - 3, z: -r, vx: 0 }; audio.sfx('lift'); } else if (!this.b.isOpen(c, r)) this.unlock({ c, r });
  }
  pad(k: PadKey): boolean {
    if (topModal() || this.b.over) return false; const d: Record<string, [number, number]> = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }; if (d[k]) { this.step(...d[k]); return true; }
    switch (k) { case 'a': this.cursorPress(); break; case 'b': if (this.carry) this.cancelDrag(); else if (this.kingAim >= 0 || this.giveCharm) this.stopAim(); else this.select(0); break; case 'x': this.summon(); break; case 'y': this.call(); break; case 'lb': this.king(0); break; case 'rb': this.king(1); break; case 'lt': this.suggest(); break; case 'rt': this.setSpeed((this.speed % 3) + 1); break; case 'start': this.pause(true); break; case 'back': this.toggleStats(); break; } return true;
  }
  goalsMet(): number { const st = this.b.conf.stage; let g = 0; st.goals.forEach((x, i) => { if (goalMet(x, this.b)) g |= 1 << i; }); return g; }
}
void tip;
