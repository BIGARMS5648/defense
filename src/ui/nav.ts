/** 패드와 방향키로 화면 단추 사이를 옮겨 다닌다. 맨 위에 뜬 창 안에서만 움직인다. */
const SEL = 'button:not([disabled]),input,select,[tabindex="0"]';
export const topLayer = (): HTMLElement => { const l = [...document.querySelectorAll<HTMLElement>('.layer')]; return l[l.length - 1] ?? document.body; };
const seen = (e: HTMLElement): boolean => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export function focusables(root = topLayer()): HTMLElement[] { return [...root.querySelectorAll<HTMLElement>(SEL)].filter(seen); }
export function focusFirst(root = topLayer()): void { const l = focusables(root), a = l.find((e) => e.hasAttribute('data-first')) ?? l[0]; a?.focus({ preventScroll: true }); }
export function move(dx: number, dy: number): void {
  const l = focusables(), cur = document.activeElement as HTMLElement | null; if (!cur || !l.includes(cur)) { focusFirst(); return; }
  if (cur instanceof HTMLInputElement && cur.type === 'range' && dx) { cur.stepUp(dx * 5); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, bd = 1e9;
  for (const e of l) { if (e === cur) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, along = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx); if (along < 4) continue; const d = along + side * 2.4; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
export function press(): boolean { const e = document.activeElement as HTMLElement | null; if (e && focusables().includes(e)) { e.click(); return true; } const f = topLayer().querySelector<HTMLElement>('[data-first]'); if (f && seen(f)) { f.click(); return true; } focusFirst(); return false; }
export function back(): boolean { const b = [...topLayer().querySelectorAll<HTMLElement>('[data-back]')].filter(seen).pop(); if (b) { b.click(); return true; } return false; }

export type PadKey = 'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'back' | 'start' | 'up' | 'down' | 'left' | 'right';
const MAP: PadKey[] = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start'];
/** 게임 패드를 읽어 눌린 순간만 알려 준다. 방향은 누르고 있으면 반복된다. */
export class Pad {
  private was = new Map<string, number>(); on: ((k: PadKey) => void) | null = null; active = false;
  poll(now: number): void {
    const pads = navigator.getGamepads?.() ?? []; for (const p of pads) { if (!p) continue; const down: [PadKey, boolean][] = MAP.map((k, i) => [k, !!p.buttons[i]?.pressed]); const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0; down.push(['up', !!p.buttons[12]?.pressed || y < -0.55], ['down', !!p.buttons[13]?.pressed || y > 0.55], ['left', !!p.buttons[14]?.pressed || x < -0.55], ['right', !!p.buttons[15]?.pressed || x > 0.55]);
      for (const [k, d] of down) { const id = p.index + k, t = this.was.get(id); if (!d) { this.was.delete(id); continue; } if (t === undefined) { this.was.set(id, now + 380); this.active = true; this.on?.(k); } else if (now > t && ['up', 'down', 'left', 'right'].includes(k)) { this.was.set(id, now + 110); this.on?.(k); } } }
  }
}
