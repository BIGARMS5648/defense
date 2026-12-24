import { describe, expect, it } from 'vitest';
import { Battle, SLOT, WALL, type BattleConf } from '../src/sim/battle';
import { Bot } from '../src/sim/bot';
import { STAGE, STAGES, buildWave } from '../src/data/stages';
import { MERC, MERCS, ROSTER, START_ROSTER } from '../src/data/mercs';
import { FUSED, PALJA, PALJAS } from '../src/data/palja';
import { RELICS } from '../src/data/relics';
import { ENEMIES, ENEMY } from '../src/data/enemies';
import { REGIONS, TILE_V } from '../src/data/stages';
import { Rng } from '../src/core/rng';
import { expected } from '../tools/balance';

const conf = (o: Partial<BattleConf> = {}): BattleConf => ({ seed: 7, stage: STAGE['1-4'], deck: START_ROSTER.map((id) => ({ id, lv: 1, perk: 0 as const })), kings: ['thunder', 'freeze'], hard: 0, ...o });
const run = (b: Battle, s: number, bot?: Bot): void => { for (let i = 0; i < s * 30 && !b.over; i++) { bot?.think(b); b.step(); b.ev.length = 0; } };
const quiet = (o: Partial<BattleConf> = {}): Battle => { const b = new Battle(conf(o)); b.nextIn = 1e9; return b; };

describe('결정성', () => {
  it('같은 씨앗과 같은 조작이면 같은 판이 된다', () => {
    const go = (): string => { const b = new Battle(conf()); run(b, 90, new Bot(1)); return JSON.stringify([b.tick, b.gold, b.wall, b.units.map((u) => [u.id, u.star, u.palja]), b.enemies.length, b.dealt]); };
    expect(go()).toBe(go());
  });
  it('기록을 다시 돌리면 중간부터 이어서 할 수 있다', () => {
    const a = new Battle(conf()), bot = new Bot(1); run(a, 70, bot); const b = Battle.replay(conf(), a.log, a.tick);
    expect([b.tick, b.gold, b.wall, b.units.map((u) => [u.uid, u.id, u.star, u.col, u.row])]).toEqual([a.tick, a.gold, a.wall, a.units.map((u) => [u.uid, u.id, u.star, u.col, u.row])]);
    const e = (x: Battle): string => JSON.stringify(x.enemies.map((q) => [q.id, q.hp, q.x, q.z])); expect(e(b)).toBe(e(a));
  });
});

