import '@fontsource/jua/korean.css';
import '@fontsource/jua/latin.css';
import '@fontsource/gowun-dodum/korean.css';
import '@fontsource/gowun-dodum/latin.css';
import './ui/style.css';
import { App } from './app';
import { h, t } from './ui/dom';
import { model, portrait } from './ui/icons';
import { relicDef } from './ui/parts';
import { openTitle } from './ui/screens/flow';
import { Hub } from './view/hub';
import { loadPack } from './view/pack';
import { achieve } from './platform';
const ui = document.getElementById('ui')!, boot = document.getElementById('boot')!, bar = boot.querySelector('i') as HTMLElement;
const fail = (e: unknown) => { console.error(e); boot.replaceChildren(h('div', { style: 'color:#fff;text-align:center;font-size:1.2rem;max-width:34rem' }, h('p', null, t('게임을 시작하지 못했습니다.', 'The game could not start.')), h('p', { class: 'small' }, t('그래픽 드라이버를 업데이트하거나 WebGL 2를 켠 뒤 다시 실행해 주세요.', 'Update your graphics driver or enable WebGL 2, then try again.')), h('p', { class: 'small', style: 'opacity:.7' }, String((e as Error)?.message ?? e)))); if (!boot.isConnected) ui.append(boot); };
try {
  const app = new App(document.getElementById('gl') as HTMLCanvasElement, ui); if (import.meta.env.DEV) (globalThis as unknown as { app: App }).app = app;
  await Promise.all([loadPack('./pack/', p => { bar.style.transform = `scaleX(${p * 0.9})`; }), app.audio.load(), document.fonts.load('20px Jua', '와르르A1'), document.fonts.load('20px "Gowun Dodum"', '가A1')]); bar.style.transform = 'scaleX(1)';
  app.hub = new Hub(app.save.settings.quality); app.resize(); boot.remove(); openTitle(app); app.start();
  // Achievements earned while Steam was closed, or carried over by a cloud save, are handed to Steam now.
  for (const id of Object.keys(app.save.ach)) achieve(id);
  // Queue every portrait the player already owns, so menus open with pictures in place.
  for (const [id, p] of Object.entries(app.save.pets)) portrait(id, p.evo); for (const r of app.save.relics) model(relicDef(r).model);
} catch (e) { fail(e); }
