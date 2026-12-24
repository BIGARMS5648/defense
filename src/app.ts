import { setLang, tr } from './core/i18n';
import { audio } from './audio/audio';
import { MODEL } from './data/mercs';
import { SCENES, TIPS } from './data/story';
import { townConf } from './data/town';
import { dailyConf, endlessConf, note, paljasOf, relicsOf, settle, stageConf, today } from './meta/progress';
import { migrate, newSave, type Save, type Suspended } from './meta/save';
import { platform } from './platform';
import type { BattleConf } from './sim/battle';
import { Battle } from './sim/battle';
import { T, face, h, clearToasts, toast } from './ui/dom';
import { back, move, Pad, press, type PadKey } from './ui/nav';
import { closeAll, confirmBox, modals, topModal } from './ui/modal';
import { BattleScreen, type BattleOpts } from './ui/battle';
import { Home, type Tab } from './ui/home';
import { StoryScreen } from './ui/story';
import { resultModal } from './ui/result';
import { helpModal, settingsModal } from './ui/settings';
import { TitleScreen } from './ui/title';
import { BattleView } from './view/battleview';
import type { ModelStore } from './view/models';
import { Stage } from './view/stage';

export interface Screen { root: HTMLElement; frame(dt: number): void; leave?(): void; pad?(k: PadKey): boolean; key?(e: KeyboardEvent): boolean; resize?(): void }
const wait = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

