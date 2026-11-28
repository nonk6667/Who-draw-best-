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

const invokeSteam = (action, ...args) => ipcRenderer.invoke('steam:p2p', action, ...args);

contextBridge.exposeInMainWorld('steamDesktop', {
  isDesktop: Boolean(bootstrap.isDesktop),
  platform: String(bootstrap.platform || process.platform),
  serverUrl: typeof bootstrap.serverUrl === 'string' ? bootstrap.serverUrl : '',
  steamName: typeof bootstrap.steamName === 'string' ? bootstrap.steamName : '',
  steamEnabled: Boolean(bootstrap.steamEnabled),
  steamId: typeof bootstrap.steamId === 'string' ? bootstrap.steamId : undefined,
  p2p: bootstrap.steamEnabled ? {
    createLobby: () => invokeSteam('createLobby'),
    joinLobby: id => invokeSteam('joinLobby', id),
    leaveLobby: () => invokeSteam('leaveLobby'),
    getLobbyMembers: () => invokeSteam('getLobbyMembers'),
    updateLobbyData: data => invokeSteam('updateLobbyData', data),
    searchLobbies: code => invokeSteam('searchLobbies', code),
    inviteFriends: id => invokeSteam('inviteFriends', id),
    takeInvite: () => invokeSteam('takeInvite'),
    sendP2PPacket: (id, bytes, reliable) => invokeSteam('sendP2PPacket', id, bytes, reliable),
    subscribe: listener => {
      const handler = (_event, notice) => listener(notice);
      ipcRenderer.on('steam:p2p-event', handler);
      return () => ipcRenderer.removeListener('steam:p2p-event', handler);
    },
  } : undefined,
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  quitApp: () => ipcRenderer.send('desktop:quit'),
});
