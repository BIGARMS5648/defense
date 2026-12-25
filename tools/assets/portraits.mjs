// 얼굴 그림 굽기: npm run portraits. 개발 서버를 잠깐 띄워 실제 모델을 그린 뒤 public/assets/portraits.webp로 저장한다.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import fs from 'node:fs';
let pw; for (const at of [import.meta.url, '/usr/lib/node_modules/']) { try { pw = createRequire(at)('playwright'); break; } catch { /* 다음 자리 */ } }
const srv = await createServer({ server: { port: 5199, host: '127.0.0.1' }, logLevel: 'error' }); await srv.listen();
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.goto('http://127.0.0.1:5199/tools/dev/portraits.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
const [data, index] = await p.evaluate(() => [window.data(), window.index]); fs.writeFileSync('public/assets/portraits.webp', Buffer.from(data.split(',')[1], 'base64'));
fs.writeFileSync('src/data/portraits.gen.ts', `// npm run portraits가 만든다. 얼굴 그림의 칸 번호(한 줄에 10칸).\nexport const FACES: Record<string, number> = ${JSON.stringify(index)};\n`);
console.log(Object.keys(index).length, 'faces', (fs.statSync('public/assets/portraits.webp').size / 1024).toFixed(0), 'KB'); await b.close(); await srv.close();
