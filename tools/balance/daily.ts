// Finds, for each of the 180 daily programmes, the enemy strength at which about two in three bot runs win, then writes src/data/daily.json.
//   npx tsx tools/balance/daily.ts <part> <parts>   writes one slice to $OUT/daily-<part>.json      npx tsx tools/balance/daily.ts join <parts>
import { readFileSync, writeFileSync } from 'node:fs';
import { DAILY_COUNT, dailyConfig } from '../../src/meta/tour';
import { play } from './lab';
const [a, b] = process.argv.slice(2), dir = process.env.OUT ?? '/tmp', dayOf = (i: number) => new Date(i * 864e5).toISOString().slice(0, 10);
if (a === 'join') { const all: number[] = []; for (let k = 0; k < +b; k++) for (const [i, v] of JSON.parse(readFileSync(`${dir}/daily-${k}.json`, 'utf8')) as [number, number][]) all[i] = v; if (all.length !== DAILY_COUNT || all.includes(undefined as never)) throw new Error('a slice is missing'); writeFileSync('src/data/daily.json', JSON.stringify(all) + '\n'); const s = [...all].sort((x, y) => x - y); console.log('written, strength from', s[0], 'middle', s[90], 'to', s[179]); }
else {
  const out: [number, number][] = [], times: number[] = []; let final = 0, runs = 0, never = 0; for (let i = +a; i < DAILY_COUNT; i += +b) {
    const wins = (m: number) => [0, 1, 2].reduce((n, k) => n + +play(dailyConfig(dayOf(i), m), k, 300).win, 0); let lo = 0.35, hi = 3.2; for (let s = 0; s < 5; s++) { const m = Math.sqrt(lo * hi); if (wins(m) >= 2) lo = m; else hi = m; }
    let m = +(lo * 0.94).toFixed(2), rs = [0, 1, 2].map(k => play(dailyConfig(dayOf(i), m), k, 300)); while (!rs.some(r => r.win) && m > 0.3) { m = +(m * 0.85).toFixed(2); rs = [0, 1, 2].map(k => play(dailyConfig(dayOf(i), m), k, 300)); }
    out.push([i, m]); runs += 3; const w = rs.filter(r => r.win).length; final += w; if (!w) never++; times.push(...rs.map(r => r.t)); }
  writeFileSync(`${dir}/daily-${a}.json`, JSON.stringify(out)); times.sort((x, y) => x - y); console.log(`part ${a}: win ${Math.round(final / runs * 100)}%, unwinnable ${never}/${out.length}, seconds ${[0.1, 0.5, 0.9].map(q => Math.round(times[Math.floor(times.length * q)])).join(' / ')}`);
}
