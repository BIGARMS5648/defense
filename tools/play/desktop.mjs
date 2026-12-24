// Starts the real desktop build, plays the first menu step, restarts it, and checks that saves survive (even with a damaged main file).
//   xvfb-run -a node tools/play/desktop.mjs [path/to/packed/executable]
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), dir = mkdtempSync(join(tmpdir(), 'bremen-')), exe = process.argv[2], errs = [], out = process.env.SHOTS;
const boot = async () => { const a = await _electron.launch({ ...(exe ? { executablePath: exe, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : { executablePath: req('electron'), args: ['.', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), env: { ...process.env, BREMEN_USER_DATA: dir } }), p = await a.firstWindow(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); await p.waitForSelector('.logo', { timeout: 40000 }); return { a, p }; };
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
let { a, p } = await boot(); ok(await p.evaluate(() => location.protocol === 'bremen:' && typeof require === 'undefined' && !!globalThis.bremen), 'page runs isolated on its own scheme'); if (out) await p.screenshot({ path: join(out, 'desktop.png') });
await p.click('.btn.primary.big', { force: true }); await p.waitForSelector('.talk'); for (let i = 0; i < 6 && await p.$('.talk'); i++) { await p.click('.talk', { force: true }); await p.waitForTimeout(120); } await p.waitForSelector('.hud'); await p.waitForTimeout(700); await a.close();
const main = join(dir, 'saves', 'main.json'); ok(readdirSync(join(dir, 'saves')).includes('main.json'), 'save file written on close'); ok(/intro/.test(readFileSync(main, 'utf8')), 'story progress is in the save');
({ a, p } = await boot()); ok(await p.evaluate(() => bremen.read('main')?.includes('intro')), 'second start reads the save'); await p.evaluate(() => bremen.write('backup', bremen.read('main'))); await a.close();
writeFileSync(main, '{"broken'); ({ a, p } = await boot()); await p.waitForTimeout(500); ok(/백업|backup/i.test(await p.evaluate(() => document.body.innerText)), 'damaged save falls back to the backup and says so'); await a.close();
console.log(errs.length ? [...new Set(errs)].slice(0, 5).join('\n') : 'no page errors');
