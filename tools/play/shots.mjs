// 1920x1080 store screenshots taken from real battles and screens.  node tools/play/shots.mjs <ko|en> [part] [parts]
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { goto, open, profile } from './lib.mjs';
const [lang = 'ko', part = 0, parts = 1] = process.argv.slice(2), dir = `steam/store/screenshots/${lang}`; mkdirSync(dir, { recursive: true });
// [name, stages cleared, stage, seconds to play before the picture]
const FIGHTS = [['1_meadow', 24, '1-8', 34], ['2_pirates', 34, '3-7', 38], ['3_snow', 44, '4-7', 40], ['4_castle', 62, '6-7', 42], ['5_sweets', 70, '7-4', 40], ['6_moonboss', 79, '8-10', 36]], SCREENS = [['7_band', 40, 'band', 'openBand', ['lion']], ['8_map', 58, 'map', 'openMap', [6, '6-4']], ['9_town', 58, 'town', 'openTown', []]];
const g = await open({ w: 1920, h: 1080, en: lang === 'en' }), { p } = g, save = async n => { const b = await p.screenshot(); await sharp(b).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(`${dir}/${n}.jpg`); };
await p.evaluate(() => { app.adaptive = false; app.save.settings.quality = 2; app.applySettings(); });
for (const [i, f] of [...FIGHTS, ...SCREENS].entries()) {
  if (i % parts != part) continue; const [name, n, a, b, c] = f; await profile(p, n, true);
  if (name[0] >= '7') { await goto(p, a, b, ...c); await g.wait(4500); await save(name); continue; }
  await goto(p, 'map', 'openMap', +a[0], a); await p.click('.side .btn.big'); await p.waitForSelector('.hud'); await g.wait(400);
  await p.evaluate(async secs => { const B = await import('/src/sim/bot.ts'), S = await import('/src/sim/battle.ts'), w = app.stack[0].b, bot = B.makeBot(B.POLICIES[0]); let best = 0; w.groove = 400;
    // Stop at a lively moment: tall towers and plenty of foes on screen.
    for (let t = 0; t < (secs + 40) * 30 && !w.over; t++) { if (t % 90 === 0) w.groove = Math.max(w.groove, 320); bot(w); S.step(w); if (t > secs * 30) { const tall = w.stacks.filter(s => s.team === 0 && s.units.length >= 3).length, foes = w.stacks.filter(s => s.team === 1).length; best = tall * 3 + Math.min(8, foes); if (best >= 14) break; } } }, b);
  await g.wait(2600); await save(name); await p.evaluate(() => { app.stack[0].b.over = true; });
}
await g.done();
