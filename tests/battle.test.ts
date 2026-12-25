import { describe, expect, it } from 'vitest';
import { Battle, COLS, LEVY, SLOT, WALL, cellOf, type BattleConf } from '../src/sim/battle';
import { Bot } from '../src/sim/bot';
import { fire } from '../src/sim/boss';
import { STAGE, STAGES, TILE_V, buildWave } from '../src/data/stages';
import { MERC, MERCS, START_ROSTER } from '../src/data/mercs';
import { BRAND, BRANDS, GREATS } from '../src/data/brands';
import { BOSSES, ENEMIES, ENEMY } from '../src/data/enemies';
import { RELICS } from '../src/data/relics';
import { COMMANDERS, TACTICS } from '../src/data/command';
import { TALENT } from '../src/data/skills';
import { conf, foe, one, quiet, run, until } from './util';

describe('결정성', () => {
  it('같은 씨앗과 같은 조작이면 같은 판이 된다', () => {
    const go = (): string => { const b = new Battle(conf()); run(b, 90, new Bot(1)); return JSON.stringify([b.tick, b.gold, b.wall, b.units.map((u) => [u.id, u.star, u.brands]), b.enemies.length, b.dealt]); };
    expect(go()).toBe(go());
  });
  it('기록을 다시 돌리면 중간부터 이어서 할 수 있다', () => {
    const c = conf({ stage: STAGE['5-5'], rules: ['ambush'] }), a = new Battle(c); run(a, 80, new Bot(2)); const b = Battle.replay(JSON.parse(JSON.stringify(c)) as BattleConf, JSON.parse(JSON.stringify(a.log)) as Battle['log'], a.tick);
    expect([b.tick, b.gold, b.wall, b.units.map((u) => [u.uid, u.id, u.star, u.col, u.row]), b.works, b.levy]).toEqual([a.tick, a.gold, a.wall, a.units.map((u) => [u.uid, u.id, u.star, u.col, u.row]), a.works, a.levy]);
    const e = (x: Battle): string => JSON.stringify([x.enemies.map((q) => [q.id, q.hp, q.x, q.z]), x.soldiers.length, x.zones.length]); expect(e(b)).toBe(e(a));
  });
});

