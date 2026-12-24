/** 무작위 명단으로 많은 판을 돌려 용병, 팔자, 유물, 특별 칸 하나하나가 버틴 웨이브를 얼마나 늘리는지 회귀로 구한다.
 *  npx tsx tools/dev/weights.ts 갈래(0~3) 초 파일   /   npx tsx tools/dev/weights.ts report 파일들 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Battle } from '../../src/sim/battle';
import { Bot } from '../../src/sim/bot';
import { STAGES } from '../../src/data/stages';
import { ROSTER } from '../../src/data/mercs';
import { Rng } from '../../src/core/rng';
interface Row { deck: string[]; pal: string[]; rel: string[]; y: number; dealt: Record<string, number>; st: string }
const [mode = '0', sec = '45', file = '.shots/w0.json'] = process.argv.slice(2);
if (mode !== 'report') {
  const part = +mode, t0 = Date.now(), rows: Row[] = []; let k = 0;
  while (Date.now() - t0 < +sec * 1000) {
    const seed = part * 100000 + ++k, r = new Rng(seed), si = [8, 13, 15, 20, 26, 28, 31, 32][k % 8], st = { ...STAGES[si], hp: STAGES[si].hp * 0.45 }; const deck = r.shuffle([...ROSTER]).slice(0, 8);
    const b = new Battle({ deck: deck.map((id) => ({ id, lv: 6, perk: 1 })), kings: ['thunder', 'patch'], wall: 130, gold: 15, atk: 0.2, seed, stage: st, hard: 0, endless: true }), bot = new Bot(1);
    while (!b.over && b.time < 1100) { bot.think(b); b.step(); b.ev.length = 0; }
    rows.push({ deck, pal: [...b.pool], rel: [...b.relics], y: b.wave + (b.enemies.length ? 0 : 0.5), dealt: b.dealt, st: st.id });
  }
  writeFileSync(file, JSON.stringify(rows)); console.log(part, rows.length, '판');
} else {
  const rows: Row[] = process.argv.slice(3).flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))); const n = rows.length; const stm: Record<string, number[]> = {}; rows.forEach((r) => (stm[r.st] ??= []).push(r.y)); const mean = (a: number[]): number => a.reduce((p, c) => p + c, 0) / a.length;
  const y = rows.map((r) => r.y - mean(stm[r.st])), sd = Math.sqrt(mean(y.map((v) => v * v))); console.log(`${n}판, 평균 ${mean(rows.map((r) => r.y)).toFixed(1)} 웨이브, 흩어짐 ${sd.toFixed(2)}`);
  const eff = (name: string, get: (r: Row) => string[]): void => { const ids = [...new Set(rows.flatMap(get))].sort(); const out = ids.map((id) => { const w: number[] = [], o: number[] = []; rows.forEach((r, i) => (get(r).includes(id) ? w : o).push(y[i])); return [id, mean(w) - (o.length ? mean(o) : 0), sd * Math.sqrt(1 / w.length + 1 / Math.max(1, o.length)), w.length] as const; }).sort((a, b) => b[1] - a[1]); console.log(`\n${name}`); console.log(out.map(([id, v, se, c]) => `${id} ${v >= 0 ? '+' : ''}${v.toFixed(2)}±${se.toFixed(2)}${name === '유물' ? `(${c})` : ''}`).join('  ')); };
  eff('용병', (r) => r.deck); eff('팔자', (r) => r.pal); eff('유물', (r) => r.rel);
  const share: Record<string, number[]> = {}; for (const r of rows) { const t = Object.values(r.dealt).reduce((a, b) => a + b, 0); for (const id of r.deck) (share[id] ??= []).push((r.dealt[id] ?? 0) / t); } console.log('\n피해 몫(명단에 있을 때)'); console.log(Object.entries(share).map(([k, v]) => [k, mean(v)] as const).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join('  '));
}
