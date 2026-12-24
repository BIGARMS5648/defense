const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { load: () => ipcRenderer.invoke('load'), save: (t) => ipcRenderer.invoke('save', t), quit: () => ipcRenderer.send('quit'), fullscreen: (on) => ipcRenderer.send('full', on), achieve: (id) => ipcRenderer.send('achieve', id), lang: navigator.language });