describe('소환과 합성', () => {
  it('돈이 모자라거나 자리가 없으면 소환되지 않는다', () => {
    const b = quiet(); b.gold = 0; expect(b.do({ k: 'summon' })).toBe(false); b.gold = 1e6; let n = 0; while (b.do({ k: 'summon' })) n++; expect(n).toBe(15); expect(b.units.length).toBe(15);
  });
  it('별이 같아야만 합쳐지고 결과는 늘 별이 오른다', () => {
    const b = quiet(), a = b.addUnit('bee', 1, 1, 0, []), c = b.addUnit('pig', 2, 2, 0, []), d = b.addUnit('pyro', 1, 3, 0, []);
    expect(b.do({ k: 'merge', a: a.uid, b: c.uid })).toBe(false); expect(b.do({ k: 'merge', a: a.uid, b: a.uid })).toBe(false); expect(b.do({ k: 'merge', a: a.uid, b: d.uid })).toBe(true);
    const u = b.at(3, 0)!; expect(u.star).toBeGreaterThanOrEqual(2); expect(b.units.length).toBe(2); expect(b.at(1, 0)).toBeUndefined();
  });
  it('보여 준 확률의 합은 1이고 실제 결과도 그 확률을 따른다', () => {
    const b = quiet(), a = b.addUnit('axeman', 1, 1, 0, []), c = b.addUnit('swordmaster', 1, 2, 0, []), o = b.odds(a, c); expect(o.reduce((s, x) => s + x.p, 0)).toBeCloseTo(1, 6);
    const hits: Record<string, number> = {}; for (let s = 0; s < 3000; s++) { const id = b.rngs.merge.weighted(o, (x) => x.p).id; hits[id] = (hits[id] ?? 0) + 1; } for (const x of o) expect(Math.abs((hits[x.id] ?? 0) / 3000 - x.p)).toBeLessThan(0.04);
  });
  it('같은 용병끼리는 그대로 승급할 확률이 가장 높고, 소원을 빌면 확률이 오른다', () => {
    const b = quiet(), a = b.addUnit('bee', 3, 1, 0, []), c = b.addUnit('bee', 3, 2, 0, []); expect(b.odds(a, c)[0].id).toBe('bee'); expect(b.odds(a, c)[0].p).toBeGreaterThan(0.4);
    const p = b.odds(a, c).find((x) => x.id === 'pyro')!.p; b.do({ k: 'wish', id: 'pyro' }); expect(b.odds(a, c).find((x) => x.id === 'pyro')!.p).toBeGreaterThan(p * 1.8);
  });
  it('별 5 이상에서 출신이 맞으면 전설이 나올 수 있다', () => {
    const b = quiet(), a = b.addUnit('pig', 5, 1, 0, []), c = b.addUnit('gambler', 5, 2, 0, []); expect(b.odds(a, c).find((x) => x.id === 'golden_chicken')?.p).toBeCloseTo(0.2, 5);
    const d = b.addUnit('pig', 4, 3, 0, []), e = b.addUnit('gambler', 4, 4, 0, []); expect(b.odds(d, e).some((x) => MERC[x.id].legend)).toBe(false);
  });
  it('특별한 우물에서 합치면 대박 확률이 오른다', () => { const b = quiet({ stage: STAGE['2-4'] }); const u = b.addUnit('bee', 1, 2, 2, []); expect(b.jackpotChance(u) - b.jackpotChance()).toBeCloseTo(TILE_V.fortune, 6); });
});

describe('팔자', () => {
  it('두 사람의 팔자를 모두 물려받고 같은 것은 단계가 오른다', () => {
    const b = quiet(), a = b.addUnit('bee', 1, 1, 0, [{ id: 'ember', lv: 1 }]), c = b.addUnit('pig', 1, 2, 0, [{ id: 'ember', lv: 1 }, { id: 'lucky', lv: 1 }]), h = b.inherit(a, c, 2);
    expect(h.keep).toEqual([{ id: 'ember', lv: 2 }, { id: 'lucky', lv: 1 }]); expect(h.lost).toEqual([]);
  });
  it('자리가 넘치면 단계가 높은 것이 남는다', () => {
    const b = quiet(), a = b.addUnit('bee', 1, 1, 0, [{ id: 'cold', lv: 1 }, { id: 'giant', lv: 2 }]), c = b.addUnit('pig', 1, 2, 0, [{ id: 'lucky', lv: 1 }]), h = b.inherit(a, c, 2);
    expect(SLOT(2)).toBe(2); expect(h.keep.map((p) => p.id).sort()).toEqual(['giant', 'lucky']); expect(h.lost.map((p) => p.id)).toEqual(['cold']);
  });
  it('짝이 맞는 2단계 팔자 둘은 기구한 팔자로 바뀐다', () => {
    for (const f of FUSED) { const b = quiet(), a = b.addUnit('bee', 2, 1, 0, [{ id: f.a, lv: 2 }]), c = b.addUnit('pig', 2, 2, 0, [{ id: f.b, lv: 2 }]), h = b.inherit(a, c, 3); expect(h.keep).toEqual([{ id: f.id, lv: 1 }]); expect(h.fused).toEqual([f.id]); }
  });
  it('모든 융합의 재료가 실제로 있고, 모든 기본 팔자는 능력치를 바꾼다', () => {
    for (const f of FUSED) { expect(PALJA[f.a]).toBeTruthy(); expect(PALJA[f.b]).toBeTruthy(); }
    for (const p of [...PALJAS, ...FUSED]) {
      const b = quiet(), u = b.addUnit('swordmaster', 3, 3, p.id === 'back' ? 0 : 2, []); if (p.id !== 'loner') b.addUnit('axeman', 3, 3, p.id === 'back' ? 1 : 1, []); u.grow = 3; b.grudge = 50; b.waveTime = 1; b.recompute(); const x = JSON.stringify([u.s, u.atk, u.period, u.range]);
      u.palja = [{ id: p.id, lv: 1 }]; b.recompute(); expect(JSON.stringify([u.s, u.atk, u.period, u.range]), p.id).not.toBe(x);
    }
  });
  it('부적은 자리가 가득 차도 붙고, 가장 낮은 팔자를 밀어낸다', () => { const b = quiet(), u = b.addUnit('bee', 1, 1, 0, [{ id: 'cold', lv: 2 }, { id: 'giant', lv: 1 }]); b.give(u, 'lucky', 1); expect(u.palja.map((p) => p.id).sort()).toEqual(['cold', 'lucky']); });
  it('별 4가 되면 부적을 고른다. 한 장은 지금 팔자와 이어진다', () => {
    for (let s = 1; s < 20; s++) { const b = quiet({ seed: s, paljas: PALJAS.slice(0, 12).map((p) => p.id) }), a = b.addUnit('bee', 3, 1, 0, [{ id: 'ember', lv: 1 }]), c = b.addUnit('bee', 3, 2, 0, []); b.do({ k: 'merge', a: a.uid, b: c.uid }); const p = b.pending[0]; expect(p?.k).toBe('charm'); if (p.k === 'charm') expect(p.opts.some((o) => o === 'ember' || o === 'toxic')).toBe(true); }
  });
});

