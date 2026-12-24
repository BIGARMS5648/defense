// Plays the campaign through the real UI: every menu step is a mouse click. A bot only makes the in-battle choices.
//   node tools/play/campaign.mjs [stages] [outDir] [lang] [stagesAlreadyCleared]
import { goto, open, profile } from './lib.mjs';
const [stages = 10, out = '/tmp/shots', lang = 'ko', from = 0] = process.argv.slice(2), LIMIT = +(process.env.LIMIT ?? 60) * 1000, g = await open({ out, en: lang === 'en', low: true }), { p } = g;
const seen = new Set(), shot = async n => { if (!seen.has(n)) { seen.add(n); await p.screenshot({ path: `${out}/${n}.png` }); } }, log = [];
if (+from) await profile(p, +from); await p.click('.btn.primary.big', { force: true }); if (+from) await p.click('.stackmenu .legs', { force: true, timeout: 8000 });
await p.evaluate(async () => { const B = await import('/src/sim/bot.ts'), S = await import('/src/sim/battle.ts'); globalThis.fastBattle = (secs) => { const s = app.stack[0], w = s.b; if (!w || w.over) return true; s.bot ??= B.makeBot(B.POLICIES[0]); for (let i = 0; i < secs * 30 && !w.over; i++) { s.bot(w); S.step(w); } return w.over; }; });
let done = 0, tries = 0, stuck = 0; const t0 = Date.now();
while (done < +stages && Date.now() - t0 < LIMIT) {
  const st = await p.evaluate(() => { const q = s => document.querySelector(s); return { talk: !!q('.talk'), big: !!q('.bigstars'), choice: !!q('.choice'), modal: !!q('.screen.modal'), hud: !!q('.hud'), map: !!q('.staff, .side'), id: app.stack[0]?.b?.cfg?.id, title: q('.modal h2')?.textContent, coach: !!q('.coach') }; });
  if (st.talk) { await p.click('.talk', { force: true }); await p.waitForTimeout(60); continue; }
  if (st.big) { const win = await p.evaluate(() => app.stack[0].b.win); if (seen.has('result-' + win) === false) await p.waitForTimeout(1200); await shot('result-' + win); if (win) { done++; tries = 0; } else tries++; log.push(await p.evaluate(() => ({ win: app.stack[0].b.win, t: Math.round(app.stack[0].b.t), base: Math.round(app.stack[0].b.baseHp / app.stack[0].b.baseMax * 100), coins: app.save.coins, stage: document.querySelector('.modal header span')?.textContent }))); await p.click(win ? '.modal .btn.primary' : '.modal .btn.primary', { force: true }); await p.waitForTimeout(200); if (tries > 3) break; continue; }
  if (st.choice) { await p.waitForTimeout(700); await shot('relic'); await p.click('.choice', { force: true }); await p.waitForTimeout(200); continue; }
  if (st.modal) { await p.waitForTimeout(500); await shot('modal-' + (st.title ?? '')); await p.click('.modal .btn.primary', { force: true }); await p.waitForTimeout(200); continue; }
  if (st.hud) { const n = await p.evaluate(() => document.querySelector('.hud').dataset.shot ??= String(app.save.stats.battles)); const over = await p.evaluate(() => fastBattle(20)); await p.waitForTimeout(150); const late = await p.evaluate(() => app.stack[0].b?.t > 40); if (late) await shot('battle-' + n); if (over) await p.waitForTimeout(500); continue; }
  if (st.map) { // spend coins the way a player would, then go
    await p.evaluate(async () => { const M = await import('/src/meta/profile.ts'); const s = app.save; const d = s.decks[s.deck]; for (const id of Object.keys(s.pets)) if (!d.cards.includes(id)) d.cards.push(id); M.cleanDeck(s); for (let k = 0; k < 60; k++) { const c = d.cards.slice().sort((a, b) => s.pets[a].lv - s.pets[b].lv)[0]; if (!c || !M.levelUp(s, c)) break; } });
    await shot('map-' + done); await p.click('.side .btn.big', { force: true }); await p.waitForTimeout(400); continue; }
  if (++stuck > 40) { console.log('STUCK', JSON.stringify(st)); await shot('stuck'); break; } await p.waitForTimeout(150);
}
console.log(log.map(l => `${l.stage} ${l.win ? 'win' : 'LOSE'} ${l.t}s base ${l.base}% coins ${l.coins}`).join('\n')); console.log('stages', done, 'in', Math.round((Date.now() - t0) / 1000) + 's'); await g.done();
