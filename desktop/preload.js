/* Pont entre le jeu et l'enveloppe de bureau : window.GrimoireNative (lu par js/platform.js). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('GrimoireNative', {
  platform: 'steam',
  achievement: (id) => ipcRenderer.send('achievement', String(id)),
  openUrl: (url) => ipcRenderer.send('open-url', String(url)),
  saveFile: (name, text) => ipcRenderer.invoke('save-file', String(name), String(text)),
  loadFile: (name) => ipcRenderer.invoke('load-file', String(name)),
});
