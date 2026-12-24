// Tiny DOM toolkit: element builder, language helper and directional focus for keyboard and gamepad.
import type { L10n } from '../sim/types';
export type Lang = 'ko' | 'en';
let lang: Lang = 'ko';
export const setLang = (l: Lang) => { lang = l; document.documentElement.lang = l; };
export const getLang = () => lang;
export const isKo = () => lang === 'ko';
export const t = (ko: string, en: string) => lang === 'ko' ? ko : en;
export const tr = (x: L10n) => x[lang];
export const num = (n: number) => Math.round(n).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
type Child = Node | string | number | null | undefined | false | Child[];
type Props = { class?: string; style?: string; title?: string; on?: Record<string, (e: never) => void>; click?: (e: MouseEvent) => void; tip?: () => Child; data?: Record<string, string>; off?: boolean; html?: string; sound?: string; aria?: string };
let clickSound: (n: string) => void = () => {}; export const onUiSound = (f: typeof clickSound) => { clickSound = f; }; export const uiSound = (n: string) => clickSound(n);
const add = (e: Element, c: Child) => { if (Array.isArray(c)) c.forEach(x => add(e, x)); else if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c)); };
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, p: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (p) { if (p.class) e.className = p.class; if (p.style) e.setAttribute('style', p.style); if (p.title) e.title = p.title; if (p.aria) e.setAttribute('aria-label', p.aria); if (p.html) e.innerHTML = p.html; if (p.data) Object.assign(e.dataset, p.data); if (p.on) for (const k in p.on) e.addEventListener(k, p.on[k] as EventListener); if (p.click) e.addEventListener('click', ev => { if ((e as unknown as HTMLButtonElement).disabled || e.classList.contains('off')) { clickSound('deny'); return; } clickSound(p.sound ?? 'click'); p.click!(ev as MouseEvent); }); if (p.off) e.classList.add('off'); if (p.tip) attachTip(e, p.tip); }
  add(e, kids); return e;
}
export const btn = (label: Child, click: () => void, cls = '', p: Props = {}) => { const b = h('button', { ...p, class: 'btn ' + cls, click }, label); b.type = 'button'; return b; };
export const clear = (e: Element) => { e.replaceChildren(); return e; };

// ───────── tooltips ─────────
let tipEl: HTMLElement | null = null, tipFor: Element | null = null;
export function hideTip() { tipEl?.remove(); tipEl = null; tipFor = null; }
function showTip(e: Element, f: () => Child) { hideTip(); const c = f(); if (!c) return; tipFor = e; tipEl = h('div', { class: 'tip' }, c); document.getElementById('ui')!.append(tipEl); const r = e.getBoundingClientRect(), t = tipEl.getBoundingClientRect(), m = 8; let x = r.left + r.width / 2 - t.width / 2, y = r.top - t.height - m; if (y < m) y = r.bottom + m; if (y + t.height > innerHeight - m) { y = Math.max(m, innerHeight - t.height - m); x = r.right + m; if (x + t.width > innerWidth - m) x = r.left - t.width - m; } tipEl.style.left = Math.max(m, Math.min(innerWidth - t.width - m, x)) + 'px'; tipEl.style.top = y + 'px'; }
export function attachTip(e: HTMLElement, f: () => Child) { let tm = 0; let armed = false; e.addEventListener('pointerenter', () => { armed = false; }); e.addEventListener('pointermove', ev => { if (armed || ev.pointerType === 'touch' || !(ev.movementX || ev.movementY)) return; armed = true; clearTimeout(tm); tm = window.setTimeout(() => e.isConnected && showTip(e, f), 220); }); e.addEventListener('pointerleave', () => { clearTimeout(tm); if (tipFor === e) hideTip(); }); e.addEventListener('focus', () => { if (padMode) showTip(e, f); }); e.addEventListener('blur', () => { if (tipFor === e) hideTip(); }); e.addEventListener('pointerdown', () => { clearTimeout(tm); hideTip(); }); }

// ───────── directional focus ─────────
let padMode = false; export const setPadMode = (v: boolean) => { if (padMode === v) return; padMode = v; document.body.classList.toggle('pad', v); if (!v) hideTip(); }; export const isPad = () => padMode;
export const focusables = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('button, [tabindex="0"], input, select')].filter(e => e.offsetParent !== null && !(e as HTMLButtonElement).disabled && !e.closest('[inert]'));
export function focusFirst(root: ParentNode) { const l = focusables(root), e = l.find(x => x.classList.contains('first')) ?? l.find(x => x.classList.contains('primary')) ?? l[0]; e?.focus({ preventScroll: true }); return e; }
export function moveFocus(root: ParentNode, dx: number, dy: number) {
  const l = focusables(root), cur = document.activeElement as HTMLElement | null; if (!cur || !l.includes(cur)) { focusFirst(root); return; } const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, bs = Infinity;
  for (const e of l) { if (e === cur) continue; const r = e.getBoundingClientRect(), ex = Math.max(r.left, Math.min(ax, r.right)), ey = Math.max(r.top, Math.min(ay, r.bottom)), cx = r.left + r.width / 2 - ax, cy = r.top + r.height / 2 - ay, along = dx ? cx * dx : cy * dy, off = dx ? Math.abs(ey - ay) : Math.abs(ex - ax); if (along < 4) continue; const s = along + off * 2.6; if (s < bs) { bs = s; best = e; } }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); clickSound('hover'); }
}
export function toast(msg: string, kind = '') { let box = document.querySelector('.toasts'); if (!box) { box = h('div', { class: 'toasts' }); document.getElementById('ui')!.append(box); } const e = h('div', { class: 'toast ' + kind }, msg); box.append(e); while (box.children.length > 4) box.firstChild!.remove(); setTimeout(() => e.classList.add('bye'), 2600); setTimeout(() => e.remove(), 3000); }

/** A controller button badge. Shown only while a gamepad is in use; PlayStation pads get their own symbols. */
const PS: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2' };
export const gp = (b: string) => h('span', { class: `gp gp-${b.toLowerCase()}`, data: { x: b, p: PS[b] ?? b } });