describe('이번 판의 팔자', () => {
  it('열두 장이 겹치지 않게 뽑히고 융합 짝이 적어도 다섯 쌍 있다', () => { for (let s = 0; s < 30; s++) { const p = new Battle(conf({ seed: s })).pool; expect(new Set(p).size).toBe(12); expect(FUSED.filter((f) => p.includes(f.a) && p.includes(f.b)).length).toBeGreaterThanOrEqual(5); } });
});

describe('억울함', () => {
  it('원하지 않은 결과가 나오면 쌓이고, 가득 차면 셋 중에 고른다', () => {
    const b = quiet(); b.upset(999); expect(b.grudge).toBe(100); const a = b.addUnit('bee', 1, 1, 0, []), c = b.addUnit('pig', 1, 2, 0, []); b.do({ k: 'wish', id: 'gatekeeper' }); b.do({ k: 'merge', a: a.uid, b: c.uid });
    const p = b.pending[0]; expect(p.k).toBe('pick'); if (p.k !== 'pick') return; expect(p.opts).toHaveLength(3); expect(p.opts).toContain('gatekeeper'); b.do({ k: 'choose', i: 0, o: p.opts.indexOf('gatekeeper') }); expect(b.at(2, 0)!.id).toBe('gatekeeper'); expect(b.grudge).toBe(0);
  });
  it('아껴 두기를 켜면 평소처럼 합쳐진다', () => { const b = quiet(); b.upset(999); b.do({ k: 'hold', v: true }); const a = b.addUnit('bee', 1, 1, 0, []), c = b.addUnit('pig', 1, 2, 0, []); b.do({ k: 'merge', a: a.uid, b: c.uid }); expect(b.pending).toHaveLength(0); expect(b.grudge).toBe(100); });
});

describe('자리와 인연', () => {
  it('칸을 바꾸면 서로 자리를 맞바꾼다', () => { const b = quiet(), a = b.addUnit('bee', 1, 1, 0, []), c = b.addUnit('pig', 2, 2, 1, []); b.do({ k: 'move', a: a.uid, c: 2, r: 1 }); expect([a.col, a.row, c.col, c.row]).toEqual([2, 1, 1, 0]); expect(b.do({ k: 'move', a: a.uid, c: 0, r: 0 })).toBe(false); });
  it('서로 다른 용병 2, 3, 4명에서 인연이 켜진다', () => { const b = quiet(); b.addUnit('swordmaster', 1, 1, 0, []); b.addUnit('swordmaster', 1, 2, 0, []); b.recompute(); expect(b.bond('blade')).toBe(0); b.addUnit('axeman', 1, 3, 0, []); b.recompute(); expect(b.bond('blade')).toBe(1); b.addUnit('rune', 1, 4, 0, []); b.recompute(); expect(b.bond('blade')).toBe(2); });
  it('잠긴 칸은 금화로 연다', () => { const b = quiet(); b.gold = 25; expect(b.do({ k: 'unlock', c: 0, r: 1 })).toBe(true); expect(b.gold).toBe(0); expect(b.isOpen(0, 1)).toBe(true); });
});

