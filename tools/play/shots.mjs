// 1920x1080 store screenshots taken from real battles and screens.  node tools/play/shots.mjs <ko|en> [part] [parts]
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { goto, open, profile } from './lib.mjs';
const [lang = 'ko', part = 0, parts = 1] = process.argv.slice(2), only = process.env.ONLY, dir = `steam/store/screenshots/${lang}`; mkdirSync(dir, { recursive: true });
// [name, stages cleared, stage, seconds to play before the picture]
const FIGHTS = [['1_meadow', 24, '1-9', 26], ['2_pirates', 34, '3-7', 24], ['3_snow', 44, '4-7', 24], ['4_castle', 62, '6-7', 24], ['5_sweets', 70, '7-4', 24], ['6_moonboss', 79, '8-10', 44]], SCREENS = [['7_band', 40, 'band', 'openBand', ['lion']], ['8_map', 80, 'map', 'openMap', [6, '6-4']], ['9_town', 58, 'town', 'openTown', []]];
const g = await open({ w: 1920, h: 1080, en: lang === 'en' }), { p } = g, save = async n => { const b = await p.screenshot(); await sharp(b).jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toFile(`${dir}/${n}.jpg`); };
await p.evaluate(() => { app.adaptive = false; app.save.settings.quality = 2; app.applySettings(); });
for (const [i, f] of [...FIGHTS, ...SCREENS].entries()) {
  if (only ? !only.split(',').includes(f[0]) : i % parts != part) continue; const [name, n, a, b, c] = f; await profile(p, n, true); await p.evaluate(async () => { for (const a of (await import('/src/data/meta.ts')).ACHIEVEMENTS) app.save.ach[a.id] = 1; document.querySelector('.toasts')?.replaceChildren(); });
  if (name[0] >= '7') { await goto(p, a, b, ...c); await g.wait(4500); await save(name); continue; }
  await goto(p, 'map', 'openMap', +a[0], a); await p.click('.side .btn.big'); await p.waitForSelector('.hud'); await g.wait(400);
  // Try several foe strengths on copies of this battle, score every half second for how lively it looks, then play the real one to the best moment.
  console.log(name, JSON.stringify(await p.evaluate(async secs => {
    const B = await import('/src/sim/bot.ts'), S = await import('/src/sim/battle.ts'), w = app.stack[0].b, base = { ...w.cfg.power }, hp = w.enemyMax, len = w.cfg.len;
    const start = (b, k) => { b.groove = 260; b.cfg = { ...b.cfg, power: { hp: base.hp * k, atk: base.atk * Math.sqrt(k) } }; b.enemyHp = b.enemyMax = hp * 2; };
    // Score a window of the road around c: fights in several lanes, tall towers, a crowd of foes, and the boss if there is one.
    const look = (b, c) => { const inn = x => Math.abs(x.x - c) < 7.5, m = b.stacks.filter(x => x.team === 0 && !x.cart && inn(x)), f = b.stacks.filter(x => x.team === 1 && inn(x)), lanes = new Set(m.filter(a => f.some(q => q.lane === a.lane && Math.abs(q.x - a.x) < 5)).map(a => a.lane)).size; if (b.cfg.goal.k === 'boss' && !f.some(x => x.units[0].def.tags?.includes('boss'))) return 0; return b.baseHp < b.baseMax * 0.3 || b.enemyHp < b.enemyMax * 0.1 ? 0 : lanes * 6 + m.reduce((a, x) => a + (x.units.length - 1) * 2.5, 0) + Math.min(12, f.length * 1.8) + (f.some(x => x.units[0].def.tags?.includes('boss')) ? 12 : 0); };
    const play = (k, pol, end, seen) => { const b = S.createBattle(w.cfg, w.content), bot = B.makeBot(B.POLICIES[pol]); start(b, k); for (let t = 1; t < end && !b.over; t++) { bot(b); S.step(b); S.drain(b); seen?.(b, t); } return b; };
    let best = { v: -1 }; for (const k of [0.8, 1.1, 1.5, 2, 2.7]) for (const pol of [0, 1, 2]) play(k, pol, 120 * 30, (b, t) => { if (t > secs * 30 && t % 15 === 0) for (let c = 8; c <= len - 6; c += 2) { const v = look(b, c); if (v > best.v) best = { v, k, t, pol, c }; } });
    const { cfg, content } = w; Object.assign(w, play(best.k, best.pol, best.t - 24)); void cfg; void content; const v = app.stack[0].view; v.follow = false; v.camTo = v.camX = best.c; v.distTo = v.dist = v.distTo * 0.84; return best; }, b)));
  await p.mouse.move(960, 6); await g.wait(1300); await save(name); await p.evaluate(() => { app.stack[0].b.over = true; });
}
await g.done();
