import { tr, type L } from '../core/i18n';
import { ICONS } from '../data/icons.gen';
import { FACES } from '../data/portraits.gen';
export type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, unknown> | null;
const NS = 'http://www.w3.org/2000/svg';
export const T = (ko: string, en: string): string => tr([ko, en]);
export { tr, type L };
/** h('button.btn.red', { onclick }, '글') 처럼 쓴다. */
export function h(sel: string, props?: Props, ...kids: Kid[]): HTMLElement {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) (e as unknown as Record<string, unknown>)[k] = v; else if (k === 'html') e.innerHTML = String(v); else if (k === 'tip') tip(e, v as () => Kid); else if (k === 'cls') e.className += ` ${String(v)}`; else e.setAttribute(k, v === true ? '' : String(v)); }
  if (tag === 'button' && !e.hasAttribute('type')) e.setAttribute('type', 'button'); add(e, kids); return e;
}
export function add(e: Element, kids: Kid[]): void { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(e, k); else e.append(k instanceof Node ? k : String(k)); } }
export function ic(name: string, cls = ''): SVGSVGElement { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 512 512'); s.setAttribute('class', `ic ${cls}`); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name] ?? ''); if (!ICONS[name]) console.warn('아이콘 없음', name); s.append(p); return s; }
export function face(id: string, cls = ''): HTMLElement { const i = FACES[id] ?? 0, rows = Math.ceil(Object.keys(FACES).length / 8); return h(`i.face${cls ? `.${cls.split(' ').join('.')}` : ''}`, { style: `background-position:${((i % 8) / 7) * 100}% ${(Math.floor(i / 8) / (rows - 1)) * 100}%` }); }
export const stars = (n: number, cls = ''): HTMLElement => h(`span.stars.s${n}${cls ? `.${cls}` : ''}`, { 'aria-label': `${n}★` }, Array.from({ length: n }, () => h('b')));
export function set(e: Element, text: string | number): void { const s = String(text); if (e.textContent !== s) e.textContent = s; }
export function cls(e: Element, name: string, on: boolean): void { if (e.classList.contains(name) !== on) e.classList.toggle(name, on); }
export function css(e: HTMLElement, k: string, v: string): void { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); }
export function fill(e: Element, ...kids: Kid[]): void { e.replaceChildren(); add(e, kids); }

// ── 풍선 도움말: 마우스를 올리거나 손가락으로 누르면 뜬다.
let tipBox: HTMLElement | null = null, tipFor: HTMLElement | null = null;
export function hideTip(): void { tipBox?.remove(); tipBox = null; tipFor = null; }
export function tip(e: HTMLElement, f: () => Kid): void {
  const show = (): void => { const k = f(); if (!k) return; hideTip(); tipFor = e; tipBox = h('div.tip', null, k); document.body.append(tipBox); const a = e.getBoundingClientRect(), b = tipBox.getBoundingClientRect(), g = 8; let x = a.left + a.width / 2 - b.width / 2, y = a.top - b.height - g; if (y < 6) y = a.bottom + g; if (y + b.height > innerHeight - 6) { y = Math.max(6, Math.min(innerHeight - b.height - 6, a.top + a.height / 2 - b.height / 2)); x = a.left > innerWidth / 2 ? a.left - b.width - g : a.right + g; } tipBox.style.left = `${Math.max(6, Math.min(innerWidth - b.width - 6, x))}px`; tipBox.style.top = `${y}px`; };
  e.addEventListener('pointerenter', (p) => { if (p.pointerType === 'mouse') show(); }); e.addEventListener('pointerleave', () => { if (tipFor === e) hideTip(); }); e.addEventListener('focus', () => { if (e.matches(':focus-visible')) show(); }); e.addEventListener('blur', () => { if (tipFor === e) hideTip(); });
  e.addEventListener('pointerup', (p) => { if (p.pointerType !== 'mouse' && !(e instanceof HTMLButtonElement)) { if (tipFor === e) hideTip(); else show(); } });
}
addEventListener('pointerdown', (p) => { if (tipFor && !tipFor.contains(p.target as Node)) hideTip(); }, true);

/** 색종이처럼 위에 떠서 저절로 사라지는 알림 */
/** 화면이 바뀌면 앞 화면의 안내를 걷는다. */
export const clearToasts = (): void => { document.querySelector('.toasts')?.replaceChildren(); };
export function toast(kid: Kid, ms = 2600, c = ''): void { let box = document.querySelector('.toasts'); if (!box) document.body.append((box = h('div.toasts', { role: 'status' }))); const e = h(`div.toast${c ? `.${c}` : ''}`, null, kid); box.append(e); while (box.children.length > 4) box.firstElementChild!.remove(); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 260); }, ms); }
