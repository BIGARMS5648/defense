import { describe, expect, it } from 'vitest';
import { createBattle, deploy, drain, step, useMaestro, run, type Content } from '../src/sim/battle';
import type { BattleConfig, PetDef, UnitDef } from '../src/sim/types';

const pet = (id: string, o: Partial<PetDef> = {}): PetDef => ({ id, name: { ko: id, en: id }, sect: 'drum', hp: 100, atk: 10, spd: 3, kb: 2, cost: 50, cool: 1,
  attack: { kind: 'melee', range: 1.5, cd: 1, wind: 0.2 }, legs: [], waist: [], head: [], evos: [] as never, ...o });
const foe = (id: string, o: Partial<UnitDef> = {}): UnitDef => ({ id, name: { ko: id, en: id }, hp: 60, atk: 10, spd: 2, kb: 1, attack: { kind: 'melee', range: 1.5, cd: 1, wind: 0.2 }, ...o });
const content: Content = {
  pets: Object.fromEntries([pet('a'), pet('b', { sect: 'string' }), pet('c', { sect: 'vocal' }), pet('tank', { hp: 1000 }), pet('weak', { hp: 5, spd: 4 }),
    pet('buff', { waist: [{ k: 'stat', s: 'atk', v: 1, to: 'stack' }], legs: [{ k: 'stat', s: 'spd', v: 1, to: 'stack' }] })].map(p => [p.id, p])),
  foes: Object.fromEntries([foe('g'), foe('fly', { tags: ['flying'], spd: 0.0001 }), foe('wall', { hp: 1e6, atk: 0, spd: 0.0001, kb: 0 }), foe('ram', { attack: { kind: 'melee', range: 1.5, cd: 1, wind: 0.1 }, always: [{ k: 'hit', topple: 1 }] }),
    foe('lob', { atk: 20, spd: 0.0001, attack: { kind: 'lob', range: 12, cd: 1, wind: 0.1 } }), foe('killer', { atk: 9999, hp: 9999 })].map(p => [p.id, p])),
  recipes: [{ id: 'abc', name: { ko: '', en: '' }, need: ['a', 'b', 'c'], ordered: true, eff: [{ k: 'stat', s: 'atk', v: 0.5, to: 'stack' }] }],
};
const cfg = (o: Partial<BattleConfig> = {}): BattleConfig => ({ seed: 7, region: 1, lanes: 1, len: 30, baseHp: 500, enemyHp: 500, power: { hp: 1, atk: 1 }, waves: [], gim: [], flags: [], goal: { k: 'siege' },
  deck: ['a', 'b', 'c', 'tank', 'weak', 'buff'].map(id => ({ id, level: 1 })), maestro: [], mods: [{ rules: { start: 5000, cap: 50, cool: 0 } }], ...o });
const make = (o: Partial<BattleConfig> = {}) => createBattle(cfg(o), content);
const tick = (b: ReturnType<typeof make>, s: number) => { for (let i = 0; i < s * 30 && !b.over; i++) step(b); };
const tower = (b: ReturnType<typeof make>, slots: number[], lane = 0) => { deploy(b, slots[0], { lane }); const id = b.stacks[b.stacks.length - 1].id; tick(b, 0.1); for (const s of slots.slice(1)) { const r = deploy(b, s, { lane, stack: id }); expect(r).toBe('ok'); tick(b, 1); } return b.stacks.find(s => s.id === id)!; };

