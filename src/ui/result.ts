import { fmt, num, tr } from '../core/i18n';
import type { App } from '../app';
import { audio } from '../audio/audio';
import { KING } from '../data/kings';
import { MERC, ROLES } from '../data/mercs';
import { GOALS, STAGES } from '../data/stages';
import { unlocked, type Reward } from '../meta/progress';
import type { BattleScreen } from './battle';
import { T, face, h, ic, stars, type Kid } from './dom';
import { modal } from './modal';
/** 판이 끝난 뒤의 정산서 */
export function resultModal(app: App, s: BattleScreen, r: Reward): void {
  const b = s.b, win = b.over === 'win', o = s.o, st = b.conf.stage, c = b.count, dealt = Object.entries(b.dealt).filter(([id]) => MERC[id]).sort((x, y) => y[1] - x[1]).slice(0, 5), top = dealt[0]?.[1] || 1, got = app.save.stages[st.id]?.goals ?? 0, i = STAGES.findIndex((x) => x.id === o.stage), nx = STAGES[i + 1];
  const why = !win && o.mode === 'stage' ? (c.merges < 6 ? T('빈칸이 찼으면 별이 같은 둘을 부지런히 합쳐 보자.', 'Merge more often. Equal stars make room and power.') : c.fused === 0 ? T('도감에서 팔자의 짝을 찾아 하나로 합쳐 보자. 훨씬 세진다.', 'Look up Fate pairs in the codex and fuse them for a big jump.') : T('엽전으로 용병을 훈련하거나 마을을 넓히면 한결 쉬워진다.', 'Train mercenaries or upgrade the town with your coins.')) : '';
  const done = (n: 'home' | 'again'): void => { audio.sfx('paper'); m.close(); void app.after(r.first ? o.stage : null, n, o); };
  const kids: Kid = [h(`h2.${win ? 'win' : 'lose'}`, null, o.mode === 'endless' ? `${b.wave}${T('웨이브까지 버텼다', ' waves held')}` : o.mode === 'daily' ? `${r.score.toLocaleString()}${T('점', ' points')}` : win ? T('방어 성공', 'Wall Defended') : T('성벽 붕괴', 'Wall Breached')), h('p.lead', null, s.title(), o.hard ? ` · ${T('독촉', 'Dunning')} ${o.hard}` : ''), r.best ? h('p.bestr', null, T('새 기록!', 'New record!')) : null, why ? h('p.why', null, face('fortune'), why) : null,
    o.mode === 'stage' ? h('ul.goals.big', null, st.goals.map((g, k) => h(`li${got & (1 << k) ? '.got' : ''}${r.fresh & (1 << k) ? '.fresh' : ''}`, { style: `--i:${k}` }, fmt(GOALS[g.kind], g.n)))) : null,
    h('div.pay', null, h('span', null, ic('two-coins'), h('b', null, `+${r.coin}`)), r.letter ? h('span', null, ic('wax-seal'), h('b', null, `+${r.letter}`)) : null, r.offer ? h('span', null, ic('files'), T('이력서 도착', 'New résumés')) : null, r.kings.map((k) => h('span', null, ic(KING[k].icon), `${T('배움', 'Learned')}: ${tr(KING[k].name)}`)), r.ach.map((a) => h('span.ach', null, ic(a.icon), tr(a.name), h('small', null, ` +${a.coin}`)))),
    h('div.recap', null, h('div', null, dealt.map(([id, n]) => h('p', null, face(id), h('span.bar', null, h('i.fill', { style: `width:${(n / top) * 100}%;background:${ROLES[MERC[id].role].color}` }), h('small', null, `${tr(MERC[id].name)} ${num(n)}`))))), h('dl', null, ([[T('소환', 'Summons'), c.summons], [T('합성', 'Merges'), c.merges], [T('대박', 'Jackpots'), c.jackpots], [T('기구한 팔자', 'Twisted Fates'), c.fused], [T('물리친 괴물', 'Monsters'), c.kills], [T('걸린 시간', 'Time'), `${Math.floor(b.time / 60)}:${String(Math.floor(b.time % 60)).padStart(2, '0')}`]] as [string, string | number][]).map(([k, v]) => [h('dt', null, k), h('dd', null, v)]), h('dt', null, T('최고 별', 'Top star')), h('dd', null, stars(c.topStar)))),
    h('div.row.center', null, h('button.btn', { onclick: () => done('again') }, T('다시 하기', 'Play again')), h('button.btn.red.big', { 'data-first': true, 'data-back': true, onclick: () => done('home') }, win && nx && o.mode === 'stage' && unlocked(app.save, nx.id) ? T('다음으로', 'Continue') : T('돌아가기', 'Back')))];
  const m = modal(kids, { cls: `result ${win ? 'win' : 'lose'}`, back: false }); if (r.fresh) [0, 1, 2].filter((k) => r.fresh & (1 << k)).forEach((k) => setTimeout(() => audio.sfx('stamp'), 350 + k * 260));
}
