import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PET_LIST, PETS } from '../src/data/pets';
import { FOE_LIST, FOES } from '../src/data/foes';
import { RECIPES } from '../src/data/recipes';
import { ENCORES, RELICS } from '../src/data/relics';
import { REGIONS, STAGES, stageConfig } from '../src/data/stages';
import { describe as text, describeMod } from '../src/data/describe';
const models = JSON.parse(readFileSync('public/pack/models.json', 'utf8'));
const uniq = (a: string[]) => expect(new Set(a).size).toBe(a.length);
describe('콘텐츠 데이터', () => {
  it('약속한 분량을 갖춘다', () => { expect(PET_LIST.length).toBe(24); expect(FOE_LIST.filter(f => !f.id.startsWith('h_')).length).toBeGreaterThanOrEqual(48); expect(RECIPES.length).toBe(36); expect(RELICS.length).toBe(60); expect(ENCORES.length).toBeGreaterThanOrEqual(40); expect(STAGES.length).toBe(80); expect(REGIONS.length).toBe(8); });
  it('아이디가 겹치지 않는다', () => { uniq(PET_LIST.map(p => p.id)); uniq(FOE_LIST.map(p => p.id)); uniq(RECIPES.map(p => p.id)); uniq([...RELICS, ...ENCORES].map(p => p.id)); });
  it('참조가 모두 존재한다', () => {
    for (const r of RECIPES) for (const n of r.need) expect(PETS[n], r.id + ':' + n).toBeTruthy();
    for (const f of FOE_LIST) { for (const c of f.carry ?? []) expect(FOES[c]).toBeTruthy(); if (f.split) expect(FOES[f.split.id]).toBeTruthy(); for (const b of f.boss ?? []) if (b.a === 'summon') expect(FOES[b.id!], f.id).toBeTruthy(); }
    for (const s of STAGES) { for (const hard of [false, true]) for (const w of stageConfig(s, hard).waves) { expect(FOES[w.id], s.id + ':' + w.id).toBeTruthy(); } for (const f of s.flags) expect(f.lane).toBeLessThan(s.lanes); for (const g of s.gim) if ('lane' in g) expect(g.lane).toBeLessThan(s.lanes); }
    for (const r of RELICS) expect(models[r.model], r.id + ':' + r.model).toBeTruthy();
  });
  it('24종 중 시작 3종을 뺀 21종을 캠페인에서 모두 구출한다', () => { const got = STAGES.map(s => s.pet).filter(Boolean) as string[]; uniq(got); expect(new Set([...got, 'cat', 'dog', 'chick']).size).toBe(24); });
  it('모든 이름과 효과 설명이 한국어와 영어로 나온다', () => {
    for (const d of [...PET_LIST, ...FOE_LIST, ...RECIPES, ...RELICS, ...ENCORES, ...STAGES, ...PET_LIST.flatMap(p => p.evos)]) { expect(d.name.ko.length).toBeGreaterThan(0); expect(d.name.en.length).toBeGreaterThan(0); expect(d.name.en).not.toMatch(/[가-힣]/); }
    const effs = [...PET_LIST.flatMap(p => [...p.legs, ...p.waist, ...p.head, ...(p.always ?? []), ...p.evos.flatMap(e => [...(e.eff ?? []), ...(e.legs ?? []), ...(e.waist ?? []), ...(e.head ?? [])])]), ...RECIPES.flatMap(r => r.eff)];
    for (const e of effs) { expect(text(e, 'ko')).not.toMatch(/undefined|NaN/); expect(text(e, 'en')).not.toMatch(/undefined|NaN|[가-힣]/); }
    for (const r of [...RELICS, ...ENCORES]) { expect(describeMod(r, 'ko').length).toBeGreaterThan(0); expect(describeMod(r, 'en').join()).not.toMatch(/undefined|NaN|[가-힣]/); }
  });
});