describe('동물탑 전투 코어', () => {
  it('같은 시드와 입력은 같은 결과를 낸다', () => {
    const go = () => { const b = make({ waves: [{ id: 'g', at: 1, n: 8, gap: 1.5 }] }); for (let i = 0; i < 1800; i++) { if (i % 90 === 0) deploy(b, i % 3, { lane: 0 }); step(b); } return JSON.stringify([b.baseHp, b.stacks.map(s => [s.x, s.units.map(u => u.hp)])]); };
    expect(go()).toBe(go());
  });
  it('쌓으면 다리/허리/머리 역할이 정해지고 허리 효과는 허리일 때만 돈다', () => {
    const b = make(); const st = tower(b, [0, 5, 1]);
    expect(st.units.map(u => u.def.id)).toEqual(['a', 'buff', 'b']);
    expect(st.units[0].c.atk).toBeCloseTo(20 * 1, 0);
    const solo = tower(make(), [5]); expect(solo.units[0].c.atk).toBeCloseTo(10, 0); expect(solo.units[0].c.spd).toBeCloseTo(6, 0);
  });
  it('위층일수록 사거리가 길다', () => { const st = tower(make(), [0, 0, 0]); expect(st.units[2].c.range).toBeGreaterThan(st.units[1].c.range); expect(st.units[1].c.range).toBeGreaterThan(st.units[0].c.range); });
  it('다리가 쓰러지면 와르르 내려앉아 위층이 새 다리가 된다', () => {
    const b = make({ waves: [{ id: 'g', at: 0, n: 3, gap: 0.5, mul: 3 }] }); const st = tower(b, [4, 3, 1]); drain(b); let fell = false;
    for (let i = 0; i < 900 && !fell; i++) { step(b); fell = drain(b).some(e => e.t === 'fall'); }
    expect(fell).toBe(true); expect(st.units[0].def.id).toBe('tank');
  });
  it('여러 층이 같은 틱에 쓰러져도 남은 층의 순서가 유지된다', () => {
    const b = make(); const st = tower(b, [0, 1, 3]); st.units[0].hp = 0; st.units[1].hp = -5; step(b);
    expect(st.units.map(u => u.def.id)).toEqual(['tank']); expect(b.stats.lost).toBe(2);
  });
  it('넘어뜨리기는 탑을 낱개로 흩는다', () => {
    const b = make({ waves: [{ id: 'ram', at: 0 }] }); tower(b, [3, 3, 3]); drain(b); let into = 0;
    for (let i = 0; i < 900 && !into; i++) { step(b); const e = drain(b).find(e => e.t === 'topple'); if (e?.t === 'topple') into = e.into.length; }
    expect(into).toBe(2); expect(b.stacks.filter(s => s.team === 0).length).toBe(3);
  });
  it('하늘의 적은 위층만 공격할 수 있다', () => {
    const solo = make({ waves: [{ id: 'fly', at: 0 }] }); step(solo); solo.stacks[0].x = 6; deploy(solo, 0, { lane: 0 }); tick(solo, 4); const f1 = solo.stacks.find(s => s.team === 1)!; expect(f1.units[0].hp).toBe(60);
    const b = make({ waves: [{ id: 'fly', at: 0 }] }); step(b); b.stacks[0].x = 14; tower(b, [0, 0]); tick(b, 5); const f = b.stacks.find(s => s.team === 1); expect(!f || f.units[0].hp < 60).toBe(true);
  });
  it('곡사 공격은 머리부터 맞는다', () => { const b = make({ waves: [{ id: 'lob', at: 0 }] }); step(b); b.stacks[0].x = 14; const st = tower(b, [3, 3]); tick(b, 3); expect(st.units[1].hp).toBeLessThan(1000); expect(st.units[0].hp).toBeGreaterThan(st.units[1].hp); });
  it('합주와 화음이 발동하고 기록된다', () => {
    const b = make(); const st = tower(b, [0, 1, 2]); expect(st.recipe).toBe('abc'); expect(st.harmony).toBe('chord'); expect(b.stats.recipes.has('abc')).toBe(true);
    const u = tower(make(), [0, 0, 0]); expect(u.harmony).toBe('unison');
  });
  it('가득 찬 탑, 재사용 대기, 흥 부족은 이유를 알려주고 흥을 쓰지 않는다', () => {
    const b = make(); const st = tower(b, [0, 0, 0]); const g = b.groove; expect(deploy(b, 0, { lane: 0, stack: st.id })).toBe('full'); expect(b.groove).toBe(g);
    b.groove = 0; expect(deploy(b, 1, { lane: 0 })).toBe('groove'); expect(deploy(b, 1, { lane: 0, stack: 999 })).toBe('gone');
    const c = make({ mods: [{ rules: { start: 500, cap: 9 } }] }); expect(deploy(c, 0, { lane: 0 })).toBe('ok'); expect(deploy(c, 0, { lane: 0 })).toBe('cooldown');
  });
  it('날아가는 동안 탑이 사라지면 그 자리에 홀로 착지한다', () => {
    const b = make(); const st = tower(b, [0]); st.x = 10; expect(deploy(b, 1, { lane: 0, stack: st.id })).toBe('ok'); st.units[0].hp = 0; tick(b, 1.2);
    const s = b.stacks.filter(s => s.team === 0); expect(s.length).toBe(1); expect(s[0].units[0].def.id).toBe('b'); expect(s[0].x).toBeGreaterThan(5);
  });
  it('두 성문이 같은 틱에 무너지면 승리로 처리한다', () => { const b = make(); b.baseHp = 0; b.enemyHp = 0; step(b); expect(b.over).toBe(true); expect(b.win).toBe(true); });
  it('혼자 두면 성문이 무너져 패배한다', () => { const b = make({ waves: [{ id: 'killer', at: 0 }] }); tick(b, 60); expect(b.over).toBe(true); expect(b.win).toBe(false); });
  it('성문 종은 반피 아래로 떨어질 때 한 번만 울려 적을 밀어내고, 그 한 방에는 무너지지 않는다', () => {
    const b = make({ waves: [{ id: 'killer', at: 0 }] }); let bells = 0, x = 0; for (let i = 0; i < 1800 && !b.over; i++) { const g = b.groove; step(b); if (drain(b).some(e => e.t === 'bell')) { bells++; expect(b.baseHp).toBeGreaterThan(0); expect(b.groove).toBeGreaterThan(g); x = b.stacks.find(s => s.team === 1)!.x; tick(b, 1); expect(b.stacks.find(s => s.team === 1)!.x).toBeGreaterThan(x); } }
    expect(bells).toBe(1); expect(b.over).toBe(true); expect(b.win).toBe(false);
  });
  it('버티기와 호위 목표', () => {
    const s = make({ goal: { k: 'survive', t: 5 } }); tick(s, 6); expect(s.win).toBe(true);
    const e = make({ goal: { k: 'escort', hp: 300 }, len: 12 }); tick(e, 40); expect(e.win).toBe(true);
  });
  it('저중력에서는 5층까지 쌓는다', () => { const st = tower(make({ gim: [{ k: 'lowgrav' }] }), [0, 0, 0, 0, 0]); expect(st.units.length).toBe(5); });
  it('지휘: 뒤집기는 층 순서를 바꾸고 게이지를 쓴다', () => { const b = make({ maestro: ['flip'] }); const st = tower(b, [0, 1, 2]); b.gauge = 100; expect(useMaestro(b, 0, { lane: 0, stack: st.id })).toBe(true); expect(st.units.map(u => u.def.id)).toEqual(['c', 'b', 'a']); expect(b.gauge).toBeLessThan(100); });
  it('run은 봇 없이도 끝까지 진행한다', () => { const b = make({ waves: [{ id: 'killer', at: 0 }] }); run(b, () => {}, 120); expect(b.over).toBe(true); });
});
