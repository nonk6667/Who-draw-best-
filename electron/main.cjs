/**
 * Electron Main Process for 《看谁画的牛逼！！！》 Steam Desktop Release (Windows & macOS).
 * Run locally after installing Electron: `npm i -D electron electron-builder`
 */
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { createSteamP2P, launchLobby, STEAM_CHANNEL } = require('./steamP2P.cjs');

// Prevent Chromium throttling and improve Canvas2D smoothness on Steam Overlay
app.commandLine.appendSwitch('disable-renderer-backgrounding');

let steamP2P = null;
let steamPersonaName = '';
let mainWindow = null;

function steamAppId() {
  let testId;
  try {
    testId = fs.readFileSync(path.join(path.dirname(process.execPath), 'steam_appid.txt'), 'utf8').trim();
  } catch {
    // Shipped Steam depots launch under Steam without an app ID text file.
  }
  const value = process.env.STEAM_APP_ID || require('../package.json').steamAppId
    || process.env.SteamAppId || testId || (!app.isPackaged ? '480' : undefined);
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 0xffffffff ? id : undefined;
}

function initOptionalSteamworks() {
  const appId = steamAppId();
  if (!appId || process.env.DISABLE_STEAM === '1') return;
  try {
    const steamworks = require('steamworks.js');
    const client = steamworks.init(appId);
    steamP2P = createSteamP2P(client, steamworks.SteamCallback, event => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(STEAM_CHANNEL, event);
    });
    steamPersonaName = client.localplayer.getName();
    steamworks.electronEnableSteamOverlay();
    steamP2P.rememberInvite(launchLobby(process.argv) ?? steamP2P.getLaunchLobby());
  } catch (error) {
    steamP2P?.close();
    steamP2P = null;
    console.warn('Steam unavailable, using local Socket.IO mode:', error.message);
  }
}

const ownsInstance = app.requestSingleInstanceLock();
if (!ownsInstance) app.quit();
app.on('second-instance', (_event, argv) => {
  steamP2P?.rememberInvite(launchLobby(argv));
  if (mainWindow?.isMinimized()) mainWindow.restore();
  mainWindow?.focus();
});

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: '看谁画的牛逼！！！',
    backgroundColor: '#D59B5E',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      devTools: !app.isPackaged,
    },
  });

  // Hide default menu on Windows/Linux; keep minimal App/Edit menu on macOS so Cmd+C/V work
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: 'appMenu' },
        { role: 'editMenu' },
        { role: 'windowMenu' },
      ])
    );
  } else {
    Menu.setApplicationMenu(null);
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Open external links in system browser instead of navigating inside the game shell
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const distHtml = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(distHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    steamP2P?.invoke('leaveLobby');
  });
}

ipcMain.handle('desktop:toggle-fullscreen', () => {
  if (!mainWindow) return;
  mainWindow.setFullScreen(!mainWindow.isFullScreen());
});

ipcMain.on('desktop:quit', () => {
  app.quit();
});

ipcMain.on('desktop:get-bootstrap-sync', (event) => {
  event.returnValue = {
    isDesktop: true,
    platform: process.platform,
    serverUrl: process.env.VITE_SERVER_URL || '',
    steamName: steamPersonaName,
    steamEnabled: Boolean(steamP2P),
    steamId: steamP2P?.localId,
  };
});

ipcMain.handle('steam:p2p', (event, action, ...args) => {
  if (!steamP2P || !mainWindow || event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame) throw new Error('Steam P2P unavailable');
  return steamP2P.invoke(action, ...args);
});

app.on('before-quit', () => {
  steamP2P?.close();
  steamP2P = null;
});

if (ownsInstance) initOptionalSteamworks();
app.whenReady().then(() => {
  if (!ownsInstance) return;
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
