import * as THREE from 'three';
import { Audio } from './audio/audio';
import { ACHIEVEMENTS } from './data/meta';
import { load, persist, type LoadResult, type Save } from './meta/save';
import { achieve, store, systemLang } from './platform';
import { focusFirst, h, hideTip, isPad, moveFocus, onUiSound, setLang, setPadMode, t, toast, tr, uiSound } from './ui/dom';
import { initIcons, pumpIcons } from './ui/icons';
import { Hub } from './view/hub';
export interface Backdrop { scene: THREE.Scene; cam: THREE.Camera; update(dt: number): void; resize(w: number, h: number): void }
export interface Screen { el: HTMLElement; bg?: Backdrop; back?(): void; key?(code: string, e: KeyboardEvent): boolean; pad?(btn: number): boolean; axis?(x: number, y: number, dt: number): void; frame?(dt: number): void; shown?(): void; dispose?(): void; modal?: boolean }
export class App {
  readonly ren: THREE.WebGLRenderer; readonly audio = new Audio(); save: Save; status: LoadResult['status']; private locked = false; private failed = false; stack: Screen[] = []; hub!: Hub; private last = 0; private dirty = 0; private padPrev: boolean[] = []; private axisT = 0; w = 1; h = 1; fps = 60; private lowT = 0;
  constructor(canvas: HTMLCanvasElement, readonly ui: HTMLElement) {
    const r = load(store, systemLang()); this.save = r.save; this.status = r.status; this.locked = r.status === 'newer'; setLang(this.save.settings.lang); this.ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.ren.shadowMap.type = THREE.PCFShadowMap; this.ren.autoClear = true; initIcons(this.ren); onUiSound(n => this.audio.play(n)); this.applySettings(); this.resize(); addEventListener('resize', () => this.resize());
    addEventListener('keydown', e => this.onKey(e)); addEventListener('pointermove', e => { if (e.movementX || e.movementY) setPadMode(false); }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('beforeunload', () => this.flush()); document.addEventListener('visibilitychange', () => { this.audio.hush(document.hidden); if (document.hidden) this.flush(); });
  }
  start() { this.last = performance.now(); this.ren.setAnimationLoop(() => this.frame()); }
  applySettings() { const s = this.save.settings; setLang(s.lang); this.audio.volumes(s.master, s.music, s.sfx); document.documentElement.style.setProperty('--ui', String(s.uiScale)); this.ren.shadowMap.enabled = s.quality > 0; this.ren.setPixelRatio(s.quality === 0 ? Math.min(1, devicePixelRatio) * 0.8 : s.quality === 1 ? Math.min(1.25, devicePixelRatio) : Math.min(2, devicePixelRatio)); if (this.w > 1) this.resize(); }
  resize() { this.w = innerWidth; this.h = innerHeight; this.ren.setSize(this.w, this.h, false); this.hub?.resize(this.w, this.h); for (const s of this.stack) s.bg?.resize(this.w, this.h); }
  touch() { this.dirty = Math.max(this.dirty, 0.4); }
  /** A save from a newer build is left untouched on disk: this session plays on, but writes nothing. */
  flush() { if (this.dirty > 0) { this.dirty = 0; if (this.locked) return; if (persist(store, this.save)) { this.failed = false; return; } if (!this.failed) { this.failed = true; toast(t('저장하지 못했어요. 저장 공간을 확인해 주세요.', 'Could not save. Please check your storage space.'), 'red'); } this.dirty = 20; } }
  saveNow() { this.dirty = 1; this.flush(); }
  achieved(ids: string[]) { ids.forEach((id, i) => { achieve(id); const a = ACHIEVEMENTS.find(x => x.id === id); if (a) setTimeout(() => { toast('★ ' + tr(a.name), 'gold'); this.audio.play('ach'); }, 500 + i * 900); }); }
  get top() { return this.stack[this.stack.length - 1]; }
  /** Replace everything with one screen. */
  go(s: Screen) { hideTip(); while (this.stack.length) this.drop(); this.push(s); }
  push(s: Screen) { hideTip(); const p = this.top; if (p) { p.el.setAttribute('inert', ''); p.el.classList.toggle('keep', !!s.modal); } this.stack.push(s); this.ui.append(s.el); s.bg?.resize(this.w, this.h); s.shown?.(); if (isPad() || s.modal) focusFirst(s.el); }
  private drop() { const s = this.stack.pop(); s?.el.remove(); s?.dispose?.(); }
  pop() { hideTip(); this.drop(); const p = this.top; if (p) { p.el.removeAttribute('inert'); p.shown?.(); if (isPad()) focusFirst(p.el); } }
  back() { const s = this.top; if (s?.back) { uiSound('back'); s.back(); } }
  ask(title: string, body: string, yes: string, act: () => void, red = false) { const s: Screen = { modal: true, el: h('div', { class: 'screen modal' }, h('div', { class: 'panel', style: 'width:27rem' }, h('header', null, h('h2', null, title)), h('div', { class: 'in' }, h('p', null, body), h('div', { class: 'row mt', style: 'justify-content:flex-end' }, h('button', { class: 'btn ghost', click: () => this.pop() }, t('취소', 'Cancel')), h('button', { class: 'btn first ' + (red ? 'red' : 'primary'), click: () => { this.pop(); act(); } }, yes))))), back: () => this.pop() }; this.push(s); }
  private onKey(e: KeyboardEvent) {
    const s = this.top; if (!s || (e.target as HTMLElement)?.tagName === 'INPUT' && e.code !== 'Escape') return; if (s.key?.(e.code, e)) { e.preventDefault(); return; }
    if (e.code === 'Escape' || e.code === 'Backspace') { this.back(); e.preventDefault(); } const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.code]; if (d) { setPadMode(true); moveFocus(s.el, d[0], d[1]); e.preventDefault(); } if (e.code === 'F11') { e.preventDefault(); }
  }
  private pads(dt: number) {
    const g = navigator.getGamepads?.()?.find(p => p && p.connected && p.mapping === 'standard'); if (!g) return; const s = this.top; if (!s) return; const down = g.buttons.map(b => b.pressed), hit = (i: number) => down[i] && !this.padPrev[i]; const ax = Math.abs(g.axes[0]) > 0.45 ? Math.sign(g.axes[0]) : 0, ay = Math.abs(g.axes[1]) > 0.45 ? Math.sign(g.axes[1]) : 0; if (down.some(Boolean) || ax || ay) { setPadMode(true); this.audio.wake(); document.body.classList.toggle('ps', /sony|dualsense|dualshock|054c/i.test(g.id)); }
    let dx = 0, dy = 0; if (hit(14)) dx = -1; if (hit(15)) dx = 1; if (hit(12)) dy = -1; if (hit(13)) dy = 1; if (ax || ay) { if (this.axisT <= 0) { dx = ax; dy = ax ? 0 : ay; this.axisT = 0.2; } else this.axisT -= dt; } else this.axisT = 0; s.axis?.(Math.abs(g.axes[2]) > 0.2 ? g.axes[2] : 0, Math.abs(g.axes[3]) > 0.2 ? g.axes[3] : 0, dt);
    for (let i = 0; i < down.length; i++) if (hit(i) && s.pad?.(i)) { this.padPrev = down; return; } if (dx || dy) { const code = dx < 0 ? 14 : dx > 0 ? 15 : dy < 0 ? 12 : 13; if (!(ax || ay) || !s.pad?.(code)) moveFocus(s.el, dx, dy); }
    if (hit(0)) { const f = document.activeElement as HTMLElement | null; if (f && s.el.contains(f)) f.click(); else focusFirst(s.el); } if (hit(1)) this.back(); this.padPrev = down;
  }
  private frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; this.fps += (1 / Math.max(0.001, dt) - this.fps) * 0.05; if (this.dirty > 0) { this.dirty -= dt; if (this.dirty <= 0) { this.dirty = 1; this.flush(); } } if (document.hidden) return; this.pads(dt);
    pumpIcons(); for (const s of [...this.stack]) s.frame?.(dt); let bg: Backdrop | undefined; for (const s of this.stack) if (s.bg) bg = s.bg; bg ??= this.hub; if (!bg) return; bg.update(dt); this.ren.render(bg.scene, bg.cam); this.adapt(dt);
  }
  /** Lowers quality once if the machine clearly cannot keep up; the player can raise it again in settings. */
  private adapt(dt: number) { if (this.save.settings.quality === 0 || this.save.seen.includes('q')) return; this.lowT = this.fps < 32 ? this.lowT + dt : 0; if (this.lowT > 6) { this.lowT = 0; this.save.settings.quality = (this.save.settings.quality - 1) as 0 | 1; if (this.save.settings.quality === 0) this.save.seen.push('q'); this.applySettings(); this.touch(); } }
}
