/**
 * Electron Main Process for 《看谁画的牛逼！！！》 Steam Desktop Release (Windows & macOS).
 * Run locally after installing Electron: `npm i -D electron electron-builder`
 */
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const path = require('node:path');

// Prevent Chromium throttling and improve Canvas2D smoothness on Steam Overlay
app.commandLine.appendSwitch('disable-renderer-backgrounding');

let steamClient = null;
let steamPersonaName = '';

function initOptionalSteamworks() {
  try {
    // Optional: install `steamworks.js` locally when packaging for Steam
    // eslint-disable-next-line global-require
    const steamworks = require('steamworks.js');
    const appId = Number(process.env.STEAM_APP_ID) || 480; // 480 = Spacewar test AppID
    steamClient = steamworks.init(appId);
    if (steamClient?.localplayer?.getName) {
      steamPersonaName = steamClient.localplayer.getName() || '';
    }
    if (typeof steamworks.electronEnableSteamOverlay === 'function') {
      steamworks.electronEnableSteamOverlay();
    }
  } catch {
    // Gracefully continue without Steamworks during local testing
    steamClient = null;
  }
}

let mainWindow = null;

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
    steamEnabled: Boolean(steamClient),
  };
});

app.whenReady().then(() => {
  initOptionalSteamworks();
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
