export type Lang = 'ko' | 'en';
/** [한국어, 영어] */
export type L = readonly [string, string];
let lang: Lang = 'ko';
export const setLang = (l: Lang): void => { lang = l; };
export const getLang = (): Lang => lang;
export const tr = (s: L): string => s[lang === 'ko' ? 0 : 1];
/** {0}, {1} 자리에 값을 넣는다. */
export const fmt = (s: L, ...a: (string | number)[]): string => tr(s).replace(/\{(\d)\}/g, (_, i) => String(a[+i]));
export function num(n: number): string {
  if (n < 1000) return String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
  if (lang === 'ko') {
    if (n < 1e4) return Math.round(n).toLocaleString('en-US');
    if (n < 1e8) return `${(n / 1e4).toFixed(n < 1e5 ? 1 : 0)}만`;
    if (n < 1e12) return `${(n / 1e8).toFixed(n < 1e9 ? 1 : 0)}억`;
    return `${(n / 1e12).toFixed(1)}조`;
  }
  const u = ['K', 'M', 'B', 'T']; let i = -1; while (n >= 1000 && i < 3) { n /= 1000; i++; }
  return n.toFixed(n < 10 ? 1 : 0) + u[i];
}
