// How much does each combo really add? Same decks, same seeds, combos switched on and off.  npx tsx tools/balance/recipes.ts [part] [parts]
import { FOES } from '../../src/data/foes';
import { PETS } from '../../src/data/pets';
import { RECIPES } from '../../src/data/recipes';
import { STAGE } from '../../src/data/stages';
import { createBattle, run } from '../../src/sim/battle';
import { POLICIES, makeBot } from '../../src/sim/bot';
import { deckFor, setup } from './lab';
import { Rng, hash } from '../../src/sim/rng';
const [part = 0, parts = 1] = process.argv.slice(2).map(Number), stages = ['4-3', '5-4', '6-2', '6-7', '7-3'], N = 40;
for (const [i, r] of RECIPES.entries()) {
  if (i % parts !== part) continue; const need = (r as unknown as { need: string[] }).need ?? []; let on = 0, off = 0, made = 0;
  for (let k = 0; k < N; k++) { const s = STAGE[stages[k % stages.length]], base = setup(s, k), rng = new Rng(hash('rc', r.id, k)), ids = [...new Set([...need.filter(x => PETS[x]), ...deckFor(Object.keys(PETS), 8, rng)])].slice(0, 6), p = base.power.hp * 1.45, cfg = { ...base, enemyHp: Math.round(base.enemyHp * 1.45), power: { hp: p, atk: Math.pow(p, 0.85) }, deck: ids.map(id => ({ id, level: base.deck[0].level, evo: base.deck[0].level >= 12 ? 1 as const : 0 as const })) };
    for (const use of [true, false]) { const b = createBattle(cfg, { pets: PETS, foes: FOES, recipes: use ? [r] : [] }); run(b, makeBot(POLICIES[k % 3]), 420); if (use) { on += +b.win; made += +(b.stats.recipes.size ?? (b.stats.recipes as unknown as string[]).length ? 1 : 0); } else off += +b.win; } }
  console.log(`${r.id.padEnd(14)} made ${String(Math.round(made / N * 100)).padStart(3)}%  win ${Math.round(off / N * 100)}% -> ${Math.round(on / N * 100)}%`);
}
