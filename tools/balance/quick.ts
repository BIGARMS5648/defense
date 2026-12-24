import { STAGES } from '../../src/data/stages';
import { trial } from './lab';
const t0 = Date.now(); const pick = process.argv.slice(2);
for (const s of STAGES.filter(s => pick.length ? pick.includes(s.id) : s.n % 5 === 0)) { const out = [0.6, 1, 1.6, 2.5, 4].map(p => { const r = trial(s, 6, p); return `${p}:${Math.round(r.win * 100)}%/${Math.round(r.t)}s/${Math.round(r.base * 100)}`; }); console.log(s.id.padEnd(5), s.goal.k.padEnd(8), out.join('  ')); }
console.log('ms', Date.now() - t0);
