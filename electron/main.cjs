/** 데스크톱(Steam) 실행 파일. 게임 화면은 dist의 HTML이고, 저장은 사용자 폴더의 파일 하나다. */
const { app, BrowserWindow, ipcMain, protocol, net, session, shell } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
const DIST = path.join(__dirname, '..', 'dist'), SMOKE = process.argv.includes('--smoke');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
app.setName('Fate Fixers');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// 게임은 인터넷을 쓰지 않는다. 크로뮴이 뒤에서 하는 부품 갱신과 사전 내려받기를 끈다.
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
// 노트북에서 내장 그래픽 대신 좋은 쪽을 쓴다.
app.commandLine.appendSwitch('force_high_performance_gpu');
// 스팀 오버레이는 화면이 계속 새로 그려져야 뜬다. 이 게임은 매 프레임 그리므로 따로 할 일이 없지만, 오버레이가 창에 붙도록 GPU를 같은 프로세스에 둔다.
if (process.env.SteamAppId || process.env.SteamGameId) app.commandLine.appendSwitch('in-process-gpu');
const file = () => path.join(app.getPath('userData'), 'save.json');
/** 쓰다가 꺼져도 깨지지 않게 새 파일에 쓴 뒤 이름을 바꾸고, 바로 앞의 저장은 bak으로 남긴다. */
function write(text) { const f = file(), t = `${f}.tmp`; fs.mkdirSync(path.dirname(f), { recursive: true }); const h = fs.openSync(t, 'w'); try { fs.writeSync(h, text); fs.fsyncSync(h); } finally { fs.closeSync(h); } if (fs.existsSync(f)) fs.copyFileSync(f, `${f}.bak`); fs.renameSync(t, f); }
function read() { for (const f of [file(), `${file()}.bak`]) { try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch { /* 다음 후보 */ } } return null; }
/** steamworks.js가 함께 들어 있고 스팀에서 실행했을 때만 업적을 보낸다. 없으면 조용히 넘어간다. */
let steam = null; try { const id = Number(process.env.SteamAppId || 0); if (id) steam = require('steamworks.js').init(id); } catch { steam = null; }
let win = null;
function open() {
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 480, minHeight: 480, show: false, backgroundColor: '#2b2033', autoHideMenuBar: true, icon: path.join(__dirname, '..', 'build', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  win.setMenu(null); win.once('ready-to-show', () => { win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('game://app/')) e.preventDefault(); });
  if (SMOKE) win.webContents.on('console-message', (e) => { console.log('[page]', e.level, e.message); });
  void win.loadURL('game://app/index.html');
  if (SMOKE) win.webContents.once('did-finish-load', async () => { try { const r = await win.webContents.executeJavaScript(`new Promise((ok) => { const t0 = Date.now(); const f = () => { const b = document.querySelector('.title .btn.red'); if (b || Date.now() - t0 > 40000) ok({ title: !!b, desktop: !!window.desktop, keys: Object.keys(window.desktop || {}) }); else setTimeout(f, 200); }; f(); })`); write(JSON.stringify({ smoke: 1 })); const img = await win.webContents.capturePage(); fs.writeFileSync(process.env.SMOKE_PNG || path.join(app.getPath('userData'), 'smoke.png'), img.toPNG()); console.log('SMOKE', JSON.stringify({ ...r, saved: read(), dir: app.getPath('userData') })); fs.rmSync(file(), { force: true }); } catch (e) { console.log('SMOKE FAIL', String(e)); } app.exit(0); });
}
app.whenReady().then(() => {
  // 맞춤법 사전을 인터넷에서 받지 않게 한다. 게임 밖으로 나가는 요청도 모두 막는다.
  session.defaultSession.setSpellCheckerEnabled(false); session.defaultSession.webRequest.onBeforeRequest((d, ok) => ok({ cancel: /^(https?|wss?):/.test(d.url) }));
  protocol.handle('game', (req) => { const u = new URL(req.url), p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname))); if (u.host !== 'app' || (p !== DIST && !p.startsWith(DIST + path.sep))) return new Response('no', { status: 403 }); return net.fetch(pathToFileURL(p).toString()); });
  ipcMain.handle('load', () => read()); ipcMain.handle('save', (_e, t) => { if (typeof t === 'string' && t.length < 5e6) write(t); });
  ipcMain.on('quit', () => app.quit()); ipcMain.on('full', (_e, on) => win?.setFullScreen(!!on)); ipcMain.on('achieve', (_e, id) => { if (steam && /^[a-z0-9_]{1,64}$/i.test(String(id))) try { steam.achievement.activate(String(id)); } catch { /* 스팀이 꺼져 있으면 다음에 */ } });
  open();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