describe('날씨', () => {
  const at = (id: string): Battle => { const b = quiet({ stage: STAGE[id] }); b.wave = 2; b.waveTime = 0; b.spawn('slime', { z: 14 }).speed = 0; return b; };
  const until = (b: Battle, f: () => boolean, s = 20): void => { for (let i = 0; i < s * 30 && !f(); i++) b.step(); expect(f()).toBe(true); };
  it('첫 지역에는 날씨가 없다', () => { const b = at('1-4'); run(b, 25); expect(b.haz).toBe(null); });
  it('고드름은 미리 알리고, 그 칸에 남은 용병만 언다', () => {
    const b = at('4-1'), us = [1, 2, 3].map((c) => b.addUnit('gatekeeper', 1, c, 2, [])); until(b, () => !!b.haz); expect(b.haz!.id).toBe('icicle'); expect(b.haz!.warn).toBeGreaterThan(3); expect(b.haz!.cells.length).toBe(3);
    expect(b.do({ k: 'move', a: us[0].uid, c: 5, r: 0 })).toBe(true); until(b, () => b.haz!.warn <= 0); expect(us[0].stun).toBe(0); expect(us[1].stun).toBeGreaterThan(3);
  });
  it('독안개 칸에서는 느려지고 나오면 돌아온다', () => {
    const b = at('3-1'), u = b.addUnit('bee', 1, 3, 1, []); b.recompute(); const p = u.period; until(b, () => !!b.haz && b.haz.warn <= 0); b.recompute(); expect(b.haz!.cells).toContain(10); expect(u.period).toBeGreaterThan(p * 1.5);
    const free = b.open.findIndex((o, i) => o && !b.haz!.cells.includes(i)); b.do({ k: 'move', a: u.uid, c: free % 7, r: Math.floor(free / 7) }); expect(u.period).toBeCloseTo(p, 5);
  });
  it('모래바람은 먼 사거리만 줄인다', () => { const b = at('2-1'), a = b.addUnit('arbalist', 1, 2, 0, []), g = b.addUnit('gatekeeper', 1, 3, 2, []); b.recompute(); const [ra, rg] = [a.range, g.range]; until(b, () => !!b.haz && b.haz.warn <= 0); b.recompute(); expect(a.range).toBeLessThan(ra * 0.8); expect(g.range).toBeCloseTo(rg, 5); });
  it('도깨비불은 스킬을 빨리 채워 준다', () => { const b = at('5-1'), u = b.addUnit('chef', 1, 1, 0, []); until(b, () => !!b.haz && b.haz.warn <= 0); const i = b.haz!.cells[0]; b.do({ k: 'move', a: u.uid, c: i % 7, r: Math.floor(i / 7) }); u.skillT = 0; for (let k = 0; k < 30; k++) b.step(); expect(u.skillT).toBeGreaterThan(2.8); });
  it('용암이 식기 전에는 그 칸에서 못 싸운다', () => { const b = at('6-1'); until(b, () => !!b.haz && b.haz.warn <= 0); const i = b.haz!.cells[1], u = b.addUnit('bee', 1, i % 7, Math.floor(i / 7), []); run(b, 2); expect(u.stun).toBeGreaterThan(0); until(b, () => !b.haz); run(b, 1); expect(u.stun).toBeLessThanOrEqual(0); });
});