describe('징집과 계승', () => {
  it('금화가 모자라거나 자리가 없으면 징집되지 않는다', () => { const b = quiet(); b.gold = 0; expect(b.do({ k: 'summon' })).toBe(false); b.gold = 1e6; let n = 0; while (b.do({ k: 'summon' })) n++; expect(n).toBe(21); });
  it('징집 등급을 올리면 별이 높은 용병이 온다', () => {
    for (const row of LEVY) expect(row.reduce((a, x) => a + x, 0)).toBeCloseTo(1, 6); const b = quiet(); b.gold = 1e6; while (b.do({ k: 'levy' })); expect(b.levy).toBe(LEVY.length - 1); expect(b.levyCost).toBe(0); for (let i = 0; i < 21; i++) b.do({ k: 'summon' }); expect(b.units.some((u) => u.star >= 3)).toBe(true);
  });
  it('별이 같아야만 계승되고 결과는 늘 별이 오른다', () => {
    const b = quiet(), a = b.addUnit('longeye', 1, 1, 1, []), c = b.addUnit('bulwark', 2, 2, 1, []), d = b.addUnit('embermage', 1, 3, 1, []);
    expect(b.do({ k: 'merge', a: a.uid, b: c.uid })).toBe(false); expect(b.do({ k: 'merge', a: a.uid, b: a.uid })).toBe(false); expect(b.do({ k: 'merge', a: a.uid, b: d.uid })).toBe(true);
    expect(b.at(3, 1)!.star).toBeGreaterThanOrEqual(2); expect(b.units.length).toBe(2); expect(b.at(1, 1)).toBeUndefined();
  });
  it('보여 준 확률의 합은 1이고 실제 결과도 그 확률을 따른다', () => {
    const b = quiet(), a = b.addUnit('griefaxe', 1, 1, 1, []), c = b.addUnit('oathblade', 1, 2, 1, []), o = b.odds(a, c); expect(o.reduce((s, x) => s + x.p, 0)).toBeCloseTo(1, 6);
    const hits: Record<string, number> = {}; for (let s = 0; s < 3000; s++) { const id = b.rngs.merge.weighted(o, (x) => x.p).id; hits[id] = (hits[id] ?? 0) + 1; } for (const x of o) expect(Math.abs((hits[x.id] ?? 0) / 3000 - x.p)).toBeLessThan(0.04);
  });
  it('같은 용병끼리는 그대로 남을 확률이 가장 높고, 지목하면 확률이 오른다', () => {
    const b = quiet(), a = b.addUnit('longeye', 3, 1, 1, []), c = b.addUnit('longeye', 3, 2, 1, []); expect(b.odds(a, c)[0].id).toBe('longeye'); expect(b.odds(a, c)[0].p).toBeGreaterThan(0.35);
    const p = b.odds(a, c).find((x) => x.id === 'embermage')!.p; b.do({ k: 'wish', id: 'embermage' }); expect(b.odds(a, c).find((x) => x.id === 'embermage')!.p).toBeGreaterThan(p * 1.8);
  });
  it('별 4부터 출신이 맞으면 전설이 나올 수 있다', () => {
    const b = quiet(), at = (id1: string, id2: string, s: number): boolean => b.odds(b.addUnit(id1, s, 1, 1, []), b.addUnit(id2, s, 2, 1, [])).some((x) => MERC[x.id].legend); expect(at('griefaxe', 'fence', 3)).toBe(false); const some = MERCS.filter((m) => !m.legend).some((m) => MERCS.filter((n) => !n.legend).some((n) => at(m.id, n.id, 4))); expect(some).toBe(true);
  });
  it('교수대에서 계승하면 격상 확률이 오른다', () => { const st = STAGES.find((s) => s.tiles.some((t) => t.k === 'fortune'))!, t = st.tiles.find((x) => x.k === 'fortune')!, b = quiet({ stage: st }), u = b.addUnit('longeye', 1, t.c, t.r, []); expect(b.ascendChance(u) - b.ascendChance()).toBeCloseTo(TILE_V.fortune, 6); });
  it('근접만 셋 뽑았으면 네 번째는 원거리가 나온다', () => {
    const deck = ['oathblade', 'griefaxe', 'bulwark', 'wolfpelt', 'cutpurse', 'reaper', 'boneshield', 'longeye'].map((id) => one(id)); for (let seed = 1; seed <= 40; seed++) { const b = quiet({ seed, gold: 999, deck }); for (let i = 0; i < 4; i++) b.do({ k: 'summon' }); expect(b.units.some((u) => u.id === 'longeye')).toBe(true); }
  });
});

