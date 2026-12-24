import type { App, Screen } from '../../app';
import { DEFAULT_KEYS } from '../../meta/save';
import { fullscreen } from '../../platform';
import { btn, clear, h, t, toast } from '../dom';
import { dialog, tabPad, tabs } from '../parts';
import { keyName } from './battle';
const KEY_NAME: Record<string, () => string> = { skill1: () => t('지휘 스킬 1', 'Skill 1'), skill2: () => t('지휘 스킬 2', 'Skill 2'), skill3: () => t('지휘 스킬 3', 'Skill 3'), upgrade: () => t('무대 키우기', 'Grow stage'), pause: () => t('일시정지', 'Pause'), speed: () => t('빠르기', 'Speed'), laneUp: () => t('위쪽 길', 'Lane up'), laneDown: () => t('아래쪽 길', 'Lane down'), confirm: () => t('놓기', 'Place') };
export function openSettings(app: App, inBattle = false, redraw?: () => void) {
  const s = app.save.settings, body = h('div', { style: 'min-height:21rem' }); let tab = 0, wait: string | null = null; const lang0 = s.lang;
  const set = () => { app.applySettings(); app.touch(); };
  const slide = (n: string, k: 'master' | 'music' | 'sfx' | 'shake' | 'uiScale', min = 0, max = 1, step = 0.05) => { const v = h('span', null, Math.round(s[k] * 100) + '%'), i = h('input', { on: { input: () => { s[k] = +i.value; v.textContent = Math.round(s[k] * 100) + '%'; if (k !== 'uiScale') set(); }, change: () => { set(); if (k === 'sfx') app.audio.play('confirm'); } } }); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(s[k]); return h('label', { class: 'set' }, n, i, v); };
  const pick = <T,>(n: string, cur: T, o: [string, T][], f: (v: T) => void) => h('div', { class: 'row', style: 'padding:.3rem 0' }, h('span', { style: 'width:12rem' }, n), o.map(([l, v]) => btn(l, () => { f(v); set(); paint(); }, 'sm ' + (v === cur ? 'on' : 'ghost'))));
  const yes = (n: string, k: 'slow' | 'colorblind' | 'numbers') => pick(n, s[k], [[t('켜기', 'On'), true], [t('끄기', 'Off'), false]], v => { s[k] = v; });
  const items: [string, () => void][] = [[t('소리', 'Sound'), () => go(0)], [t('화면', 'Display'), () => go(1)], [t('조작', 'Controls'), () => go(2)]]; const go = (n: number) => { tab = n; paint(); };
  function paint() {
    clear(body).append(tabs(items, tab), h('div', { style: 'padding-top:1rem' },
      tab === 0 ? [slide(t('전체 음량', 'Master volume'), 'master'), slide(t('음악', 'Music'), 'music'), slide(t('효과음', 'Sound effects'), 'sfx')]
        : tab === 1 ? [pick(t('언어', 'Language'), s.lang, [['한국어', 'ko' as const], ['English', 'en' as const]], v => { s.lang = v; }), pick(t('그래픽 품질', 'Graphics'), s.quality, [[t('낮음', 'Low'), 0 as const], [t('보통', 'Medium'), 1 as const], [t('높음', 'High'), 2 as const]], v => { s.quality = v; if (inBattle) toast(t('그림자는 다음 전투부터 바뀝니다', 'Shadows change from the next battle')); }), pick(t('전체 화면', 'Fullscreen'), !!document.fullscreenElement, [[t('켜기', 'On'), true], [t('끄기', 'Off'), false]], v => { fullscreen(v); setTimeout(paint, 300); }), slide(t('화면 흔들림', 'Screen shake'), 'shake'), slide(t('글자와 버튼 크기', 'UI size'), 'uiScale', 0.85, 1.15), yes(t('피해 숫자 표시', 'Damage numbers'), 'numbers')]
          : [yes(t('조준할 때 느려지기', 'Slow time while aiming'), 'slow'), h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:.35rem 1.4rem;margin-top:.6rem' }, Object.keys(DEFAULT_KEYS).map(k => h('div', { class: 'kv', style: 'align-items:center' }, k.startsWith('card') ? t(`카드 ${k.slice(4)}`, `Card ${k.slice(4)}`) : KEY_NAME[k](), h('button', { class: 'keycap', click: () => { wait = k; paint(); } }, wait === k ? t('누르세요…', 'Press…') : keyName(s.keys[k]))))), h('div', { class: 'row mt' }, btn(t('키 기본값으로', 'Reset keys'), () => { s.keys = { ...DEFAULT_KEYS }; set(); paint(); }, 'sm ghost'), h('span', { class: 'small dim' }, t('패드: A 고르기/놓기, B 취소, X 무대, Y·LT·RT 지휘, LB·RB 카드 바꾸기', 'Pad: A pick/place, B cancel, X stage, Y/LT/RT skills, LB/RB switch card')))]));
  }
  paint(); const close = () => { app.saveNow(); app.pop(); if (s.lang !== lang0) redraw?.(); }; const d = dialog(app, t('설정', 'Settings'), [body], { width: '44rem', close });
  const scr: Screen = { ...d, key: code => { if (!wait) return false; if (code !== 'Escape') { for (const k in s.keys) if (s.keys[k] === code) s.keys[k] = s.keys[wait]; s.keys[wait] = code; app.touch(); } wait = null; paint(); return true; }, pad: tabPad(items, () => tab) }; app.push(scr);
}
