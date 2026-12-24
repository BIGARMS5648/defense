// Shared by every play script: starts its own dev server on a free port, opens the game, collects errors, and shuts both down.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
export async function open(o = {}) {
  const out = o.out ?? process.env.SHOTS ?? '/tmp/shots'; mkdirSync(out, { recursive: true });
  const srv = process.env.URL ? null : await createServer({ logLevel: 'error', server: { port: 0, strictPort: false, hmr: false, watch: null } }); if (srv) await srv.listen(); const url = process.env.URL ?? `http://127.0.0.1:${srv.httpServer.address().port}/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: o.w ?? 1280, height: o.h ?? 720 }, locale: o.en ? 'en-US' : 'ko-KR' }); if (o.init) await ctx.addInitScript(o.init, o.arg); const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('PAGE ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 5).join('|'))); p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|AudioContext/.test(m.text()))) errs.push(m.type() + ' ' + m.text().slice(0, 300)); });
  await p.goto(url + (o.path ?? '')); if (!o.path) await p.waitForSelector('.logo', { timeout: 60000 }); if (o.low) await p.evaluate(() => { app.save.settings.quality = 0; app.applySettings(); app.adaptive = false; });
  return { b, p, errs, url, out, shot: n => p.screenshot({ path: `${out}/${n}.png` }), wait: ms => p.waitForTimeout(ms), go: (f, a) => p.evaluate(f, a), done: async () => { console.log(errs.length ? [...new Set(errs)].slice(0, 8).join('\n') : 'no errors'); await b.close(); await srv?.close(); } };
}
/** Fills the profile as if `n` stages were cleared. `rich` adds money, evolutions and town levels for looking at late screens. */
export const profile = (p, n, rich = false) => p.evaluate(async ([n, rich]) => {
  const S = await import('/src/data/stages.ts'), P = await import('/src/data/progress.ts'), R = await import('/src/data/relics.ts'), V = await import('/src/meta/save.ts'), M = await import('/src/meta/profile.ts'), T = await import('/src/data/recipes.ts'), s = app.save;
  S.STAGES.slice(0, n).forEach((x, i) => { s.stages[x.id] = { s: i % 4 ? 7 : 3, h: 0, best: 90, tries: 1 }; x.foes.forEach(f => s.foes[f] = 3); }); P.petsAt(n).forEach((q, i) => { s.pets[q] = V.newPet(Math.max(1, S.expectedLevel(n) - (rich ? i % 3 : 0))); if (rich && s.pets[q].lv >= 12 && i % 2 === 0) { s.pets[q].own = [true, false]; s.pets[q].evo = 1; } });
  R.RELICS.slice(0, Math.floor(n / (rich ? 4 : 5))).forEach(r => s.relics.push(r.id)); s.maestro = ['drumroll', 'hymn', 'firework', 'flip']; s.scores = rich ? 14 : 8; s.notes = 9; s.coins = rich ? 5200 : 400; if (rich) { T.RECIPES.slice(0, 9).forEach(r => s.recipes[r.id] = 2); s.town = { practice: 4, gate: 3, kitchen: 2, forge: 1, camp: 4, box: 2 }; }
  s.decks[0] = { name: '', cards: P.petsAt(n).slice(-9), relics: s.relics.slice(-5), maestro: ['drumroll', 'firework', 'flip'] }; M.cleanDeck(s); s.story = Object.keys((await import('/src/data/story.ts')).STORY); s.seen = (await import('/src/data/coach.ts')).COACH.map(c => 'c-' + c.id); s.stats.battles = n;
}, [n, rich]);
export const goto = (p, file, fn, ...args) => p.evaluate(async ([file, fn, args]) => { (await import(`/src/ui/screens/${file}.ts`))[fn](app, ...args); }, [file, fn, args]);
