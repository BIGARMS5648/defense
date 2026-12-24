// Plays a World Tour run through the real UI until it ends.  node tools/play/tour.mjs <outDir> [stagesCleared]
// FROM=boss jumps to the last fight of the last act with a strong band; FROM=lose does the same with a hopeless one.
import { goto, open, profile } from './lib.mjs';
const [out = '/tmp/shots', n = 40] = process.argv.slice(2), LIMIT = +(process.env.LIMIT ?? 55) * 1000, g = await open({ out, low: true }), { p } = g, seen = new Set(), log = [];
const shot = async k => { if (!seen.has(k)) { seen.add(k); await g.wait(500); await g.shot('tour-' + k); } }; await profile(p, +n); await goto(p, 'shows', 'openShows'); await p.click('.panel .btn.primary', { force: true }); await g.wait(200); await p.click('.btn.big', { force: true });
await g.go(async () => { const B = await import('/src/sim/bot.ts'), S = await import('/src/sim/battle.ts'); globalThis.fastBattle = secs => { const s = app.stack[0], w = s.b; if (!w || w.over) return; s.bot ??= B.makeBot(B.POLICIES[0]); for (let i = 0; i < secs * 30 && !w.over; i++) { s.bot(w); S.step(w); } }; });
const from = process.env.FROM; if (from) { await g.go(async ([lose]) => { const T = await import('/src/meta/tour.ts'), S = await import('/src/ui/screens/shows.ts'), r = app.save.tour.run; r.act = 2; r.nodes = T.makeMap(r.seed, 2); r.at = r.nodes.find(n => n.row === T.ROWS - 1).id; r.phase = 'map'; r.deck.push({ id: 'elephant', lv: 40, evo: 1 }, { id: 'panda', lv: 40, evo: 1 }, { id: 'unicorn', lv: 40, evo: 2 }); for (const c of r.deck) c.lv = lose ? 1 : 200; S.openTour(app); }, [from === 'lose']); await g.wait(300); }
const t0 = Date.now(); let last = '', stuck = 0;
while (Date.now() - t0 < LIMIT) {
  const s = await g.go(() => ({ phase: app.save.tour.run?.phase, act: app.save.tour.run?.act, hud: !!document.querySelector('.hud'), modal: !!document.querySelector('.screen.modal'), gate: app.save.tour.run?.gate, gold: app.save.tour.run?.gold, deck: app.save.tour.run?.deck.length, enc: app.save.tour.run?.encores.length })); const line = `${s.phase} act${s.act}`; if (line !== last) { last = line; log.push(`${line}(gate ${Math.round((s.gate ?? 0) * 100)} gold ${s.gold} deck ${s.deck} enc ${s.enc})`); }
  if (s.hud) { await g.go(() => fastBattle(25)); await g.wait(120); continue; } if (s.modal) { await shot('dialog'); await p.click('.modal .btn.primary, .modal .btn', { force: true }); await g.wait(100); continue; }
  if (!s.phase) { log.push('settled'); await shot('after'); break; } await shot((from ?? '') + s.phase + (s.phase === 'map' ? s.act : '')); if (s.phase === 'over' && ++stuck > 3) { log.push('STUCK at over'); break; }
  const sel = { map: '.tn.go', battle: '.btn.big', reward: '.choice', event: '.panel .col .btn', rest: '.btn.mint', shop: '.stick .btn.primary' }[s.phase] ?? '.panel .btn.primary';
  try { await p.click(sel, { force: true, timeout: 3000 }); } catch (e) { log.push('NO BUTTON for ' + s.phase); await g.shot('tour-stuck'); break; } await g.wait(120);
}
console.log(log.join(' > ')); await g.done();
