import { describe, expect, it } from 'vitest';
import { Battle } from '../src/sim/battle';
import { Bot } from '../src/sim/bot';
import { ROSTER } from '../src/data/mercs';
import { STAGES } from '../src/data/stages';
import { ACHS } from '../src/data/achievements';
import { TOWN } from '../src/data/town';
import { ICONS } from '../src/data/icons.gen';
import { KINGS } from '../src/data/kings';
import { build, checkAch, clears, dailyConf, endlessConf, goalMet, kingsOf, makeOffer, nextStage, paljasOf, recruit, relicsOf, settle, stageConf, train, trainCost, unlocked } from '../src/meta/progress';
import { migrate, newSave } from '../src/meta/save';

const win = (s: ReturnType<typeof newSave>, id: string): Battle => { const b = new Battle(stageConf(s, id, 0, 1)); b.wave = b.conf.stage.waves - 1; b.over = 'win'; b.time = 200; return b; };
describe('성장', () => {
  it('첫 단계만 열려 있고 깨면 다음이 열린다', () => { const s = newSave(); expect(unlocked(s, '1-1')).toBe(true); expect(unlocked(s, '1-2')).toBe(false); const r = settle(s, win(s, '1-1'), 'stage'); expect(r.first).toBe(true); expect(unlocked(s, '1-2')).toBe(true); expect(nextStage(s).id).toBe('1-2'); expect(s.coin).toBeGreaterThan(0); });
  it('처음 받은 보상과 목표 보상은 두 번 주지 않는다', () => { const s = newSave(), a = settle(s, win(s, '1-1'), 'stage'), b = settle(s, win(s, '1-1'), 'stage'); expect(b.first).toBe(false); expect(b.fresh).toBe(0); expect(b.coin).toBeLessThan(a.coin); });
  it('구인 공고는 없는 용병 셋을 주고, 서른여섯 단계를 다 깨면 24명을 모두 모은다', () => { const s = newSave(); for (const st of STAGES) { settle(s, win(s, st.id), 'stage'); while (s.offers.length) { const o = s.offers[0]; expect(o.length).toBeGreaterThan(0); for (const id of o) expect(s.mercs[id]).toBeUndefined(); expect(recruit(s, o[0])).toBe(true); } } expect(Object.keys(s.mercs).sort()).toEqual([...ROSTER].sort()); expect(makeOffer(s)).toEqual([]); expect(kingsOf(s)).toHaveLength(KINGS.length); });
  it('팔자와 유물은 끝까지 가면 모두 풀린다', () => { const s = newSave(); expect(paljasOf(s)).toHaveLength(14); for (const st of STAGES) settle(s, win(s, st.id), 'stage'); expect(paljasOf(s)).toHaveLength(30); expect(relicsOf(s).length).toBeGreaterThanOrEqual(44); });
  it('돈이 모자라면 훈련도 건물도 안 된다', () => { const s = newSave(); expect(train(s, 'bee')).toBe(false); expect(build(s, 'gym')).toBe(false); s.coin = 1e6; s.letter = 99; for (let i = 0; i < 20; i++) train(s, 'bee'); expect(s.mercs.bee).toEqual({ lv: 10, perk: 1 }); while (build(s, 'gym')); expect(s.town.gym).toBe(8); });
  it('업적은 한 번만 준다', () => { const s = newSave(); s.stats.wins = 30; expect(checkAch(s).map((a) => a.id)).toEqual(['first_win', 'wins_25']); expect(checkAch(s)).toEqual([]); });
  it('목표마다 이룰 수 있는 판과 없는 판이 있다', () => { const s = newSave(), b = win(s, '1-4'); b.gold = 60; expect(goalMet({ kind: 'gold', n: 60 }, b)).toBe(true); expect(goalMet({ kind: 'gold', n: 61 }, b)).toBe(false); b.over = 'lose'; expect(goalMet({ kind: 'clear', n: 1 }, b)).toBe(false); });
});
describe('저장', () => {
  it('깨진 저장이나 옛 저장도 쓸 수 있는 형태로 고친다', () => { for (const bad of [null, 3, {}, { mercs: { nobody: { lv: 5 }, bee: { lv: 99, perk: 7 } }, decks: [['nobody']], coin: -5, deck: 9 }]) { const s = migrate(bad); expect(s.decks[s.deck]).toHaveLength(8); expect(s.coin).toBeGreaterThanOrEqual(0); expect(s.mercs.bee.lv).toBeLessThanOrEqual(10); expect(() => new Battle(stageConf(s, '1-1', 0, 1))).not.toThrow(); } });
  it('글자로 바꿨다가 되돌려도 같다', () => { const s = newSave(); s.coin = 77; expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s); });
});
describe('다른 놀이', () => {
  it('오늘의 도전은 날짜가 같으면 같고 다르면 다르다', () => { const k = (d: string): string => { const c = dailyConf(d); return JSON.stringify([c.seed, c.deck, c.stage.pool]); }; expect(k('2026-12-24')).toBe(k('2026-12-24')); expect(k('2026-12-24')).not.toBe(k('2026-12-25')); });
  it('무한 도전은 끝없이 이어지고 언젠가 진다', () => { const s = newSave(); const b = new Battle(endlessConf(s, 5)), bot = new Bot(1); while (!b.over && b.time < 2400) { bot.think(b); b.step(); b.ev.length = 0; } expect(b.over).toBe('lose'); expect(b.wave).toBeGreaterThan(5); });
});
describe('자료', () => {
  it('업적과 건물의 아이콘이 모두 있고 기록 이름이 겹치지 않는다', () => { for (const x of [...ACHS, ...TOWN, ...KINGS]) expect(ICONS[x.icon], x.icon).toBeTruthy(); expect(new Set(ACHS.map((a) => a.id)).size).toBe(ACHS.length); });
  it('단계를 순서대로 깨며 번 돈으로 난이도 조율이 가정한 만큼 자란다', () => {
    const s = newSave(), rows: string[] = []; for (const [i, st] of STAGES.entries()) { const want = Math.min(10, 1 + Math.floor(i / 4)); const have = s.decks[0].map((id) => s.mercs[id].lv).sort((a, b) => a - b)[3]; if (i % 6 === 0) rows.push(`${st.id} 레벨 ${have}/${want} 엽전 ${s.coin}`); expect(have, rows.join(' | ')).toBeGreaterThanOrEqual(want - 1); settle(s, win(s, st.id), 'stage'); while (s.offers.length) recruit(s, s.offers[0][0]); for (let k = 0; k < 40; k++) { const id = [...s.decks[0]].sort((a, b) => s.mercs[a].lv - s.mercs[b].lv).find((x) => s.mercs[x].lv < 10 && trainCost(s.mercs[x].lv).letter <= s.letter); const t = TOWN.filter((b) => (s.town[b.id] ?? 0) < b.cost.length).sort((a, b) => a.cost[s.town[a.id] ?? 0] - b.cost[s.town[b.id] ?? 0])[0]; if (k % 3 === 2 && t && t.cost[s.town[t.id] ?? 0] < s.coin * 0.4) build(s, t.id); else if (id) train(s, id); } } console.log(rows.join('\n')); expect(clears(s)).toBe(36);
  });
});
