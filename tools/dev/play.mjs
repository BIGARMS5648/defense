// 실제 게임을 열어 눌러 보고 찍는 도구. 다른 스크립트에서 불러 쓴다.
import { createRequire } from 'node:module';
const { chromium } = createRequire('/usr/lib/node_modules/')('playwright');
export async function open({ w = 1600, h = 900, locale = 'ko-KR', url = 'http://127.0.0.1:5173/', save, touch = false, scale = 1 } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: scale, locale, isMobile: touch }), p = await c.newPage(), errs = []; p.setDefaultTimeout(8000);
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL_|GPU stall|swiftshader/i.test(m.text()))) errs.push(m.text().slice(0, 400)); }); p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + (e.stack ?? '').slice(0, 500)));
  if (save) await p.addInitScript((s) => { if (!localStorage.getItem('fate-fixers')) localStorage.setItem('fate-fixers', s); }, JSON.stringify(save));
  await p.goto(url); await p.waitForFunction(() => window.app?.screen, null, { timeout: 60000 }); await p.waitForTimeout(400);
  return { b, p, errs, shot: (f) => p.screenshot({ path: f }), close: () => b.close() };
}
