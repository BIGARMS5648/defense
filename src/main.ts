import './fonts.css';
import './ui/style.css';
import { App } from './app';
import { platform } from './platform';
import { ModelStore } from './view/models';
const bar = document.querySelector<HTMLElement>('#boot i'), boot = document.querySelector<HTMLElement>('#boot')!;
if (platform.lang() === 'en') { const p = boot.querySelector('p'); if (p) p.textContent = 'Writing a talisman'; document.title = 'Fate Fixers'; }
async function start(): Promise<void> {
  document.documentElement.style.setProperty('--faces', `url("${new URL('assets/portraits.webp', document.baseURI).href}")`);
  const [store] = await Promise.all([ModelStore.load('./assets/models/', (p) => { if (bar) bar.style.width = `${p * 100}%`; }), document.fonts.load('40px "Bagel Fat One"', '0123456789.만억KMB대박!전설등장증기폭발맹독갑옷깨짐승진잘가요막음정리부활해제어흥').catch(() => []), new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = './assets/portraits.webp'; })]);
  const app = new App(document.querySelector('#view')!, document.querySelector('#ui')!, store); if (import.meta.env.DEV || location.hash === '#debug') (window as unknown as { app: App }).app = app; await app.boot(); boot.classList.add('out'); setTimeout(() => boot.remove(), 300);
}
start().catch((e) => { console.error(e); const p = boot.querySelector('p'); if (p) p.textContent = /webgl/i.test(String(e)) ? '3D 그래픽(WebGL)을 켤 수 없다. 그래픽 드라이버나 브라우저 설정을 확인한다. / WebGL is unavailable.' : '게임 파일을 읽지 못했다. 새로 고침한다. / Could not load the game files. Please reload.'; });