describe('낙인', () => {
  it('두 사람의 낙인을 모두 물려받고 같은 것은 단계가 오른다', () => { const b = quiet(), h = b.inherit({ brands: [{ id: 'ember', lv: 1 }] }, { brands: [{ id: 'ember', lv: 1 }, { id: 'lucky', lv: 1 }] }, 2); expect(h.keep).toEqual([{ id: 'ember', lv: 2 }, { id: 'lucky', lv: 1 }]); expect(h.lost).toEqual([]); });
  it('자리가 넘치면 단계가 높은 것이 남는다', () => { const b = quiet(), h = b.inherit({ brands: [{ id: 'cold', lv: 1 }, { id: 'giant', lv: 2 }] }, { brands: [{ id: 'lucky', lv: 1 }] }, 2); expect(SLOT(2)).toBe(2); expect(h.keep.map((p) => p.id).sort()).toEqual(['giant', 'lucky']); expect(h.lost.map((p) => p.id)).toEqual(['cold']); });
  it('짝이 맞는 2단계 낙인 둘은 대낙인이 된다', () => { for (const f of GREATS) { const h = quiet().inherit({ brands: [{ id: f.a, lv: 2 }] }, { brands: [{ id: f.b, lv: 2 }] }, 3); expect(h.keep).toEqual([{ id: f.id, lv: 1 }]); expect(h.fused).toEqual([f.id]); } });
  it('모든 낙인은 실제로 능력치를 바꾼다', () => {
    for (const f of GREATS) { expect(BRAND[f.a]).toBeTruthy(); expect(BRAND[f.b]).toBeTruthy(); }
    for (const p of [...BRANDS, ...GREATS]) {
      const b = quiet(), row = p.id === 'back' ? 0 : 3, u = b.addUnit('oathblade', 3, 4, row, []); if (p.id !== 'loner') b.addUnit('griefaxe', 3, 4, row ? 2 : 1, []); u.grow = 3; b.grudge = 50; b.waveTime = 1; b.recompute(); b.wall = b.wallMax * 0.5; b.recompute(); const x = JSON.stringify([u.s, u.atk, u.period, u.range]);
      u.brands = [{ id: p.id, lv: 1 }]; b.recompute(); expect(JSON.stringify([u.s, u.atk, u.period, u.range]), p.id).not.toBe(x);
    }
  });
  it('새 낙인은 자리가 가득 차도 붙고, 가장 낮은 것을 밀어낸다', () => { const b = quiet(), u = b.addUnit('longeye', 1, 1, 1, [{ id: 'cold', lv: 2 }, { id: 'giant', lv: 1 }]); b.give(u, 'lucky', 1); expect(u.brands.map((p) => p.id).sort()).toEqual(['cold', 'lucky']); });
  it('별 4가 되면 낙인을 고른다. 하나는 지금 낙인과 이어진다', () => {
    for (let s = 1; s < 20; s++) { const b = quiet({ seed: s, brands: BRANDS.slice(0, 12).map((p) => p.id) }), a = b.addUnit('longeye', 3, 1, 1, [{ id: 'ember', lv: 1 }]), c = b.addUnit('longeye', 3, 2, 1, []); b.do({ k: 'merge', a: a.uid, b: c.uid }); const p = b.pending[0]; expect(p?.k).toBe('brand'); if (p.k === 'brand') expect(p.opts.some((o) => o === 'ember' || GREATS.some((g) => (g.a === 'ember' && g.b === o) || (g.b === 'ember' && g.a === o)))).toBe(true); }
  });
  it('한 판에 도는 낙인 열넷에는 융합 짝이 적어도 다섯 쌍 있다', () => { for (let s = 0; s < 30; s++) { const p = new Battle(conf({ seed: s })).pool; expect(new Set(p).size).toBe(14); expect(GREATS.filter((f) => p.includes(f.a) && p.includes(f.b)).length).toBeGreaterThanOrEqual(5); } });
});

describe('원한', () => {
  it('가득 차면 셋 중에 고르고, 지목한 용병은 꼭 나온다', () => {
    const b = quiet(); b.upset(999); const a = b.addUnit('longeye', 1, 1, 1, []), c = b.addUnit('griefaxe', 1, 2, 1, []); b.do({ k: 'wish', id: 'bulwark' }); b.do({ k: 'merge', a: a.uid, b: c.uid });
    const p = b.pending[0]; expect(p.k).toBe('pick'); if (p.k !== 'pick') return; expect(p.opts).toHaveLength(3); expect(p.opts).toContain('bulwark'); b.do({ k: 'choose', i: 0, o: p.opts.indexOf('bulwark') }); expect(b.at(2, 1)!.id).toBe('bulwark'); expect(b.grudge).toBe(0);
  });
  it('아껴 두면 평소처럼 계승된다', () => { const b = quiet(); b.upset(999); b.do({ k: 'hold', v: true }); const a = b.addUnit('longeye', 1, 1, 1, []), c = b.addUnit('griefaxe', 1, 2, 1, []); b.do({ k: 'merge', a: a.uid, b: c.uid }); expect(b.pending).toHaveLength(0); expect(b.grudge).toBe(100); });
});

