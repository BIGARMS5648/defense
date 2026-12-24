// Cost of a crowded battle: draw calls, triangles and CPU time per frame. GPU time is not measured, it needs a real graphics card.
//   node tools/play/perf.mjs [quality 0-2]
import { goto, open, profile } from './lib.mjs';
const q = +(process.argv[2] ?? 2), g = await open({}), { p } = g; await profile(p, 79, true); await p.evaluate(q => { app.adaptive = false; app.save.settings.quality = q; app.applySettings(); }, q); await goto(p, 'map', 'openMap', 8, '8-6'); await p.click('.side .btn.big'); await p.waitForSelector('.hud'); await g.wait(600);
console.log(JSON.stringify(await g.go(async () => {
  const S = await import('/src/sim/battle.ts'), B = await import('/src/sim/bot.ts'), s = app.stack[0], b = s.b, bot = B.makeBot(B.POLICIES[0]); b.cfg.power = { hp: b.cfg.power.hp * 5, atk: b.cfg.power.atk * 0.25 }; b.enemyHp = b.enemyMax = 1e9; b.baseHp = b.baseMax = 1e9; let peak = 0;
  for (let i = 0; i < 150 * 30; i++) { b.groove = Math.max(b.groove, 200); bot(b); S.step(b); S.drain(b); } const units = () => b.stacks.reduce((a, x) => a + x.units.length, 0);
  const time = (n, f) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(); a.push(performance.now() - t); } a.sort((x, y) => x - y); return { mid: +a[n >> 1].toFixed(2), worst5: +a[Math.floor(n * 0.95)].toFixed(2) }; };
  const step = time(300, () => { bot(b); S.step(b); peak = Math.max(peak, units()); }); for (let i = 0; i < 30; i++) s.bg.update(1 / 60); const view = time(200, () => { s.bg.update(1 / 60); }); const hud = time(200, () => s.frame?.(0.0001)); const r = app.ren; r.info.autoReset = false; r.info.reset(); r.render(s.view.scene, s.view.cam); const i = r.info.render; return { units: units(), stacks: b.stacks.length, simStepMs: step, viewMs: view, hudMs: hud, drawCalls: i.calls, triangles: i.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures };
}))); await g.done();
