// Desktop shell for Steam. The game itself is the same web build; this file only adds a window, save files and Steam calls.
const { app, BrowserWindow, ipcMain, net, protocol, screen, session, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..', 'dist'), DEV = process.env.BREMEN_DEV_URL;
app.setName('Bremen Tumble'); app.setPath('userData', process.env.BREMEN_USER_DATA ?? path.join(app.getPath('appData'), 'BremenTumble'));
// A packaged offline game has no reason to call home: no component updates, no spell-check downloads.
for (const f of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(f);
const SAVES = path.join(app.getPath('userData'), 'saves'), PREFS = path.join(app.getPath('userData'), 'window.json');
if (!app.requestSingleInstanceLock()) app.exit(0);

// ── Steam: every call is optional, so the game also runs from a plain folder ──
let steam = null;
try {
  const id = Number(fs.readFileSync(path.join(__dirname, 'app-id.txt'), 'utf8').trim());
  if (id > 0) { const sw = require('steamworks.js'); if (app.isPackaged && sw.restartAppIfNecessary(id)) app.exit(0); steam = sw.init(id); sw.electronEnableSteamOverlay(); }
} catch (e) { steam = null; console.warn('Steam is not available:', e.message); }
const quiet = f => { try { return f(); } catch (e) { console.warn('steam', e.message); } };

// ── Saves: write to a temp file, flush, then rename, so a crash can never leave half a file ──
const SLOTS = new Set(['main', 'backup', 'broken']), file = s => { if (!SLOTS.has(s)) throw new Error('bad slot'); return path.join(SAVES, s + '.json'); };
ipcMain.on('save:read', (e, s) => { try { e.returnValue = fs.readFileSync(file(s), 'utf8'); } catch { e.returnValue = null; } });
ipcMain.on('save:write', (e, s, v) => { try { fs.mkdirSync(SAVES, { recursive: true }); const f = file(s), tmp = f + '.tmp', d = fs.openSync(tmp, 'w'); try { fs.writeSync(d, String(v)); fs.fsyncSync(d); } finally { fs.closeSync(d); } fs.renameSync(tmp, f); e.returnValue = true; } catch (err) { console.error('save failed', err); e.returnValue = false; } });
ipcMain.on('app:info', e => { e.returnValue = { steam: !!steam, lang: (steam && quiet(() => ({ koreana: 'ko', english: 'en' })[steam.apps.currentGameLanguage()])) || app.getLocale() }; });
ipcMain.on('steam:achieve', (_, id) => { if (steam && /^[a-z0-9_-]{1,64}$/i.test(id)) quiet(() => steam.achievement.isActivated(id) || steam.achievement.activate(id)); });
ipcMain.on('steam:presence', (_, s) => { if (steam) quiet(() => steam.localplayer.setRichPresence('status', String(s).slice(0, 120))); });
ipcMain.on('app:quit', () => app.quit());

let win = null; const readPrefs = () => { try { return JSON.parse(fs.readFileSync(PREFS, 'utf8')); } catch { return {}; } };
const writePrefs = p => { try { fs.mkdirSync(path.dirname(PREFS), { recursive: true }); fs.writeFileSync(PREFS, JSON.stringify(p)); } catch { /* the window size is only a convenience */ } };
ipcMain.on('app:fullscreen', (_, on) => win?.setFullScreen(!!on));
protocol.registerSchemesAsPrivileged([{ scheme: 'bremen', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'";

function open() {
  const p = readPrefs(), area = screen.getPrimaryDisplay().workAreaSize, deck = process.env.SteamDeck === '1';
  win = new BrowserWindow({ width: Math.min(p.w ?? 1600, area.width), height: Math.min(p.h ?? 900, area.height), minWidth: 960, minHeight: 540, fullscreen: deck || (p.full ?? app.isPackaged), backgroundColor: '#14304A', autoHideMenuBar: true, title: 'Bremen Tumble', icon: path.join(__dirname, 'icon.png'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: true, autoplayPolicy: 'no-user-gesture-required', spellcheck: false, devTools: !app.isPackaged } });
  win.removeMenu(); win.once('ready-to-show', () => win.show()); win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/(www\.)?kenney\.nl(\/|$)/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('bremen://game/') && !(DEV && url.startsWith(DEV))) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.alt && i.key === 'Enter'))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  let crashes = 0; win.webContents.on('render-process-gone', (_, d) => { console.error('renderer gone', d.reason); if (d.reason !== 'clean-exit' && ++crashes < 3) win.reload(); });
  win.on('close', () => { const [w, h] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize(); writePrefs({ w, h, full: win.isFullScreen() }); });
  void win.loadURL(DEV ?? 'bremen://game/index.html');
}
app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false); if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);
  protocol.handle('bremen', async req => {
    const rel = decodeURIComponent(new URL(req.url).pathname), f = path.normalize(path.join(ROOT, rel)); if (f !== ROOT && !f.startsWith(ROOT + path.sep)) return new Response('no', { status: 403 });
    const r = await net.fetch(pathToFileURL(f).toString()), head = new Headers(r.headers); head.set('Content-Security-Policy', CSP); return new Response(r.body, { status: r.status, headers: head });
  });
  open();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit());