describe('자리와 인연', () => {
  it('칸을 바꾸면 서로 자리를 맞바꾸고 잠긴 칸에는 못 선다', () => { const b = quiet(), a = b.addUnit('longeye', 1, 1, 1, []), c = b.addUnit('griefaxe', 2, 2, 2, []); b.do({ k: 'move', a: a.uid, c: 2, r: 2 }); expect([a.col, a.row, c.col, c.row]).toEqual([2, 2, 1, 1]); expect(b.do({ k: 'move', a: a.uid, c: 0, r: 0 })).toBe(false); });
  it('서로 다른 용병 2, 3, 4명에서 인연이 켜진다', () => { const b = quiet(); b.addUnit('oathblade', 1, 1, 1, []); b.addUnit('oathblade', 1, 2, 1, []); b.recompute(); expect(b.bond('blade')).toBe(0); b.addUnit('griefaxe', 1, 3, 1, []); b.recompute(); expect(b.bond('blade')).toBe(1); b.addUnit('reaper', 1, 4, 1, []); b.recompute(); expect(b.bond('blade')).toBe(2); });
  it('잠긴 칸은 금화로 연다', () => { const b = quiet(), g = b.unlockCost; b.gold = g; expect(b.do({ k: 'unlock', c: 0, r: 1 })).toBe(true); expect(b.gold).toBe(0); expect(b.isOpen(0, 1)).toBe(true); expect(b.unlockCost).toBeGreaterThan(g); });
  it('흉벽에 선 용병은 기절하지 않는다', () => { const st = STAGES.find((s) => s.tiles.some((t) => t.k === 'bulwark'))!, t = st.tiles.find((x) => x.k === 'bulwark')!, b = quiet({ stage: st }), u = b.addUnit('longeye', 1, t.c, t.r, []); b.daze(u, 'stun', 3); expect(u.stun).toBe(0); });
});

describe('특성과 각성', () => {
  it('갈림길마다 다른 결과가 나오고, 각성과 완성이 더 강하게 만든다', () => {
    for (const m of MERCS) {
      const kit = (lv: number, a: 0 | 1 | 2 = 1, c: 0 | 1 | 2 = 1): string => { const b = quiet({ deck: [one(m.id, lv, a, c), ...START_ROSTER.filter((x) => x !== m.id).slice(0, 7).map((x) => one(x))] }); const k = b.kit(m.id); return JSON.stringify([k.ops, k.skill]); };
      expect(kit(5, 1), m.id).not.toBe(kit(5, 2)); expect(kit(4), m.id).not.toBe(kit(5)); expect(kit(9), m.id).not.toBe(kit(10)); expect(kit(15, 1, 1), m.id).not.toBe(kit(15, 1, 2)); expect(kit(19), m.id).not.toBe(kit(20)); for (const t of [...m.fork.flat(), m.mastery]) expect(TALENT[t], `${m.id}:${t}`).toBeTruthy();
    }
  });
  it('모든 용병은 앞에 적이 있으면 기술을 쓰고 숫자가 깨지지 않는다', () => {
    for (const lv of [1, 20]) for (const m of MERCS) {
      const b = quiet({ deck: [...START_ROSTER.filter((x) => x !== m.id).slice(0, 7).map((id) => one(id)), one(m.id, lv, 2, 2)] }); b.wave = 0; const u = b.addUnit(m.id, 3, 4, 3, []); b.addUnit('longeye', 1, 3, 3, []); b.recompute(); b.wall = b.wallMax * 0.5;
      for (let i = 0; i < 9; i++) { const e = b.spawn('raider', { z: WALL + 0.6 + (i % 3) * 0.6, lane: 4 + i, hp: 900 }); e.speed = 0; e.hp *= 0.35; } u.skillT = 99; let cast = false; for (let i = 0; i < 90; i++) { b.step(); cast ||= u.castAt > 0; } expect(cast, m.id).toBe(true); for (const e of b.enemies) expect(Number.isFinite(e.hp) && Number.isFinite(e.z), m.id).toBe(true); expect(Number.isFinite(b.wall) && Number.isFinite(b.gold)).toBe(true);
    }
  });
});

