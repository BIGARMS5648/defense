/** 씨앗이 같으면 항상 같은 수열을 내는 난수. 용도마다 흐름을 나눠 한쪽을 많이 써도 다른 쪽이 밀리지 않게 한다. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next(): number { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(n: number): number { return Math.floor(this.next() * n); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  weighted<T>(a: readonly T[], w: (t: T) => number): T { let r = this.next() * a.reduce((s, x) => s + w(x), 0); for (const x of a) { r -= w(x); if (r <= 0) return x; } return a[a.length - 1]; }
}
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const sub = (seed: number, tag: string): Rng => new Rng(hash(`${seed}:${tag}`));
