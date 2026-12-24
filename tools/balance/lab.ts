// Shared harness: builds the deck a typical player would own at a stage and plays it headlessly.
import { createBattle, run, type Content } from '../../src/sim/battle';
import { POLICIES, makeBot } from '../../src/sim/bot';
import { Rng, hash } from '../../src/sim/rng';
import type { BattleConfig, CardSpec, ModSource } from '../../src/sim/types';
import { PETS } from '../../src/data/pets';
import { FOES } from '../../src/data/foes';
import { RECIPES } from '../../src/data/recipes';
import { deckSlots, maestroSlots, petsAt } from '../../src/data/progress';
import { expectedLevel, stageConfig, stageIndex, type StageDef } from '../../src/data/stages';
export const content: Content = { pets: PETS, foes: FOES, recipes: RECIPES };
const TANK = ['dog', 'donkey', 'panda', 'elephant', 'hog'], BACK = ['chick', 'monkey', 'giraffe', 'fox', 'penguin', 'parrot', 'fish', 'crow', 'bee', 'unicorn'], HIT = ['cat', 'tiger', 'wolf', 'lion', 'snowtiger', 'bunny'];
export function deckFor(own: string[], slots: number, r: Rng): string[] {
  const has = (l: string[]) => r.shuffle(l.filter(x => own.includes(x))), out = [...has(TANK).slice(0, 2), ...has(BACK).slice(0, Math.ceil(slots / 2) - 1), ...has(HIT).slice(0, 2)];
  for (const p of r.shuffle(own)) if (out.length < slots && !out.includes(p)) out.push(p); return out.slice(0, slots);
}
const MAE = ['drumroll', 'hymn', 'firework', 'encore', 'spotlight', 'finale', 'metronome', 'lullaby'];
export function playerMods(i: number): ModSource[] { const g = i * 0.0022; return [{ eff: [{ k: 'stat', s: 'atk', v: g }, { k: 'stat', s: 'hp', v: g }], rules: { groove: 1 + i * 0.0015, base: 1 + i * 0.004, start: Math.min(60, i * 2) } }]; }
export function setup(s: StageDef, seed: number, power?: number, hard = false): BattleConfig {
  const i = stageIndex(s), r = new Rng(hash('deck', s.id, seed)), lvl = hard ? 42 + Math.round(i * 0.1) : expectedLevel(i), own = petsAt(hard ? 80 : i), ids = deckFor(own, hard ? 8 : deckSlots(i), r);
  const deck: CardSpec[] = ids.map(id => ({ id, level: lvl, evo: lvl >= 12 && (hard || r.chance(0.5)) ? (r.chance(0.5) ? 1 : 2) : 0, awaken: hard }));
  const base = stageConfig(s, hard, hash('seed', s.id, seed)); if (power !== undefined) { const k = power / base.power.hp; base.enemyHp = Math.round(base.enemyHp * k); base.power = { hp: power, atk: Math.pow(power, 0.85) }; }
  return { ...base, deck, maestro: r.shuffle(MAE).slice(0, hard ? 3 : maestroSlots(i)), mods: playerMods(hard ? 90 : i * 0.6) };
}
export interface Result { win: boolean; t: number; base: number; b: ReturnType<typeof createBattle> }
export function play(cfg: BattleConfig, policy = 0, maxT = 420): Result { const b = createBattle(cfg, content); run(b, makeBot(POLICIES[policy]), maxT); return { win: b.win, t: b.t, base: Math.max(0, b.baseHp / b.baseMax), b }; }
/** Early regions are judged half by a novice who rarely stacks, so a first-time player has room to fumble. */
export const policyFor = (s: StageDef, k: number) => s.region <= 2 && k % 2 ? 3 : k % 3;
export function trial(s: StageDef, n: number, power?: number, hard = false) { let w = 0, t = 0, base = 0; for (let k = 0; k < n; k++) { const r = play(setup(s, k, power, hard), policyFor(s, k)); w += r.win ? 1 : 0; t += r.t; base += r.base; } return { win: w / n, t: t / n, base: base / n }; }