describe('적의 특성', () => {
  it('칼은 하늘을 나는 적에게 닿지 않지만 성문에 붙으면 닿는다', () => { const b = quiet(), u = b.addUnit('oathblade', 1, 4, 3, []); b.recompute(); const e = foe(b, 'insect', WALL + 1.9); expect(b.inRange(u, e)).toBe(false); e.z = WALL + 0.8; expect(b.inRange(u, e)).toBe(true); });
  it('보호막은 약한 공격 다섯 번을 막고, 아주 센 공격에는 한꺼번에 벗겨진다', () => { const b = quiet(), e = foe(b, 'cultist'), weak = e.max * 0.1; for (let i = 0; i < 5; i++) b.damage(null, e, weak, {}); expect(e.hp).toBe(e.max); b.damage(null, e, weak, {}); expect(e.hp).toBeLessThan(e.max); const f = foe(b, 'cultist'); b.damage(null, f, f.max * 1.3, {}); expect(f.shield).toBeLessThanOrEqual(0); expect(f.hp).toBe(f.max); });
  it('해골은 한 번만 다시 일어나고, 처형하거나 진혼비 곁이면 일어나지 못한다', () => {
    const b = quiet(), e = foe(b, 'skeleton'); b.damage(null, e, 1e6, {}); expect(e.dead).toBe(false); b.damage(null, e, 1e6, {}); expect(e.dead).toBe(true); const f = foe(b, 'skeleton'); b.damage(null, f, 1e6, { dot: true, final: true }); expect(f.dead).toBe(true);
    b.gold = 999; expect(b.do({ k: 'build', i: 2, id: 'requiem' })).toBe(true); const g = foe(b, 'skeleton', 9.9); b.damage(null, g, 1e6, {}); expect(g.dead).toBe(true);
  });
  it('도둑이 훔친 금화는 잡으면 돌아온다', () => { const b = quiet(); b.gold = 50; const e = foe(b, 'goblin', WALL + 0.4); e.speed = 1; run(b, 3); expect(b.gold).toBeLessThan(50); const g = b.gold, st = e.stolen; b.kill(e, null); expect(b.gold).toBeGreaterThanOrEqual(g + st); });
  it('화상과 냉기가 만나면 증기가 터진다', () => { const b = quiet(), u = b.addUnit('embermage', 3, 4, 1, []); b.recompute(); const e = foe(b, 'orc'); e.hp = e.max = 1e6; b.hit(u, e, 0.1, { el: 'ice' }); b.hit(u, e, 0.1, { el: 'fire' }); expect(b.ev.some((v) => v.t === 'react' && v.id === 'steam')).toBe(true); });
  it('적은 겹치지 않고 줄을 서며 성벽을 무너뜨린다', () => { const b = quiet(); b.wave = 0; for (let i = 0; i < 4; i++) b.spawn('raider', { z: 5 + i, lane: 8 }); run(b, 14); expect(b.wall).toBeLessThan(b.wallMax); const z = b.enemies.filter((e) => e.lane === 8).map((e) => e.z).sort(); for (let i = 1; i < z.length; i++) expect(z[i] - z[i - 1]).toBeGreaterThan(0.2); });
  it('암살자는 숨어서 오고, 봉화가 비추면 드러난다', () => {
    const b = quiet(); b.gold = 999; b.wave = 0; const e = b.spawn('nightblade'); expect(e.hidden).toBe(true); expect(b.targetable(e)).toBe(false); e.speed = 0; e.x = 0; e.z = 10; b.do({ k: 'build', i: 2, id: 'beacon' }); run(b, 1); expect(e.hidden).toBe(false);
  });
  it('암살자가 문에 닿으면 앞줄을 쓰러뜨리지만 방패는 막아 낸다', () => {
    const go = (id: string): [number, number] => { const b = quiet(), u = b.addUnit(id, 1, 4, 3, []); u.def = { ...u.def, atk: 0 }; b.recompute(); const e = foe(b, 'nightblade', WALL + 0.5); e.speed = 1; e.hp = e.max = 1e9; run(b, 1); return [u.stun, e.stun]; }; expect(go('oathblade')[0]).toBeGreaterThan(2); const [u, e] = go('bulwark'); expect(u).toBe(0); expect(e).toBeGreaterThan(0);
  });
  it('공성추는 길 위의 시설을 부수고, 시설은 시간이 지나면 다시 선다', () => { const b = quiet(); b.gold = 999; b.do({ k: 'build', i: 2, id: 'ballista' }); b.wave = 0; const e = b.spawn('ram', { lane: 8, z: 11 }); expect(until(b, () => b.works[2]!.down > 0)).toBe(true); b.kill(e, null, true); expect(until(b, () => b.works[2]!.down <= 0)).toBe(true); });
  it('방패벽은 뒤에 숨은 적에게 가는 화살을 막는다', () => {
    const go = (wall: boolean): number => { const b = quiet(), u = b.addUnit('longeye', 5, 4, 1, []); u.def = { ...u.def, period: 0.3 }; b.recompute(); const e = foe(b, 'necromancer', 9); e.hp = e.max = 1e9; if (wall) { const w = foe(b, 'shieldwall', 7.5); w.hp = w.max = 1e9; } u.aim = 'strong'; e.hp += 1; run(b, 3); return 1e9 - e.hp; }; expect(go(true)).toBeLessThan(go(false) * 0.5);
  });
  it('사제는 다친 적을 고치고 강령술사는 쓰러진 적을 일으킨다', () => {
    const b = quiet(), p = foe(b, 'hpriest', 9), e = foe(b, 'orc', 8.5); p.timer = 0; e.hp = e.max * 0.5; run(b, 1); expect(e.hp).toBeGreaterThan(e.max * 0.5); const c = quiet(), n = foe(c, 'necromancer', 9), d = foe(c, 'raider', 8); c.damage(null, d, 1e6, {}); expect(c.graves.length).toBe(1); n.timer = 0; run(c, 1); expect(c.enemies.some((x) => x.minion && x.def.id === 'raider')).toBe(true);
  });
  it('저주에 걸리면 기술을 못 쓰고, 거미줄에 걸리면 눌러서 풀 수 있다', () => { const b = quiet(), u = b.addUnit('longeye', 1, 4, 1, []); b.recompute(); b.daze(u, 'mute', 5); u.skillT = 1; b.charge(u, 5); expect(u.skillT).toBe(1); b.daze(u, 'seize', 4.5); expect(b.do({ k: 'peel', a: u.uid })).toBe(true); b.do({ k: 'peel', a: u.uid }); expect(u.seize).toBe(0); expect(b.count.peeled).toBe(1); });
});

