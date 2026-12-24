// The only bridge between the page and the desktop. Reads and writes are synchronous so a save is on disk before the window closes.
const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('app:info');
contextBridge.exposeInMainWorld('bremen', {
  read: s => ipcRenderer.sendSync('save:read', s), write: (s, v) => { ipcRenderer.sendSync('save:write', s, v); },
  achieve: id => ipcRenderer.send('steam:achieve', id), presence: s => ipcRenderer.send('steam:presence', s),
  quit: () => ipcRenderer.send('app:quit'), fullscreen: on => ipcRenderer.send('app:fullscreen', on), steam: info.steam, lang: info.lang,
});
