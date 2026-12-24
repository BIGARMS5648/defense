import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
/** src 안에서 쓰는 아이콘만 골라 작은 파일로 만든다: npm run icons */
const all = JSON.parse(readFileSync('node_modules/@iconify-json/game-icons/icons.json', 'utf8')).icons, used = new Set();
const walk = (d) => readdirSync(d).forEach((f) => { const p = `${d}/${f}`; if (statSync(p).isDirectory()) walk(p); else if (/\.ts$/.test(f) && f !== 'icons.gen.ts') for (const m of readFileSync(p, 'utf8').matchAll(/['"`]([a-z][a-z0-9-]*)['"`]/g)) if (all[m[1]]) used.add(m[1]); });
walk('src');
const out = {}; for (const n of [...used].sort()) { const d = [...all[n].body.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(''); out[n] = d; }
writeFileSync('src/data/icons.gen.ts', `/** npm run icons 가 만든 파일. 그림: game-icons.net (CC BY 3.0) */\nexport const ICONS: Record<string, string> = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`);
console.log(used.size, 'icons', JSON.stringify(out).length >> 10, 'KB');