describe('시설과 망자 병사', () => {
  it('자리에 짓고 올리고 허문다. 값의 절반이 돌아온다', () => { const b = quiet(); b.gold = 200; expect(b.do({ k: 'build', i: 0, id: 'thorns' })).toBe(true); expect(b.gold).toBe(170); expect(b.do({ k: 'build', i: 1, id: 'thorns' })).toBe(false); expect(b.do({ k: 'raise', i: 0 })).toBe(true); expect(b.gold).toBe(115); expect(b.do({ k: 'raze', i: 0 })).toBe(true); expect(b.gold).toBe(157); });
  it('불이 닿으면 기름 구덩이가 타오른다', () => { const b = quiet(); b.gold = 999; b.do({ k: 'build', i: 2, id: 'oil' }); run(b, 2); const e = foe(b, 'orc', 9.9); e.hp = e.max = 1e6; b.applyBurn(null, e, 10); const h = e.hp; run(b, 1); expect(h - e.hp).toBeGreaterThan(50); });
  it('망자 병사는 길을 막고 적과 싸우다 쓰러진다', () => { const b = quiet(); b.wave = 0; const e = b.spawn('orc', { lane: 8, z: 9 }); b.enlist(null, 8, 7, 60, 0); run(b, 5); expect(e.z).toBeGreaterThan(6.8); expect(until(b, () => !b.soldiers.length, 60)).toBe(true); });
});

