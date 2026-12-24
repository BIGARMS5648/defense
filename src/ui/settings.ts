import type { App } from '../app';
import { audio } from '../audio/audio';
import { newSave } from '../meta/save';
import { platform } from '../platform';
import { T, fill, h, ic, key as kbd, toast, type Kid } from './shared';
import { modal } from './modal';
export function settingsModal(app: App): void {
  const s = app.save.settings; const save = (): void => { app.apply(); app.persist(); };
  const slider = (ko: string, en: string, k: 'music' | 'sfx' | 'shake'): Kid => { const i = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s[k], 'aria-label': T(ko, en) }) as HTMLInputElement; i.value = String(s[k]); i.oninput = () => { s[k] = +i.value; save(); if (k === 'sfx') audio.sfx('tick'); }; return h('label.opt', null, h('span', null, T(ko, en)), i); };
  const check = (ko: string, en: string, get: () => boolean, set: (v: boolean) => void): Kid => { const i = h('input', { type: 'checkbox' }) as HTMLInputElement; i.checked = get(); i.onchange = () => { set(i.checked); save(); }; return h('label.opt', null, h('span', null, T(ko, en)), i); };
  const seg = <V,>(ko: string, en: string, opts: [V, string][], get: () => V, set: (v: V) => void): Kid => { const g = h('span.seg'); const draw = (): void => fill(g, opts.map(([v, n]) => h(`button${get() === v ? '.on' : ''}`, { onclick: () => { set(v); save(); draw(); audio.sfx('tick'); } }, n))); draw(); return h('div.opt', null, h('span', null, T(ko, en)), g); };
  const draw = (): Kid => [h('h2', null, T('설정', 'Settings')), h('div.opts', null,
    seg('언어', 'Language', [['ko', '한국어'], ['en', 'English']], () => s.lang, (v) => { s.lang = v as 'ko' | 'en'; setTimeout(() => { m.close(); if (!app.inBattle) app.reopen(); app.settings(); }, 0); }),
    slider('음악', 'Music', 'music'), slider('효과음', 'Sound effects', 'sfx'), slider('화면 흔들림', 'Screen shake', 'shake'), check('피해 숫자', 'Damage numbers', () => s.numbers, (v) => { s.numbers = v; }), check('번쩍임', 'Flashes', () => s.flash, (v) => { s.flash = v; }), check('창을 벗어나면 멈춤', 'Pause when unfocused', () => s.autoPause, (v) => { s.autoPause = v; }), check('전체 화면', 'Full screen', () => s.fullscreen, (v) => { s.fullscreen = v; platform.fullscreen(v); }),
    seg('그림 품질', 'Graphics', [[0.6, T('낮음', 'Low')], [0.8, T('보통', 'Medium')], [1, T('높음', 'High')]], () => s.quality, (v) => { s.quality = v; })),
    h('div.row', null, h('button.btn', { onclick: () => credits() }, T('만든 사람과 재료', 'Credits')), app.inBattle ? null : h('button.btn', { onclick: () => app.ask(T('모든 기록을 지우고 처음부터 할까? 되돌릴 수 없다.', 'Erase all progress and start over? This cannot be undone.'), T('모두 지운다', 'Erase everything'), () => { const keep = app.save.settings; app.save = newSave(keep.lang); app.save.settings = keep; app.persist(); toast(T('처음 상태로 돌아갔다.', 'Progress erased.')); app.title(); }) }, T('기록 지우기', 'Erase progress')))];
  const m = modal(draw());
}
export function credits(): void {
  const row = (ko: string, en: string, who: string, lic: string): Kid => h('p', null, h('b', null, T(ko, en)), h('span', null, who), h('small', null, lic));
  modal([h('h2', null, T('만든 사람과 재료', 'Credits')), h('div.credits', null, row('사람 용병, 해골, 던전과 마을 소품', 'Human mercenaries, skeletons, dungeon and village props', 'Kay Lousberg (KayKit)', 'CC0 1.0'), row('동물 용병, 괴물, 용, 눈 덮인 나무', 'Animal mercenaries, monsters, dragon, snowy trees', 'Quaternius', 'CC0 1.0'), row('아이콘', 'Icons', 'game-icons.net: Lorc, Delapouite, Skoll, sbed & contributors', 'CC BY 3.0'), row('효과음 재료', 'Sound effect sources', 'rubberduck (OpenGameArt)', 'CC0 1.0'), row('음악 악기', 'Music soundfont', 'FluidR3 GM (Frank Wen)', 'MIT'), row('글꼴', 'Fonts', 'Bagel Fat One, Pretendard', 'SIL OFL 1.1'), row('3D 엔진', '3D engine', 'three.js', 'MIT')), h('p.dim', null, T('아이콘은 색과 바탕을 바꿔 썼다. 라이선스 전문: creativecommons.org/licenses/by/3.0', 'Icons were recoloured and placed on new backgrounds. License: creativecommons.org/licenses/by/3.0'))], { cls: 'wide' });
}
export function helpModal(): void {
  const it = (icon: string, a: string, b: string, x: string, y: string): Kid => h('div.hp', null, ic(icon), h('div', null, h('b', null, T(a, b)), h('p', null, T(x, y))));
  modal([h('h2', null, T('도움말', 'How to play')), h('div.helps', null,
    it('files', '소환', 'Summon', '금화로 용병을 부른다. 출전 명단 8명 중 한 명이 온다. 부를수록 조금씩 비싸진다.', 'Spend gold to call one of your 8 mercenaries. The price creeps up.'),
    it('two-shadows', '합성', 'Merge', '별이 같은 둘을 겹치면 별이 하나 오르고 몸이 바뀐다. 직업과 출신이 같은 용병이 잘 나온다. 끌어다 올리면 확률이 보인다.', 'Combine two of equal stars: one more star, a new body. Shared jobs and backgrounds are likelier. Hover to see the odds.'),
    it('papers', '팔자', 'Fates', '용병에 붙은 특성이다. 합치면 물려받고, 같은 것끼리 만나면 단계가 오르고, 짝이 맞는 둘이 모두 2단계면 기구한 팔자가 된다. 칸이 모자라면 놓는 쪽 용병의 것이 남는다.', 'Traits that carry over in merges. Matching ones level up; certain pairs at level II fuse. When slots run out, the merge target keeps its own.'),
    it('despair', '억울함', 'Grievance', '엉뚱한 결과가 나오면 쌓인다. 가득 차면 다음 합성에서 직접 고른다.', 'Builds up when merges go wrong. When full, you choose your next result.'),
    it('three-friends', '인연', 'Bonds', '직업이나 출신이 같은 서로 다른 용병을 2, 3, 4명 세우면 효과가 켜진다.', 'Field 2, 3 or 4 different mercenaries sharing a job or background.'),
    it('crown', '전설', 'Legends', '별 5 이상끼리 합칠 때 출신이 맞으면 전설 용병이 나올 수 있다. 도감에 조합이 있다.', 'Merging two of 5+ stars with the right backgrounds may bring a legend. See the codex for recipes.'),
    it('bubbling-flask', '반응', 'Reactions', '화상과 냉기는 증기 폭발, 냉기와 감전은 갑옷 깨짐, 화상과 중독은 맹독 폭발을 일으킨다.', 'Burn + chill: steam burst. Chill + shock: armour shatter. Burn + poison: toxic blast.')),
    h('table.keys', null, h('tbody', null, ([['Space', '소환', 'Summon'], ['N', '다음 웨이브', 'Next wave'], ['M', '추천 합성', 'Suggest a merge'], ['Q / W', '왕의 참견', 'King skills'], ['1 2 3', '속도', 'Speed'], ['P / Esc', '멈춤', 'Pause'], ['Tab', '피해 기록', 'Damage list'], ['X', '고른 용병 해고', 'Fire selected'], ['←↑↓→ Enter', '칸 고르기, 들고 놓기', 'Move cursor, pick up or drop']] as const).map(([k, a, b]) => h('tr', null, h('td', null, kbd(k)), h('td', null, T(a, b)))))),
    h('p.dim', null, T('패드: A 들기/놓기, X 소환, Y 다음 웨이브, LB·RB 왕의 참견, LT 추천 합성, RT 속도, Start 멈춤', 'Gamepad: A pick/drop, X summon, Y next wave, LB/RB king skills, LT suggest, RT speed, Start pause'))], { cls: 'wide' });
}
