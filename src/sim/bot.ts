// Heuristic player used for balancing. It reads the same battle state a human sees and issues the same commands.
import { MAESTRO_SPEC, canDeploy, deploy, grooveCap, levelCost, upgradeStage, useMaestro, type Battle } from './battle';
import type { Card, Section, Stack } from './types';
export interface Policy { stack: number; greed: number; push: number }
export const POLICIES: Policy[] = [{ stack: 1, greed: 1, push: 0.5 }, { stack: 0.55, greed: 0.7, push: 0.8 }, { stack: 1, greed: 1.3, push: 0.3 }, /* novice: stacks by accident, upgrades late */ { stack: 0.35, greed: 0.45, push: 0.8 }];
const dps = (c: Card) => c.attack ? c.atk * (c.attack.hits ?? 1) / (c.attack.cd + c.attack.wind) * (1 + (c.attack.aoe ?? 0) * 0.5) : 0;
const ranged = (c: Card) => (c.attack?.range ?? 0) >= 3;

export function makeBot(p: Policy) {
  let want = -1, wantT = 0;
  return (b: Battle) => {
    if (b.over) return; const L = b.cfg.lanes, foes = b.stacks.filter(s => s.team === 1), mine = b.stacks.filter(s => s.team === 0);
    const danger = [...Array(L).keys()].map(l => { const f = foes.filter(s => s.lane === l).reduce((a, s) => a + s.units.reduce((x, u) => x + u.hp * 0.5 + u.c.atk * 8, 0) * (1.6 - s.x / b.cfg.len), 0), m = mine.filter(s => s.lane === l).reduce((a, s) => a + s.units.reduce((x, u) => x + u.hp * 0.5 + u.c.atk * 8, 0), 0); return f - m * 0.9 + (mine.some(s => s.cart && s.lane === l) ? 400 : 0); });
    const lane = danger.indexOf(Math.max(...danger)), emergency = foes.some(s => s.x < b.cfg.len * 0.25);
    if (!emergency && b.lv < b.rules.levels && b.t > 4 && b.groove >= levelCost(b) && b.t * p.greed > (b.lv - b.rules.startLv) * 13) { upgradeStage(b); return; }
    maestro(b, lane, foes, mine, emergency);
    const laneFoes = foes.filter(s => s.lane === lane), air = laneFoes.some(s => s.fly), weak: Partial<Record<Section, number>> = {}; for (const s of laneFoes) for (const u of s.units) if (u.def.weak) weak[u.def.weak] = (weak[u.def.weak] ?? 0) + 1;
    const open = mine.filter(s => s.lane === lane && s.units.length - (s.cart ? 1 : 0) + b.flights.filter(f => f.stack === s.id).length < b.rules.stackMax && s.x < b.cfg.len * b.rules.throwR).sort((x, y) => y.units.length - x.units.length || y.x - x.x);
    const target: Stack | undefined = open.length && (b.rng.next() < p.stack || air) ? open[0] : undefined, floor = target ? target.units.length : 0, last = target && floor >= b.rules.stackMax - 1;
    const score = (c: Card) => {
      let s = !target ? c.hp / 12 + dps(c) * (emergency ? 1.4 : 0.8) : last ? dps(c) * 3 + (ranged(c) ? 40 : 0) : c.waist.length * 22 + dps(c) * 1.6 + (ranged(c) ? 18 : 0);
      s = s / Math.pow(c.cost, 0.55) * (1 + 0.35 * (weak[c.def.sect] ?? 0) / Math.max(1, laneFoes.length)); if (!target && ranged(c) && !emergency) s *= 0.35; if (air && target && dps(c) > 5) s *= 1.4; if (c.def.id === 'pig' && b.t < 60) s *= 2; return s * (0.8 + 0.4 * b.rng.next());
    };
    const okIds = b.cards.map((c, i) => i).filter(i => b.cards[i].cd <= 0.5 && b.cards[i].cost <= grooveCap(b));
    if (!okIds.length) return;
    if (want < 0 || b.t > wantT || b.cards[want].cd > 0.5 || emergency) { want = okIds.reduce((a, i) => { const s = score(b.cards[i]); return s > a[1] ? [i, s] : a; }, [-1, -1])[0]; wantT = b.t + 5; }
    let i = want; if (emergency && b.groove < b.cards[i].cost) { const cheap = okIds.filter(k => b.cards[k].cost <= b.groove); if (cheap.length) i = cheap.reduce((a, k) => score(b.cards[k]) > score(b.cards[a]) ? k : a); }
    if (target && canDeploy(b, i, target.id) === 'ok') { if (deploy(b, i, { lane, stack: target.id }) === 'ok') want = -1; } else if (!target && canDeploy(b, i) === 'ok') { deploy(b, i, { lane }); want = -1; }
  };
}
function maestro(b: Battle, lane: number, foes: Stack[], mine: Stack[], emergency: boolean) {
  if (b.tick % 12) return; const boss = foes.some(s => s.units.some(u => u.def.tags?.includes('boss'))), hot = foes.length > 5 || emergency || boss, tower = mine.filter(s => s.units.length > 1).sort((x, y) => y.units.length - x.units.length)[0];
  b.cfg.maestro.forEach((id, i) => { const sp = MAESTRO_SPEC[id]; if (!sp || b.gauge < sp.cost || !hot) return; if (id === 'flip' && !(tower && tower.units[0].hp < tower.units[0].c.max * 0.3)) return; if (id === 'hymn' && !mine.some(s => s.units[0].hp < s.units[0].c.max * 0.5)) return; if (id === 'gather' && mine.filter(s => s.lane === lane && s.units.length === 1).length < 3) return; useMaestro(b, i, { lane, stack: tower?.id }); });
}