describe('지휘 기술', () => {
  it('모든 지휘 기술은 쓸 수 있고 다시 쓰려면 기다려야 한다', () => {
    for (const t of TACTICS) {
      const c = COMMANDERS.find((x) => x.skill === t.id)?.id ?? 'valen', b = quiet({ commander: c, tactics: [t.id, 'bolt'] }); b.gold = 500; b.wave = 0; const u = b.addUnit('longeye', 2, 4, 1, []); b.addUnit('griefaxe', 2, 3, 3, []); b.recompute(); foe(b, 'raider', 8); b.wall *= 0.5; const i = b.tactics.indexOf(t.id); b.tacCd[i] = 0;
      expect(b.do({ k: 'tactic', i, x: 0, z: 8, uid: u.uid }), t.id).toBe(true); expect(b.tacCd[i], t.id).toBeGreaterThan(10); expect(b.do({ k: 'tactic', i, x: 0, z: 8, uid: u.uid }), t.id).toBe(false); run(b, 2);
    }
  });
  it('왕의 칙령으로 오른 별은 다음 웨이브에 돌아온다', () => { const b = quiet({ tactics: ['decree', 'bolt'] }), u = b.addUnit('longeye', 3, 4, 1, []); b.wave = 0; b.tacCd[1] = 0; b.do({ k: 'tactic', i: 1, uid: u.uid }); expect(u.star).toBe(4); b.nextIn = 0.01; until(b, () => b.wave === 1, 5); expect(u.star).toBe(3); });
});

describe('날씨', () => {
  const at = (id: string): Battle => { const b = quiet({ stage: STAGE[id] }); b.wave = 2; b.waveTime = 0; b.spawn('raider', { z: 14 }).speed = 0; return b; };
  it('첫 지역에는 날씨가 없다', () => { const b = at('1-4'); run(b, 25); expect(b.haz).toBe(null); });
  it('고드름은 미리 알리고, 그 칸에 남은 용병만 언다', () => {
    const b = at('3-1'), us = [2, 3, 4].map((c) => b.addUnit('bulwark', 1, c, 1, [])); expect(until(b, () => !!b.haz)).toBe(true); expect(b.haz!.id).toBe('icicle'); expect(b.haz!.warn).toBeGreaterThan(3); const hit = us.filter((u) => b.haz!.cells.includes(cellOf(u.col, u.row))); expect(hit.length).toBeGreaterThan(1);
    const to = b.open.findIndex((o, i) => o && !b.haz!.cells.includes(i) && !b.at(i % COLS, Math.floor(i / COLS))); expect(b.do({ k: 'move', a: hit[0].uid, c: to % COLS, r: Math.floor(to / COLS) })).toBe(true); until(b, () => b.haz!.warn <= 0); expect(hit[0].stun).toBe(0); expect(hit[1].stun).toBeGreaterThan(2);
  });
  it('재해가 있는 지역마다 예고와 끝이 있다', () => { for (const r of [2, 3, 4, 5, 6, 7, 8]) { const b = at(`${r}-1`); b.addUnit('longeye', 1, 4, 1, []); expect(until(b, () => !!b.haz), `${r}`).toBe(true); expect(b.haz!.warn, `${r}`).toBeGreaterThan(1); expect(until(b, () => !b.haz, 40), `${r}`).toBe(true); } });
});

