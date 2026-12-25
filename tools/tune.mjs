/** npm run tune [판수]: 네 갈래로 나눠 재고, 이웃 전장끼리 고르게 다듬어 src/data/tuned.ts에 적는다. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const N = process.argv[2] ?? '20', dir = process.argv[3] ?? mkdtempSync(join(tmpdir(), 'tune-')), files = [0, 1, 2, 3].map((k) => join(dir, `t${k}.json`));
if (!process.argv[4]) await Promise.all(files.map((f, k) => new Promise((ok) => spawn('npx', ['tsx', 'tools/dev/tune.ts', N, `${k}`, '4', f], { stdio: 'inherit' }).on('close', ok))));
const raw = Object.assign({}, ...files.filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')))), ids = Array.from({ length: 64 }, (_, i) => `${Math.floor(i / 8) + 1}-${(i % 8) + 1}`), have = ids.filter((id) => raw[id]);
const target = (i) => 0.96 - 0.04 * Math.floor(i / 8) - [0, 0.005, 0.01, 0.045, 0.015, 0.02, 0.025, 0.09][i % 8], K = have.reduce((s, id) => s + raw[id][1], 0) / have.length;
// 가운데 값을 부드러운 곡선과 섞는다. 곡선은 앞뒤 네 전장을 가깝게 볼수록 무겁게 셈한 평균 기울기 맞춤이다.
const mid = ids.map((id) => raw[id]?.[0]), smooth = (i) => { let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; mid.forEach((y, j) => { if (y === undefined) return; const w = Math.exp(-(((i - j) / 5) ** 2)), x = j - i; sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y; }); const d = sw * sxx - sx * sx; return d > 1e-9 ? (sy * sxx - sx * sxy) / d : sy / sw; };
const lines = ids.map((id, i) => { const T = target(i), s = smooth(i), m = mid[i] === undefined ? s : s + (mid[i] - s) * 0.6; return `  '${id}': ${Math.exp(m - Math.log(T / (1 - T)) / K).toPrecision(4)},`; });
writeFileSync('src/data/tuned.ts', `/** npm run tune 이 만든 파일. 손으로 고치지 않는다. */\nexport const TUNED: Record<string, number> = {\n${lines.join('\n')}\n};\n`); console.log(`기울기 ${K.toFixed(2)}`, lines.filter((_, i) => i % 4 === 0).join(' '));
