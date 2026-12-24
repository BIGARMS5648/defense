import type { Act, Cond, Eff, Ev, Flag, L10n, Scope, Stat, StatusId, Tag } from '../sim/types';
export const L = (ko: string, en: string): L10n => ({ ko, en });
export const st = (s: Stat, v: number, to: Scope = 'self', c?: Cond): Eff => ({ k: 'stat', s, v, to, ...(c ? { if: c } : {}) });
export const hit = (o: Omit<Extract<Eff, { k: 'hit' }>, 'k'>): Eff => ({ k: 'hit', ...o });
export const inflict = (s: StatusId, p: number, d: number, v?: number, to: Scope = 'self'): Eff => ({ k: 'hit', st: s, p, d, v, to });
export const vs = (tag: Tag, v: number, to: Scope = 'self'): Eff => ({ k: 'vs', tag, v, to });
export const tick = (every: number, a: Act, c?: Cond): Eff => ({ k: 'tick', every, do: a, ...(c ? { if: c } : {}) });
export const on = (ev: Ev, a: Act, cd?: number, p?: number): Eff => ({ k: 'on', ev, do: a, ...(cd ? { cd } : {}), ...(p ? { p } : {}) });
export const fl = (f: Flag, to: Scope = 'self'): Eff => ({ k: 'flag', f, to });
