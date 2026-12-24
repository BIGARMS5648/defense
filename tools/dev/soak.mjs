// npm run soak: 완성본(dist)을 띄우고, 아주 단순한 봇이 화면 코드와 함께 모든 단계를 끝까지 돌린다. GPU 그리기만 건너뛴다.
// 특정 상황에서만 터지는 오류와 새는 화면 요소를 찾는다. 인자: 내 번호, 전체 갈래 수
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { open } from './play.mjs';
import { saveAt } from './saves.mjs';
const part = +process.argv[2], parts = +process.argv[3], D = new URL('../../dist', import.meta.url).pathname, port = 5300 + part;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' };
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; media-src 'self' blob: data:";
const srv = http.createServer((q, r) => {
  const f = join(D, normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
  if (!f.startsWith(D) || !existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'content-security-policy': CSP }).end(readFileSync(f));
}).listen(port, '127.0.0.1');
const g = await open({ w: 480, h: 270, url: `http://127.0.0.1:${port}/#debug`, save: saveAt(36) }), { p } = g;
const jobs = [];
for (let r = 1; r <= 6; r++) for (let s = 1; s <= 6; s++) jobs.push(`${r}-${s}`);
jobs.push('endless', 'daily', 'endless', '6-6h', '3-6h', '1-6h', 'daily', '5-6h');
const res = [], t0 = Date.now();
for (const [i, id] of jobs.entries()) {
  if (i % parts !== part) continue;
  if (Date.now() - t0 > 68000) { res.push(`${id}:skip`); continue; }
  const out = await p.evaluate(async (id) => {
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), A = window.app;
    if (id === 'endless') void A.endless(); else if (id === 'daily') void A.daily(); else void A.stage(id.replace('h', ''), id.endsWith('h') ? 5 : 0);
    for (let i = 0; i < 60; i++) { document.querySelector('.skipb')?.click(); if (A.screen?.b && !A.screen.b.over && document.querySelector('.summon')) break; await wait(100); }
    const s = A.screen, b = s.b; s.setSpeed?.(3); let n = 0, think = 0, last = null;
    const tick = A.tick; A.tick = () => {};
    try {
      while (!b.over && n++ < 9000) {
        const pick = document.querySelector('.layer.choice .pick'); if (pick) { pick.click(); if (s.giveCharm) s.give(b.units[0]); }
        else if (++think % 2 === 0 && !b.pending.length) {
          // 눈앞의 가장 단순한 판단만 한다: 겹치는 별은 합치고, 돈이 있으면 부른다
          const by = {}; let pair = null; for (const u of b.units) { if (by[u.star] && b.canMerge(by[u.star], u)) { pair = [by[u.star], u]; break; } by[u.star] ??= u; }
          if (pair && (b.units.length > 7 || pair[0].star > 1)) s.merge(pair[0], pair[1]); else if (b.gold >= b.cost && b.units.length < 14) document.querySelector('.summon').click(); else if (pair && b.units.length > 5) s.merge(pair[0], pair[1]);
          if (n % 400 === 0) { document.querySelector('.kingb')?.click(); s.cursorPress?.(); }
          for (const u of b.units) if (u.seize > 0) b.do({ k: 'peel', a: u.uid });
        }
        A.g.begin(); s.frame(1 / 15); if (n % 150 === 0) await wait(0); last = b.wave;
      }
      for (let k = 0; k < 60 && !document.querySelector('.result'); k++) { A.g.begin(); s.frame(1 / 15); if (k % 10 === 0) await wait(30); }
    } finally { A.tick = tick; }
    const ok = !!document.querySelector('.result'); await wait(50); const btn = document.querySelector('.result .btn.red'); btn?.click(); await wait(150); document.querySelector('.skipb')?.click();
    return `${id}:${b.over || 'time'}@${last + 1}${ok ? '' : '!noresult'}/${n}`;
  }, id).catch((e) => `${id}:EXC ${String(e).slice(0, 200)}`);
  res.push(out);
}
console.log(part, res.join(' ')); console.log(part, 'errs', [...new Set(g.errs)].slice(0, 6), 'nodes', await p.evaluate(() => document.querySelectorAll('*').length), 'ms', Date.now() - t0);
await g.close(); srv.close(); if (g.errs.length || res.some((x) => /EXC|noresult|time@/.test(x))) process.exitCode = 1;
