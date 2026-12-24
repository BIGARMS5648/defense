// node tools/shot/page.mjs <url> <out.png> [w] [h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, w = 1280, h = 720] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(url); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }).catch(e => console.log(e.message.split('\n')[0])); await p.screenshot({ path: out }); await b.close();
