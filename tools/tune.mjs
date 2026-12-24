import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
/** npm run tune: 네 갈래로 나눠 단계 난이도를 다시 잰다. */
mkdirSync('.shots', { recursive: true });
const n = process.argv[2] ?? '90';
await Promise.all([0, 1, 2, 3].map((p) => new Promise((ok, no) => spawn('npx', ['tsx', 'tools/dev/tune.ts', n, String(p), `.shots/tune${p}.json`], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('tune')) : ok())))));
const all = Object.assign({}, ...[0, 1, 2, 3].map((p) => JSON.parse(readFileSync(`.shots/tune${p}.json`, 'utf8'))));
const keys = Object.keys(all).sort();
// 첫 판은 배우는 판이다. 손이 서툴러도 성벽이 거의 깎이지 않게 낮춘다.
all['1-1'][0] = Math.round(all['1-1'][0] * 650) / 1000;
writeFileSync('src/data/tuned.ts', `/** npm run tune 이 만든 파일. 손으로 고치지 않는다. */\nexport const TUNED: Record<string, number> = {\n${keys.map((k) => `  '${k}': ${all[k][0]},`).join('\n')}\n};\n`);
console.log(keys.map((k) => `${k}:${all[k][0]}(기울기 ${all[k][1]})`).join('  '));
