import type { App, Screen } from '../app';
import { audio } from '../audio/audio';
import { MERC, MODEL } from '../data/mercs';
import { platform } from '../platform';
import { T, h } from './dom';
export class TitleScreen implements Screen {
  readonly root: HTMLElement; private t = 0;
  constructor(private app: App) {
    const s = app.save, run = s.run, started = Object.keys(s.stages).length > 0 || s.story.length > 0; const go = (f: () => void) => () => { audio.unlock(); audio.sfx('stamp'); f(); };
    this.root = h('div.title', null, h('h1', { 'aria-label': T('팔자 고치는 용병단', 'Fate Fixers') }, h('span', null, T('팔자', 'Fate')), h('span', null, T('고치는', '')), h('span', null, T('용병단', 'Fixers'))), h('nav', null,
      run ? h('button.btn.red.big', { 'data-first': true, onclick: go(() => void app.resume()) }, T('하던 판 이어하기', 'Resume battle')) : null,
      h(`button.btn.big${run ? '' : '.red'}`, { 'data-first': !run || undefined, onclick: go(() => { if (started) app.home(); else void app.stage('1-1'); }) }, started ? T('용병단으로', 'Continue') : T('시작하기', 'Start')),
      h('button.btn', { onclick: () => { audio.sfx('tick'); app.settings(); } }, T('설정', 'Settings')), platform.desktop ? h('button.btn', { onclick: () => platform.quit() }, T('끝내기', 'Quit')) : null));
    app.g.world.set(0); audio.music('title');
  }
  resize(): void { const tall = innerHeight > innerWidth; this.app.g.shot = tall ? { pos: [0, 2.6, 8.4], look: [0, 1.15, -0.6], fov: 24 } : { pos: [0, 1.75, 7.6], look: [-1.35, 0.95, -0.6], fov: 32 }; }
  frame(dt: number): void { this.t += dt; lineup(this.app, dt, this.t, this.app.save.decks[this.app.save.deck]); }
}
/** 성벽 앞에 용병들이 모여 선 그림. 제목과 지도 화면이 함께 쓴다. */
export function lineup(app: App, dt: number, t: number, deck: string[], guests: 'all' | 'sides' = 'all'): void {
  const v = app.view, A = app.g.actors, spots: [number, number][] = [[-1.05, -0.55], [1.05, -0.6], [-2.1, -0.95], [2.1, -0.95], [-0.55, -1.75], [0.6, -1.8], [-1.7, -2.05], [1.75, -2.05]]; v.clock += dt; v.wallHit.fill(0); v.b.wall = v.b.wallMax; v.finish = null; v.drawWall(dt, t); v.p.update(dt); v.p.draw(app.g.fx, app.g.ground, app.g.top);
  deck.slice(0, 8).forEach((id, i) => { const m = MODEL[id] ?? id, [x, z] = spots[i], blob = MERC[id].blob, hop = blob ? Math.abs(Math.sin(t * 2.6 + i * 1.7)) * 0.07 : 0; A.push(m, { x, y: hop, z, rot: -x * 0.12, s: (blob ? 0.86 : 1.12) * (MERC[id].size ?? 1), sy: 1 + hop * 0.5, clip: 'idle', t: t * 0.8 + i * 0.7 }); });
  { const side = guests === 'sides'; A.push('king', { x: side ? -3.05 : 0, y: 0, z: side ? 0 : 0.25, rot: side ? 0.5 : 0.1, s: 1.2, clip: Math.sin(t * 0.35) > 0.8 ? 'cheer' : 'idle', t: t * 0.8 }); A.push('fortune', { x: 2.95, y: 0, z: 0.1, rot: -0.5, s: 1.15, clip: 'idle', t: t * 0.8 + 2 }); }
}