describe('판단이 결과를 바꾼다', () => {
  it('인연과 특별한 칸을 따지는 사람이 손 가는 대로 하는 사람보다 확실히 많이 이긴다', () => {
    const rate = (skill: number): number => { let w = 0; for (let s = 0; s < 40; s++) { const i = [9, 15, 20, 26][s % 4], b = new Battle({ ...expected(i, new Rng(s * 91 + 11)), seed: s + 300, stage: { ...STAGES[i], hp: STAGES[i].hp * 2 }, hard: 0 }), bot = new Bot(skill); while (!b.over && b.time < 900) { bot.think(b); b.step(); b.ev.length = 0; } if (b.over === 'win') w++; } return w / 40; };
    expect(rate(2)).toBeGreaterThan(rate(0) + 0.15);
  }, 30000);
});

describe('소환 안전장치', () => {
  it('근접만 셋 뽑았으면 네 번째는 원거리가 나온다', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const b = quiet({ seed, gold: 999, deck: [...['swordmaster', 'axeman', 'gatekeeper', 'panda', 'pickpocket', 'bandit_boss', 'bone_guard'], 'arbalist'].map((id) => ({ id, lv: 1, perk: 0 as const })) });
      for (let i = 0; i < 4; i++) b.do({ k: 'summon' });
      expect(b.units.some((u) => u.id === 'arbalist')).toBe(true);
    }
  });
});

