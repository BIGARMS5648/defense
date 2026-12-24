// 원본 에셋(assets-src)을 게임용으로 굽는다. 원본은 저장소에 넣지 않는다(CREDITS.md 참고).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../..'), src = `${root}/assets-src`, tmp = `${src}/.bake`;
if (!existsSync(src)) { console.error('assets-src 폴더가 없습니다. CREDITS.md의 원본을 내려받아 주세요.'); process.exit(1); }
mkdirSync(tmp, { recursive: true });
const spec = execFileSync('python3', ['-I', `${root}/tools/assets/spec.py`, src, `${root}/tools/assets/slots.json`], { maxBuffer: 1e8 });
writeFileSync(`${tmp}/spec.json`, spec);
const only = process.argv.slice(2), names = Object.keys(JSON.parse(readFileSync(`${tmp}/spec.json`, 'utf8')));
const todo = only.length ? names.filter((n) => only.includes(n)) : names.filter((n) => !existsSync(`${tmp}/${n}.npz`));
const groups = [[], [], [], []]; todo.forEach((n, i) => groups[i % 4].push(n));
await Promise.all(groups.filter((g) => g.length).map((g) => new Promise((ok, no) => {
  const p = spawn('blender', ['-b', '--disable-autoexec', '-P', `${root}/tools/assets/bake.py`, '--', `${tmp}/spec.json`, tmp, ...g], { stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
  p.on('close', (c) => { if (c || /Traceback|MISSING/.test(log)) { console.error(log.slice(-3000)); no(new Error('bake')); } else ok(); });
})));
console.log(execFileSync('python3', ['-I', `${root}/tools/assets/pack.py`, tmp, `${tmp}/spec.json`, `${root}/public/assets/models`]).toString());
