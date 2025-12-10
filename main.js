const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile, spawn } = require('child_process');
const { startServer, stopServer, setEmuSettings } = require('./server/server');

let mainWindow = null;
let serverRunning = false;

const DEFAULT_SETTINGS = {
  characterName: 'PlayerOne',
  gender: 1,
  honeyName: '',
  eventId: 0,
  hairId: null,
  faceId: null,
  jacketId: null,
  glovesId: null,
  pantsId: null,
  shoesId: null,
  braceletId: null,
  bagId: null,
  glassesId: null,
  earringId: null,
  titleId: null,
  petId: null,
  nicknameColorId: null,
  chatColorId: null,
  setItemId: null,
};

let settingsFilePath = null;
let currentSettings = { ...DEFAULT_SETTINGS };

function loadSettings() {
  try {
    if (!settingsFilePath) return;
    const raw = fs.readFileSync(settingsFilePath, 'utf8');
    const json = JSON.parse(raw);

    currentSettings = { ...DEFAULT_SETTINGS, ...json };
    console.log('[SETTINGS] Loaded from disk:', JSON.stringify(currentSettings));
  } catch (err) {
    console.log('[SETTINGS] Using default settings (no saved file yet).');
    currentSettings = { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    if (!settingsFilePath) return;
    fs.writeFileSync(
      settingsFilePath,
      JSON.stringify(currentSettings, null, 2),
      'utf8'
    );
    console.log('[SETTINGS] Saved to disk:', JSON.stringify(currentSettings));
  } catch (err) {
    console.error('[SETTINGS] Failed to save settings:', err);
  }
}


const origLog = console.log;
function sendLogToRenderer(line) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('log-line', line);
  }
}

console.log = (...args) => {
  const msg = args
    .map(a => (typeof a === 'string' ? a : JSON.stringify(a)))
    .join(' ');
  origLog(msg);
  sendLogToRenderer(msg);
};

process.on('uncaughtException', (err) => {
  origLog('[MAIN] Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  origLog('[MAIN] Unhandled rejection:', reason);
});

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon-idate-emulator.ico');

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    minWidth: 950,
    icon: iconPath,
    frame: true,
    resizable: true,
    backgroundColor: '#050816',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // Include inspector on startup
  //mainWindow.webContents.openDevTools({ mode: 'detach' });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('settings:init', currentSettings);
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  settingsFilePath = path.join(app.getPath('userData'), 'emu-settings.json');

  loadSettings();
  setEmuSettings(currentSettings);

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.on('settings:changed', (_event, settings) => {
  try {
    currentSettings = { ...currentSettings, ...settings };
    setEmuSettings(currentSettings);
    saveSettings();
  } catch (err) {
    console.error('[MAIN] Error applying settings:', err);
  }
});

ipcMain.handle('browse-exe', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Executable Files', extensions: ['exe'] }
    ]
  });

  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('launch-game', async () => {
  try {
    const userDataDir =
      process.platform === 'win32' && process.env.APPDATA
        ? path.join(process.env.APPDATA, 'idate-emulator')
        : app.getPath('userData');

    const settingsPath = path.join(userDataDir, 'emu-settings.json');

    if (!fs.existsSync(settingsPath)) {
      return { ok: false, error: 'emu-settings.json not found' };
    }

    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
    const exePath = settings.launcherPath;

    if (!exePath) {
      return { ok: false, error: 'Launcher path is empty' };
    }

    console.log('[LAUNCH] Starting game:', exePath);

    const { spawn } = require('child_process');

    spawn(`"${exePath}"`, {
      shell: true,
      detached: true,
      stdio: 'ignore'
    }).unref();

    return { ok: true };

  } catch (err) {
    console.error('[LAUNCH] Failed:', err);
    return { ok: false, error: err.message };
  }
});

ipcMain.on('emu:sendSettings', (_event, settings) => {
  console.log('[SETTINGS] Updated emulator settings:', settings);

  // 1 - Merge into currentSettings so we keep everything together
  currentSettings = { ...currentSettings, ...settings };

  // 2 - Tell the server about the new settings (including hairId, faceId, etc.)
  try {
    setEmuSettings(currentSettings);
  } catch (err) {
    console.error('[MAIN] setEmuSettings failed:', err);
  }

  // 3 - Save to emu-settings.json via your existing helper
  saveSettings();

  // 4 - (Optional) still write a separate settings.json if you want
  const settingsPath = path.join(app.getPath('userData'), 'settings.json');
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(currentSettings, null, 2), 'utf8');
  } catch (err) {
    console.error('[SETTINGS] Failed to write settings.json:', err);
  }
});

ipcMain.handle('server:start', async () => {
  if (serverRunning) {
    return { ok: true, alreadyRunning: true };
  }

  try {
    await startServer();
    serverRunning = true;
    return { ok: true };
  } catch (err) {
    console.error('[MAIN] server:start failed:', err);
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('server:stop', async () => {
  if (!serverRunning) {
    return { ok: true, alreadyStopped: true };
  }

  try {
    await stopServer();
    serverRunning = false;
    return { ok: true };
  } catch (err) {
    console.error('[MAIN] server:stop failed:', err);
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:toggle-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});

ipcMain.on('window:close', () => {
  if (mainWindow) mainWindow.close();
});