describe('군주와 부관', () => {
  it('모두가 자기 기술을 전부 쓴다', () => {
    for (const d of BOSSES) { const b = quiet({ stage: STAGES.find((s) => s.boss === d.id)!, wall: 1e7 }); b.wave = 0; START_ROSTER.forEach((id, i) => b.addUnit(id, 1, 1 + (i % 7), 1 + Math.floor(i / 7), [])); b.recompute(); const e = b.spawnBoss(d.id); e.max = 1e9; e.hp = 4e8; const seen = new Set<string>(); for (let i = 0; i < 110 * 30; i++) { b.step(); for (const v of b.ev) if (v.t === 'bossact') seen.add(v.id!); b.ev.length = 0; if (b.enemies.length > 60) b.enemies.splice(20, 30); } for (const a of [...d.acts, ...d.rage]) if (a !== 'split') expect(seen.has(a), `${d.id}:${a}`).toBe(true); }
  }, 30000);
  it('표시된 앞줄에 방패를 세우면 불길을 막는다', () => {
    const go = (n: number): number => { const b = quiet({ stage: STAGE['4-8'] }); b.wave = 9; for (let i = 0; i < n; i++) b.addUnit('bulwark', 1, 3 + i, 3, []); b.recompute(); b.wall = b.wallMax; const e = b.spawnBoss('l_dragon'); e.z = 10; e.cells = [3, 4, 5].map((c) => cellOf(c, 3)); fire(b, e, 'breath'); return (b.wallMax - b.wall) / b.wallMax; }; expect(go(2)).toBeLessThan(go(0) * 0.5);
  });
  it('돌진을 준비하는 군주를 기절시키면 돌진이 끊긴다', () => { const b = quiet({ stage: STAGE['3-4'] }); b.wave = 5; const e = b.spawnBoss('b_troll'); e.act = 'charge'; e.actT = 1; b.stun(e, 2); expect(e.act).toBe(null); });
});

describe('전장 자료', () => {
  it('유물 하나하나가 실제로 무언가를 바꾼다', () => { for (const r of RELICS) expect(!!(r.ops.length || r.unit || r.now), r.id).toBe(true); expect(new Set(RELICS.map((r) => r.id)).size).toBe(RELICS.length); });
  it('모든 전장의 웨이브가 만들어지고 모든 적이 어딘가에 나온다', () => {
    const seen = new Set<string>(); for (const s of STAGES) { for (let w = 0; w < s.waves; w++) { const d = buildWave(s, w); expect(d.groups.length, `${s.id}:${w}`).toBeGreaterThan(0); const n = d.groups.reduce((a, g) => a + g.n, 0); expect(n, `${s.id}:${w}`).toBeGreaterThan(d.boss ? 1 : 3); for (const g of d.groups) { expect(ENEMY[g.type], g.type).toBeTruthy(); seen.add(g.type); } } expect(s.goals).toHaveLength(3); } for (const e of ENEMIES) expect(seen.has(e.id), e.id).toBe(true);
  });
  it('원정에서는 용병과 유물, 시설, 금화를 들고 다음 싸움으로 간다', () => {
    const a = new Battle(conf()); run(a, 60, new Bot(1)); a.gold = 300; a.do({ k: 'build', i: 1, id: 'ballista' }); const c = a.carry(), b = new Battle(conf({ carry: JSON.parse(JSON.stringify(c)), from: 4, seed: 9 })); expect(b.units.map((u) => [u.id, u.star, u.col, u.row])).toEqual(a.units.map((u) => [u.id, u.star - u.lent, u.col, u.row])); expect([b.gold, b.relics, b.works.map((w) => w?.id)]).toEqual([a.gold, a.relics, a.works.map((w) => w?.id)]); expect(b.hpMul(b.waveN)).toBeGreaterThan(a.hpMul(0));
  });
  it('보스 연전은 군주를 차례로 내보낸다', () => { const b = new Battle(conf({ gauntlet: ['b_orc', 'l_traitor'], rules: [] })); expect(b.waves).toBe(2); expect(b.preview(1)!.boss).toBe('l_traitor'); b.nextIn = 0.1; run(b, 6); expect(b.enemies.some((e) => e.boss?.id === 'b_orc')).toBe(true); });
});
