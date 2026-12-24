import { add, h, type Kid } from './dom';
import { focusFirst } from './nav';
import { audio } from '../audio/audio';
export interface Modal { el: HTMLElement; body: HTMLElement; close(): void; onKey: ((k: string) => boolean) | null }
const stack: Modal[] = [];
export const modals = (): number => stack.length;
export const topModal = (): Modal | undefined => stack[stack.length - 1];
/** 화면 위에 뜨는 창. 닫으면 아래 창으로 초점이 돌아간다. */
export function modal(kids: Kid, o: { cls?: string; back?: (() => void) | false; onClose?: () => void } = {}): Modal {
  const was = document.activeElement as HTMLElement | null, body = h(`div.sheet`, { role: 'dialog', 'aria-modal': 'true' }), el = h(`div.layer.modal${o.cls ? `.${o.cls}` : ''}`, null, body); add(body, [kids]);
  const m: Modal = { el, body, onKey: null, close: () => { const i = stack.indexOf(m); if (i < 0) return; stack.splice(i, 1); el.classList.add('out'); el.classList.remove('layer'); setTimeout(() => el.remove(), 160); if (was?.isConnected) was.focus({ preventScroll: true }); o.onClose?.(); } };
  if (o.back !== false) { const b = h('button.x', { 'data-back': true, 'aria-label': '닫기', onclick: () => { audio.sfx('back'); if (o.back) o.back(); else m.close(); } }, '×'); body.append(b); el.addEventListener('pointerdown', (e) => { if (e.target === el) b.click(); }); }
  document.body.append(el); stack.push(m); requestAnimationFrame(() => focusFirst(el)); return m;
}
export function confirmBox(text: Kid, yes: string, no: string, f: () => void): void {
  const m = modal([h('p.ask', null, text), h('div.row.center', null, h('button.btn.red', { 'data-first': true, onclick: () => { m.close(); f(); } }, yes), h('button.btn', { 'data-back': true, onclick: () => m.close() }, no))], { cls: 'small' });
}
export function closeAll(): void { for (const m of [...stack].reverse()) m.close(); }
