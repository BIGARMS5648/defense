import { tr } from '../core/i18n';
import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { BOSS } from '../data/enemies';
import { MERC, MODEL } from '../data/mercs';
import { NAMES, type Scene } from '../data/story';
import { T, fill, h, set } from './dom';
const nameOf = (id: string): string => tr(NAMES[id] ?? BOSS[id]?.name ?? MERC[id]?.name ?? ['', '']);
const modelOf = (id: string): string => BOSS[id]?.model ?? MODEL[id] ?? id;
/** 두 인물이 성벽 앞에서 주고받는 이야기 */
export class StoryScreen implements Screen {
  readonly root: HTMLElement; private i = -1; private t = 0; private lineT = 0; private shown = 0; private box = h('div.talk'); private text = h('p'); private name = h('b'); private done = false;
  static models(s: Scene): string[] { return s.cast.map(modelOf).concat('p_barrier_half', 'p_column', 'p_pillar', 'p_banner_red'); }
  constructor(private app: App, private s: Scene, private end: () => void) {
    this.root = h('div.story', { onclick: () => this.next() }, this.box, h('button.btn.skipb', { onclick: (e: Event) => { e.stopPropagation(); this.finish(); }, 'data-back': true }, T('건너뛰기', 'Skip'))); fill(this.box, this.name, this.text, h('i.more')); app.g.world.set(s.region); audio.music('story'); this.next();
  }
  resize(): void { const tall = innerHeight > innerWidth; this.app.g.shot = { pos: [0, 1.75, tall ? 6.8 : 5.6], look: [0, tall ? 0.1 : 0.42, -0.4], fov: 27 }; }
  private next(): void { if (this.done) return; const full = this.i >= 0 ? tr(this.s.lines[this.i].say) : ''; if (this.i >= 0 && this.shown < full.length) { this.shown = full.length; return; } this.i++; if (this.i >= this.s.lines.length) { this.finish(); return; } const l = this.s.lines[this.i]; this.shown = 0; this.lineT = 0; set(this.name, nameOf(l.who)); this.box.className = `talk ${l.who === this.s.cast[0] ? 'l' : 'r'}`; audio.sfx(BOSS[l.who] ? 'talk2' : 'talk'); }
  private finish(): void { if (this.done) return; this.done = true; this.end(); }
  key(e: KeyboardEvent): boolean { if (e.key === 'Enter' || e.code === 'Space') { this.next(); return true; } return false; }
  pad(k: string): boolean { if (k === 'a') { this.next(); return true; } return false; }
  frame(dt: number): void {
    this.t += dt; this.lineT += dt; const l = this.s.lines[Math.min(this.i, this.s.lines.length - 1)], full = tr(l.say); this.shown = Math.min(full.length, this.shown + dt * 42); set(this.text, full.slice(0, Math.floor(this.shown))); this.box.classList.toggle('ready', this.shown >= full.length); this.app.view.clock += dt; this.app.view.wallHit.fill(0); this.app.view.b.wall = this.app.view.b.wallMax; this.app.view.finish = null; this.app.view.drawWall(dt, this.t); this.app.view.p.update(dt); this.app.view.p.draw(this.app.g.fx, this.app.g.ground, this.app.g.top); const A = this.app.g.actors;
    this.s.cast.forEach((id, i) => { const m = modelOf(id), talk = l.who === id, boss = !!BOSS[id], act = talk && l.act && A.hasClip(m, l.act) ? l.act : A.hasClip(m, 'idle') ? 'idle' : 'walk', hop = talk && this.shown < full.length ? Math.abs(Math.sin(this.t * 9)) * 0.06 : 0; A.push(m, { x: i ? 1.12 : -1.12, y: hop + (BOSS[id]?.fly ? 0 : 0), z: boss ? -0.35 : 0, rot: (i ? -1 : 1) * 0.55, s: boss ? 1.7 : 1.25, sy: 1 + hop * 0.6, clip: act, t: act === 'idle' ? this.t * 0.8 + i : this.lineT, loop: act === 'idle' || act === 'walk' || act === 'cheer' || act === 'sad', tint: talk ? undefined : [0.72, 0.68, 0.84, 0.45] }); });
  }
}
