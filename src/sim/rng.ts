export class Rng {
  constructor(public s: number) { this.s = s >>> 0 || 1; }
  next() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(n: number) { return Math.floor(this.next() * n); }
  chance(p: number) { return p >= 1 || this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  shuffle<T>(a: readonly T[]): T[] { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = this.int(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; }
}
/** Stable 32-bit hash so every purpose (map, shop, battle) gets its own sub-seed. */
export function hash(...parts: (string | number)[]) { let h = 2166136261; for (const c of parts.join('/')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
