import { describe, expect, it } from 'vitest';
import { load, newSave, pack, persist, unpack, type Store } from '../src/meta/save';
import { cap, checkAch, cleanDeck, clearedCount, finish, levelUp, offerRelics, sendExped, stageSession, upgradeTown } from '../src/meta/profile';
import { BANDS, DAILY_COUNT, battleDone, buy, choose, dailyConfig, dailyIndex, enter, endlessConfig, leaveShop, makeMap, reachable, rest, settleTour, startTour, takeReward, tourConfig } from '../src/meta/tour';
import { ACHIEVEMENTS, EXPEDITIONS, TRIALS, trialConfig } from '../src/data/meta';
import { RELICS } from '../src/data/relics';
import dailyPower from '../src/data/daily.json';
import { createBattle, run } from '../src/sim/battle';
import { POLICIES, makeBot } from '../src/sim/bot';
import { Rng } from '../src/sim/rng';
import { PETS } from '../src/data/pets'; import { FOES } from '../src/data/foes'; import { RECIPES } from '../src/data/recipes';
const content = { pets: PETS, foes: FOES, recipes: RECIPES };
const mem = (): Store & { d: Record<string, string> } => { const d: Record<string, string> = {}; return { d, read: k => d[k] ?? null, write: (k, v) => { d[k] = v; } }; };
describe('저장', () => {
  it('왕복 저장이 같다', () => { const s = newSave(); s.coins = 777; expect(unpack(pack(s))).toEqual(s); });
  it('본 저장이 깨지면 백업에서 복구하고 깨진 파일을 따로 남긴다', () => { const st = mem(), s = newSave(); s.coins = 5; persist(st, s); s.coins = 9; persist(st, s); st.d.main = st.d.main.slice(0, 90); const r = load(st); expect(r.status).toBe('restored'); expect(r.save.coins).toBe(5); expect(st.d.broken).toBeTruthy(); });
  it('깨진 본 저장이 정상 백업을 덮어쓰지 않는다', () => { const st = mem(), s = newSave(); s.coins = 5; persist(st, s); s.coins = 6; persist(st, s); st.d.main = 'garbage'; persist(st, newSave()); expect(unpack(st.d.backup).coins).toBe(5); });
  it('둘 다 깨지면 상태를 알린다', () => { const st = mem(); st.d.main = 'x'; st.d.backup = 'y'; expect(load(st).status).toBe('broken'); expect(st.d.broken).toBe('x'); });
  it('저장이 실패하면 알려 준다', () => { const st = mem(); expect(persist(st, newSave())).toBe(true); expect(persist({ read: st.read, write: () => false }, newSave())).toBe(false); });
  it('옛 버전은 이전하고, 더 새로운 버전은 건드리지 않는다', () => {
    const old = { ...newSave(), v: 1, endless: { best: 88 }, coins: 42 } as unknown as ReturnType<typeof newSave>; delete (old as unknown as Record<string, unknown>).offer; const up = unpack(pack(old)); expect(up.v).toBe(2); expect(up.endless).toBe(88); expect(up.coins).toBe(42);
    const st = mem(); st.d.main = pack({ ...newSave(), v: 99 }); expect(load(st).status).toBe('newer'); expect(st.d.broken).toBeTruthy();
  });
  it('이상한 값은 안전한 값으로 채운다', () => { const s = newSave() as unknown as Record<string, unknown>; s.coins = 'lots'; (s.pets as Record<string, { lv: number }>).cat.lv = 900; const r = unpack(pack(s as never)); expect(typeof r.coins).toBe('number'); expect(r.pets.cat.lv).toBe(50); });
});
describe('성장', () => {
  it('레벨은 상한과 코인을 넘지 못한다', () => { const s = newSave(); s.coins = 1e6; levelUp(s, 'cat', 99); expect(s.pets.cat.lv).toBe(cap(s)); s.coins = 0; expect(levelUp(s, 'dog')).toBe(0); });
  it('첫 클리어는 보상, 동료, 별을 주고 두 번째는 줄어든다', () => {
    const s = newSave(); const win = (id: string) => { const ses = stageSession(s, id, false), b = createBattle(ses.cfg, content); b.enemyHp = 0; run(b, () => {}, 1); return finish(s, ses, b); };
    win('1-1'); const a = win('1-2'); expect(a.pet).toBe('bunny'); expect(s.pets.bunny).toBeTruthy(); expect(a.newStars & 1).toBe(1); const c = win('1-2'); expect(c.coins).toBeLessThan(a.coins); expect(c.newStars).toBe(0); expect(clearedCount(s)).toBe(2);
  });
  it('덱 정리는 없는 카드와 중복을 뺀다', () => { const s = newSave(); s.decks[0].cards = ['cat', 'cat', 'lion', 'dog']; expect(cleanDeck(s).cards).toEqual(['cat', 'dog']); });
  it('원정과 마을은 조건을 지킨다', () => { const s = newSave(); s.coins = 1e5; s.notes = 99; expect(upgradeTown(s, 'camp')).toBe(false); for (let i = 1; i <= 10; i++) s.stages[`1-${i}`] = { s: 1, h: 0, tries: 1 }; expect(upgradeTown(s, 'camp')).toBe(true); expect(sendExped(s, 'street', ['cat'])).toBe(false); expect(sendExped(s, 'street', ['cat', 'dog'])).toBe(true); expect(sendExped(s, 'wedding', ['cat', 'dog', 'chick'])).toBe(false); });
  it('원정대가 가져온 유물은 같은 순간의 유물 선택지와 겹치지 않는다', () => {
    for (let k = 0; k < 120; k++) { const s = newSave(); s.created = k; for (let i = 1; i < 5; i++) s.stages[`1-${i}`] = { s: 1, h: 0, tries: 1 }; s.relics = RELICS.slice(5).map(r => r.id); s.exped = EXPEDITIONS.map(e => ({ id: e.id, pets: ['cat', 'dog'], left: 1 }));
      const ses = stageSession(s, '1-5', false), b = createBattle(ses.cfg, content); b.enemyHp = 0; run(b, () => {}, 1); const r = finish(s, ses, b), got = r.exped.map(e => e.relic).filter(Boolean); expect(r.relicOffer?.length).toBe(3); for (const id of got) expect(r.relicOffer).not.toContain(id); expect(new Set(s.relics).size).toBe(s.relics.length); }
  });
  it('업적은 한 번만 준다', () => { const s = newSave(); s.stages['1-1'] = { s: 1, h: 0, tries: 1 }; const n = s.notes; expect(checkAch(s)).toContain('FIRST_SHOW'); expect(s.notes).toBeGreaterThan(n); expect(checkAch(s)).toEqual([]); expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(50); });
  it('유물 제안은 중복이 없다', () => { const s = newSave(); const o = offerRelics(s, new Rng(3), 3); expect(new Set(o).size).toBe(3); });
});
describe('순회공연', () => {
  it('지도는 시드로 재현되고 모든 길이 보스로 이어진다', () => {
    for (let seed = 1; seed <= 300; seed++) for (const act of [0, 1, 2]) { const m = makeMap(seed, act); if (seed < 5) expect(m).toEqual(makeMap(seed, act)); const boss = m[m.length - 1]; expect(boss.kind).toBe('boss'); for (const n of m) { if (n !== boss) expect(n.next.length).toBeGreaterThan(0); if (n.row > 0) expect(m.some(p => p.next.includes(n.id))).toBe(true); } }
  });
  it('끝까지 진행하면 정산이 한 번만 되고 프로필과 분리된다', () => {
    const s = newSave(), t = s.tour.run = startTour(77, 0, BANDS[0].id); let guard = 0; const petsBefore = JSON.stringify(s.pets);
    while (t.phase !== 'over' && guard++ < 200) { if (t.phase === 'map') enter(t, reachable(t)[0]); else if (t.phase === 'battle') { const b = createBattle(tourConfig(t), content); b.over = true; b.win = true; battleDone(t, b); } else if (t.phase === 'reward') takeReward(t, 0); else if (t.phase === 'shop') { buy(t, 0); leaveShop(t); } else if (t.phase === 'rest') rest(t, 'train', 0); else choose(t, 0); }
    expect(t.won).toBe(true); expect(t.gate).toBeGreaterThan(0); expect(t.deck.length).toBeLessThanOrEqual(8); expect(JSON.stringify(s.pets)).toBe(petsBefore); const c = s.coins; expect(settleTour(s)!.acts).toBe(3); expect(s.coins).toBeGreaterThan(c); expect(settleTour(s)).toBeNull(); expect(s.tour.asc).toBe(1);
  });
  it('일일 공연 180편의 난이도가 모두 정해져 있다', () => { expect(dailyPower.length).toBe(DAILY_COUNT); for (const x of dailyPower as number[]) { expect(x).toBeGreaterThan(0.2); expect(x).toBeLessThan(3.3); } expect(dailyIndex('1969-12-31')).toBe(DAILY_COUNT - 1); expect(dailyIndex('??')).toBe(0); });
  it('일일 공연은 같은 날 같은 내용이고 시험·무한 설정이 돌아간다', () => {
    expect(dailyConfig('2026-12-24')).toEqual(dailyConfig('2026-12-24')); expect(JSON.stringify(dailyConfig('2026-12-24'))).not.toBe(JSON.stringify(dailyConfig('2026-12-25')));
    for (const t of TRIALS) { const b = createBattle(trialConfig(t), content); run(b, makeBot(POLICIES[0]), 60); expect(Number.isFinite(b.baseHp)).toBe(true); }
    const e = createBattle({ ...endlessConfig(5, 10), deck: [{ id: 'cat', level: 5 }], maestro: [], mods: [] }, content); run(e, () => {}, 400); expect(e.over).toBe(true); expect(e.win).toBe(false);
  });
});
