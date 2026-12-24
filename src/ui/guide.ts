import type { Ev } from '../sim/battle';
import type { BattleScreen } from './battle';
import { T, cls, face, fill, h, ic } from './dom';
/** 첫 판 안내. 말로 길게 설명하지 않고, 지금 할 일 하나만 짚어 준다. */
export class Guide {
  step = 0; freeze = false; private t = 0; private hand: HTMLElement | null = null; private on: boolean;
  constructor(private s: BattleScreen) { this.on = s.o.mode === 'stage' && s.o.stage === '1-1' && !s.app.save.seen.includes('tut') && !s.o.resume; if (this.on) { this.go(1); this.freeze = true; } }
  private box(ko: string, en: string, at = ''): void { const g = this.s.root.querySelector<HTMLElement>('.guide')!; fill(g, face('fortune'), h('p', null, T(ko, en)), h('button.skip', { onclick: () => this.end() }, T('안내 끄기', 'Skip tips'))); g.className = `guide ${at}`; }
  private mark(sel: string | null): void { for (const e of this.s.root.querySelectorAll('.glow')) e.classList.remove('glow'); if (sel) this.s.root.querySelector(sel)?.classList.add('glow'); }
  private go(n: number): void {
    this.step = n; this.t = 0; this.mark(null); this.hand?.remove(); this.hand = null;
    if (n === 1) { this.box('소환 부적을 눌러 용병을 세 명 부르자. 누가 올지는 나도 몰라.', 'Press the summon talisman to call three mercenaries. Even I cannot tell who will come.'); this.mark('.summon'); }
    if (n === 2) { this.box('별이 같은 두 용병을 끌어다 겹치면 합쳐져. 놓기 전에 누가 나올지 확률이 보여.', 'Drag one mercenary onto another with the same stars to merge. The odds appear before you let go.'); this.hand = h('div.ghand', null, ic('hand')); this.s.root.append(this.hand); }
    if (n === 3) { this.freeze = false; this.box('별이 오르고, 붙어 있던 팔자도 물려받았어. 이제 손님을 받아 보자.', 'Its star went up and its Fates carried over. Now let the guests in.'); this.mark('.call'); }
    if (n === 4) { this.box('금화가 모이면 또 부르고 또 합쳐. 칼과 방패는 앞줄, 활과 주문은 뒷줄이 좋아.', 'Summon and merge again as gold comes in. Blades and shields up front, bows and spells behind.'); }
  }
  private end(): void { this.on = false; this.freeze = false; this.mark(null); this.hand?.remove(); this.hand = null; cls(this.s.root.querySelector('.guide')!, 'hide', true); if (!this.s.app.save.seen.includes('tut')) { this.s.app.save.seen.push('tut'); this.s.app.persist(); } }
  event(e: Ev): void { if (!this.on) return; if (this.step === 1 && this.s.b.units.length >= 3) this.go(2); if (this.step === 2 && e.t === 'merge') this.go(3); if (this.step === 3 && e.t === 'wave') this.go(4); }
  update(dt: number): void {
    const b = this.s.b, A = this.s.app; if (!this.on) { if (b.wave >= 1 && b.gold >= b.unlockCost + 20 && b.units.length > 9) A.tipOnce('lock'); if (b.wave >= 0 && b.time > 6 && b.tileKind.some(Boolean)) A.tipOnce('tile'); if (b.enemies.some((e) => e.def.traits.includes('fly'))) A.tipOnce('fly'); if (b.enemies.some((e) => e.def.traits.includes('armor'))) A.tipOnce('armor'); if (b.enemies.some((e) => e.boss)) A.tipOnce('aim'); return; }
    this.t += dt; if (this.step === 4 && this.t > 11) this.end();
    if (this.step === 2 && this.hand) { const p = this.s.best(); if (!p) return; const g = A.g, a = g.project(p[0].x, 0.5, -p[0].z), c = g.project(p[1].x, 0.5, -p[1].z), k = Math.min(1, Math.max(0, (this.t % 1.9) / 1.2)), e = k * k * (3 - 2 * k); this.hand.style.transform = `translate(${a.x + (c.x - a.x) * e}px,${a.y + (c.y - a.y) * e}px)`; this.hand.style.opacity = this.s.root.classList.contains('dragging') ? '0' : '1'; }
  }
}