describe('싸움', () => {
  const foe = (b: Battle, id: string, z = 5): ReturnType<Battle['spawn']> => { b.wave = 0; const e = b.spawn(id, { z, lane: 6 }); e.speed = 0; return e; };
  it('칼은 하늘을 나는 괴물에게 닿지 않지만 성벽에 붙으면 닿는다', () => { const b = quiet(), u = b.addUnit('swordmaster', 1, 3, 2, []); b.recompute(); const e = foe(b, 'bat', 4.9); expect(b.inRange(u, e)).toBe(false); e.z = WALL + 0.8; expect(b.inRange(u, e)).toBe(true); });
  it('보호막은 약한 공격 다섯 번을 막고, 아주 센 공격에는 한꺼번에 벗겨진다', () => { const b = quiet(), e = foe(b, 'alien'), weak = e.max * 0.1; for (let i = 0; i < 5; i++) b.damage(null, e, weak, {}); expect(e.hp).toBe(e.max); b.damage(null, e, weak, {}); expect(e.hp).toBeLessThan(e.max); const f = foe(b, 'alien'); b.damage(null, f, f.max * 1.3, {}); expect(f.shield).toBeLessThanOrEqual(0); expect(f.hp).toBe(f.max); });
  it('해골은 한 번만 다시 일어난다', () => { const b = quiet(), e = foe(b, 'skull'); b.damage(null, e, 1e6, {}); expect(e.dead).toBe(false); b.damage(null, e, 1e6, {}); expect(e.dead).toBe(true); });
  it('도둑이 훔친 금화는 잡으면 돌아온다', () => { const b = quiet(); b.gold = 50; const e = foe(b, 'greendemon', WALL + 0.4); e.speed = 1; run(b, 3); expect(b.gold).toBeLessThan(50); const g = b.gold, st = e.stolen; b.kill(e, null); expect(b.gold).toBeGreaterThanOrEqual(g + st); });
  it('화상과 냉기가 만나면 증기가 터진다', () => { const b = quiet(), u = b.addUnit('pyro', 3, 3, 0, []); b.recompute(); const e = foe(b, 'tree'); b.hit(u, e, 0.1, { el: 'ice' }); b.hit(u, e, 0.1, { el: 'fire' }); expect(b.ev.some((v) => v.t === 'react' && v.id === 'steam')).toBe(true); });
  it('괴물은 겹치지 않고 줄을 서며, 성벽을 때리면 체력이 준다', () => { const b = quiet(); b.wave = 0; for (let i = 0; i < 4; i++) b.spawn('slime', { z: 5 + i, lane: 6 }); run(b, 14); expect(b.wall).toBeLessThan(b.wallMax); const z = b.enemies.filter((e) => e.lane === 6).map((e) => e.z).sort(); for (let i = 1; i < z.length; i++) expect(z[i] - z[i - 1]).toBeGreaterThan(0.2); });
  it('앞줄 문지기는 용의 불길을 막아 준다', () => {
    const go = (n: number): number => { const b = quiet({ stage: STAGE['6-6'] }); b.wave = 9; for (let i = 0; i < n; i++) b.addUnit('gatekeeper', 1, 1 + i * 2, 2, []); b.recompute(); b.wall = b.wallMax; (b as unknown as { spawnBoss(i: string): void }).spawnBoss('b_dragon'); const e = b.enemies[0]; e.z = 10; e.act = 'breath'; e.actT = 0; e.cells = [15, 16, 17]; b.step(); return (b.wallMax - b.wall) / b.wallMax; };
    expect(go(2)).toBeLessThan(go(0) * 0.6);
  });
  it('모든 용병은 앞에 괴물이 있으면 스킬을 쓸 수 있고 숫자가 깨지지 않는다', () => {
    for (const awk of [false, true]) for (const m of MERCS) {
      const b = quiet({ deck: [...ROSTER.slice(0, 7).map((id) => ({ id, lv: 1, perk: 0 as const })), { id: m.id, lv: awk ? 10 : 1, perk: 1 as const }] }); b.wave = 0; const u = b.addUnit(m.id, 3, 3, 2, []); b.addUnit('bee', 1, 2, 2, []); b.recompute(); b.wall = b.wallMax * 0.5;
      for (let i = 0; i < 9; i++) { const e = b.spawn('cactus', { z: WALL + 0.5 + (i % 3) * 0.6, lane: 3 + (i % 7), hp: 400 }); e.speed = 0; e.hp *= 0.3; } u.skillT = 99; let cast = false; for (let i = 0; i < 60; i++) { b.step(); cast ||= u.castAt > 0; } expect(cast, m.id).toBe(true); for (const e of b.enemies) expect(Number.isFinite(e.hp), m.id).toBe(true); expect(Number.isFinite(b.wall) && Number.isFinite(b.gold)).toBe(true);
    }
  });
  it('모든 보스는 자기 기술을 전부 쓴다', () => {
    for (const r of REGIONS) { const b = quiet({ stage: STAGES.find((s) => s.region === REGIONS.indexOf(r) && s.index === 5)!, wall: 1e6 }); b.wave = 0; for (let i = 0; i < 9; i++) b.addUnit(ROSTER[i], 1, 1 + (i % 5), Math.floor(i / 5), []); (b as unknown as { spawnBoss(i: string): void }).spawnBoss(r.boss); const e = b.enemies[0]; e.max = e.hp = 1e9; const seen = new Set<string>(); for (let i = 0; i < 60 * 30; i++) { b.step(); for (const v of b.ev) { if (v.t === 'bossact') seen.add(v.id!); } b.ev.length = 0; } for (const a of e.boss!.acts) if (a !== 'split') expect(seen.has(a), `${r.boss}:${a}`).toBe(true); }
  });
});

describe('자료', () => {
  it('유물 하나하나가 실제로 무언가를 바꾼다', () => { for (const r of RELICS) expect(!!(r.mods || r.unit || r.now), r.id).toBe(true); expect(new Set(RELICS.map((r) => r.id)).size).toBe(RELICS.length); });
  it('단계마다 웨이브가 만들어지고 모든 괴물이 어딘가에 나온다', () => { const seen = new Set<string>(); for (const s of STAGES) { for (let w = 0; w < s.waves; w++) { const d = buildWave({ id: s.id, pool: s.pool, region: s.region, waves: s.waves, boss: s.index === 5 ? REGIONS[s.region].boss : null }, w, 0); expect(d.groups.length).toBeGreaterThan(0); for (const g of d.groups) { expect(ENEMY[g.type]).toBeTruthy(); seen.add(g.type); } } expect(s.goals).toHaveLength(3); } for (const e of ENEMIES) expect(seen.has(e.id), e.id).toBe(true); });
});
