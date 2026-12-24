// 화면 하나를 찍는다: node tools/dev/shot.mjs <url> <out.png> [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/lib/node_modules/')('playwright');
const [url, out, w = '1600', h = '1000'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
await p.goto(url); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }).catch((e) => console.log(String(e)));
await p.waitForTimeout(300); await p.screenshot({ path: out }); await b.close();
