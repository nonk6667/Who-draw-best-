/**
 * Secure Electron Preload Bridge exposing minimal cross-platform desktop & Steam metadata.
 */
const { contextBridge, ipcRenderer } = require('electron');

const bootstrap = ipcRenderer.sendSync('desktop:get-bootstrap-sync') || {
  isDesktop: true,
  platform: process.platform,
  serverUrl: '',
  steamName: '',
  steamEnabled: false,
};

contextBridge.exposeInMainWorld('steamDesktop', {
  isDesktop: Boolean(bootstrap.isDesktop),
  platform: String(bootstrap.platform || process.platform),
  serverUrl: typeof bootstrap.serverUrl === 'string' ? bootstrap.serverUrl : '',
  steamName: typeof bootstrap.steamName === 'string' ? bootstrap.steamName : '',
  steamEnabled: Boolean(bootstrap.steamEnabled),
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  quitApp: () => ipcRenderer.send('desktop:quit'),
});