export class App {
  save: Save = newSave(); screen: Screen | null = null; readonly g: Stage; readonly view: BattleView; private pad = new Pad(); private lastT = 0; private writing = false; private dirty = false; private hasSave = false; fps = 60;
  constructor(readonly canvas: HTMLCanvasElement, readonly ui: HTMLElement, readonly store: ModelStore) {
    this.g = new Stage(canvas, store); this.view = new BattleView(this.g, new Battle(stageConf(this.save, '1-1', 0, 1)));
    addEventListener('resize', () => this.resize()); addEventListener('keydown', (e) => this.key(e)); this.pad.on = (k) => { document.body.classList.add('pad'); this.padKey(k); }; addEventListener('pointermove', () => document.body.classList.remove('pad'), { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.screen instanceof BattleScreen) { this.screen.keep(); if (this.save.settings.autoPause) this.screen.pause(true); } this.persist(true); audio.duck(true); } else audio.duck(this.screen instanceof BattleScreen && this.screen.paused); });
    addEventListener('pagehide', () => { if (this.screen instanceof BattleScreen) this.screen.keep(); this.persist(true); });
  }
  async boot(): Promise<void> { let t: string | null = null; try { t = await platform.store.load(); } catch { /* 처음 하는 것으로 본다 */ } this.hasSave = !!t; try { this.save = t ? migrate(JSON.parse(t)) : newSave(platform.lang()); } catch { this.save = newSave(platform.lang()); } for (const id of this.save.ach) platform.achieve(id); this.apply(); this.resize(); await this.store.ready([...this.g.world.models(0), 'king', 'fortune', ...this.save.decks[this.save.deck].map((d) => MODEL[d] ?? d)]); this.title(); requestAnimationFrame((x) => this.loop(x)); }
  get returning(): boolean { return this.hasSave; }
  apply(): void { const s = this.save.settings; setLang(s.lang); document.documentElement.lang = s.lang; audio.setVolume(s.music, s.sfx); this.g.shakeScale = s.shake; this.view.numbers = s.numbers; this.view.flashK = s.flash ? 1 : 0.25; if (this.g.quality !== s.quality) { this.g.quality = s.quality; this.resize(); } }
  resize(): void {
    const w = innerWidth, hh = innerHeight, tall = hh > w * 1.05; const fs = tall ? Math.max(11.5, Math.min(w / 26, hh / 46)) : Math.max(11, Math.min(w / 100, hh / 54, 30)); document.documentElement.style.fontSize = `${fs}px`; document.body.classList.toggle('tall', tall); this.g.resize(w, hh, devicePixelRatio || 1); this.screen?.resize?.();
  }
  private loop(t: number): void { requestAnimationFrame((x) => this.loop(x)); const dt = Math.min(0.1, (t - this.lastT) / 1000 || 0.016); this.lastT = t; this.fps += (1 / Math.max(0.001, dt) - this.fps) * 0.05; this.pad.poll(t); this.tick(dt); }
  tick(dt: number): void { this.g.update(dt); this.g.begin(); this.screen?.frame(dt); this.g.render(); }
  show(s: Screen): void { this.screen?.leave?.(); closeAll(); if (this.screen instanceof BattleScreen) clearToasts(); this.screen = s; this.ui.replaceChildren(s.root); s.root.classList.add('layer'); this.g.shot = null; s.resize?.(); this.g.cut(); }
  /** 저장은 겹치지 않게 하나씩 쓴다. */
  persist(now = false): void { this.dirty = true; if (this.writing && !now) return; this.writing = true; this.dirty = false; void platform.store.save(JSON.stringify(this.save)).catch(() => toast(T('저장하지 못했다. 저장 공간을 확인한다.', 'Could not save. Check your disk space.'), 4000)).finally(() => { this.writing = false; if (this.dirty) this.persist(); }); }

  get inBattle(): boolean { return this.screen instanceof BattleScreen; }
  /** 언어를 바꾼 뒤 지금 화면을 새 글로 다시 그린다. */
  reopen(): void { if (this.screen instanceof Home) this.show(new Home(this, this.screen.tab)); else if (this.screen instanceof TitleScreen) this.title(); }
  title(): void { this.show(new TitleScreen(this)); }
  home(tab: Tab = 'map'): void { this.persist(); this.show(new Home(this, tab)); }
  settings(): void { settingsModal(this); } help(): void { helpModal(); }
  ask(text: string, yes: string, f: () => void): void { confirmBox(text, yes, T('그만두기', 'Cancel'), f); }
  seenRaw(k: string): boolean { if (this.save.seen.includes(k)) return false; this.save.seen.push(k); return true; }
  seen(kind: 'fusedKinds' | 'legendKinds', id: string): void { note(this.save, kind, id); } seenMerc(id: string): void { this.seenRaw(`merc:${id}`); }
  tipOnce(id: string): void { const t = TIPS[id]; if (t && this.seenRaw(`tip:${id}`)) toast([face('fortune'), h('span', null, tr(t))], 7500, 'tipt'); }

  // ───────── 판 시작과 끝
  async loading<R>(f: () => Promise<R>): Promise<R> { const e = h('div.loading', null, h('div.lslip', null, h('b', null, T('부적 쓰는 중', 'Writing a talisman')))); document.body.append(e); try { await wait(30); return await f(); } finally { e.classList.add('out'); setTimeout(() => e.remove(), 220); } }
  async begin(o: BattleOpts): Promise<void> { await this.loading(() => this.store.ready([...BattleScreen.models(o.conf), ...this.g.world.models(o.conf.stage.region)])); this.show(new BattleScreen(this, o)); }
  async stage(id: string, hard = 0): Promise<void> { const sc = SCENES[`open:${id}`]; if (sc && !hard) await this.story(sc.id); await this.begin({ mode: 'stage', stage: id, hard, conf: stageConf(this.save, id, hard, (Math.random() * 2 ** 31) | 0), town: { ...this.save.town } }); }
  async endless(): Promise<void> { await this.begin({ mode: 'endless', stage: 'endless', hard: 0, conf: endlessConf(this.save, (Math.random() * 2 ** 31) | 0), town: { ...this.save.town } }); }
  async daily(day = today()): Promise<void> { await this.begin({ mode: 'daily', stage: 'daily', hard: 0, conf: dailyConf(day), town: {}, day }); }
  confOf(r: Suspended): BattleConf { if (r.mode === 'daily') return { ...dailyConf(r.stage), seed: r.seed }; const base = r.mode === 'endless' ? endlessConf(this.save, r.seed) : stageConf(this.save, r.stage, r.hard, r.seed); return { ...base, deck: r.deck, kings: r.kings, ...townConf(r.town), paljas: paljasOf(this.save), relics: relicsOf(this.save) }; }
  async resume(): Promise<void> { const r = this.save.run; if (!r) return; await this.begin({ mode: r.mode, stage: r.stage, hard: r.hard, conf: this.confOf(r), resume: { log: [...r.log], tick: r.tick }, town: r.town, day: r.mode === 'daily' ? r.stage : undefined }); }
  async story(id: string): Promise<void> { const sc = SCENES[id]; if (!sc || this.save.story.includes(id)) return; await this.loading(() => this.store.ready([...StoryScreen.models(sc), ...this.g.world.models(sc.region)])); await new Promise<void>((ok) => this.show(new StoryScreen(this, sc, ok))); this.save.story.push(id); this.persist(); }
  finish(s: BattleScreen): void { this.save.run = null; const r = settle(this.save, s.b, s.o.mode, s.o.day); for (const a of r.ach) platform.achieve(a.id); this.persist(); resultModal(this, s, r); }
  /** 결과를 보고 나면: 이야기 → 구인 공고 → 지도 */
  async after(id: string | null, next: 'home' | 'again', o?: BattleOpts): Promise<void> {
    if (id && SCENES[`won:${id}`]) await this.story(`won:${id}`); if (next === 'again' && o) { if (o.mode === 'endless') await this.endless(); else if (o.mode === 'daily') await this.daily(o.day); else await this.stage(o.stage, o.hard); return; } this.home(o?.mode === 'stage' || !o ? 'map' : 'modes');
  }

  // ───────── 글쇠와 패드
  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target as HTMLElement; if (t instanceof HTMLInputElement && t.type === 'text') return; audio.unlock(); if (e.key === 'F11') { e.preventDefault(); this.save.settings.fullscreen = !this.save.settings.fullscreen; platform.fullscreen(this.save.settings.fullscreen); return; }
    const onBtn = t instanceof HTMLButtonElement && t.matches(':focus-visible') && (e.key === 'Enter' || e.code === 'Space'); if (onBtn && (modals() || !(this.screen instanceof BattleScreen))) return;
    if (this.screen?.key?.(e)) { e.preventDefault(); return; }
    const d: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }; if (d[e.key]) { e.preventDefault(); move(...d[e.key]); } else if (e.key === 'Escape') { e.preventDefault(); back(); } else if (e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); press(); } else if (e.code === 'Space' && !topModal()) e.preventDefault();
  }
  private padKey(k: PadKey): void { if (this.screen?.pad?.(k)) return; const d: Record<string, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }; if (d[k]) move(...d[k]); else if (k === 'a') press(); else if (k === 'b' || k === 'start') back(); }
}
