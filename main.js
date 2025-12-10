const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

// Define the mandatory delay time in milliseconds for the "Anti-Cheat Check"
const LAUNCH_DELAY_MS = 3000;

// NOTE: You must provide or create the server/server.js file for startServer/stopServer/setEmuSettings to work
const { startServer, stopServer, setEmuSettings } = require('./server/server');

let mainWindow = null;
let serverRunning = false;

const DEFAULT_SETTINGS = {
  // Config
  launcherPath: "C:\\Program Files (x86)\\iDate Revival Project\\iDateLauncher.exe", 
  characterName: '[DEV]Doxx~',
  gender: 2,
  honeyName: '',
  eventId: 5,
  // Avatar
  face: 0,
  hair: 0,
  top: 0,
  bottom: 0,
  shoes: 0,
  gloves: 0,
  back: 0,
  accessory: 0,
  earring: 0,
  title: 0,
  pet: 0,
  nicknameColor: 0,
  chatColor: 0,
  setItem: 0,
};

let settingsFilePath = null;
let currentSettings = { ...DEFAULT_SETTINGS };

// Mock News Data (Replace with real API call in production)
const MOCK_NEWS_DATA = {
    fullNotes: `## Patch 1.0.3 - The Winter Update
New features have been implemented to prepare for the Christmas Event!

- **New Christmas Event ID (ID 5)**: Activate this to enable all new Christmas music, maps, and festive lobby designs.
- **Client Stability**: Fixed a critical memory leak when loading 3D models.
- **UI/UX Update**: Improved the launcher's responsiveness and design.
- **Avatar Editor Fix**: The in-game editor is still broken, but the launcher's new 'Avatar Settings' view allows you to load items by ID.

### Known Issues
- The dance battle sound effects occasionally play twice. We are working on a fix!
- Certain legacy items cause client crashes. Please report the Item ID on Discord!`,
    
    recentUpdates: [
        { title: 'Server Time Display Added', date: '2025-12-10' },
        { title: 'New Discord Banners', date: '2025-12-09' },
        { title: 'Anti-Cheat Delay Enabled', date: '2025-12-08' },
        { title: 'Configuration Saving Fixed', date: '2025-12-07' },
    ],
    
    currentEvents: [
        { title: 'EXP & DEN Multiplier', description: 'Enjoy 2X EXP and DEN rewards all weekend!', endDate: '2025-12-15' },
        { title: 'Snowman Hunt', description: 'Collect Snowman Tokens to exchange for exclusive rewards.', endDate: '2025-12-24' },
    ]
};


// --- Helper Functions for IPC Communication ---

function sendLogLine(line) {
  if (mainWindow) {
    mainWindow.webContents.send('log-line', line);
  }
}

function sendStatusUpdate(text, progress) {
  if (mainWindow) {
    mainWindow.webContents.send('status:update', { text, progress });
  }
}

// Intercept console.log and send to the renderer process
const consoleLog = console.log;
console.log = function(...args) {
  const line = args.join(' ');
  consoleLog.apply(console, args); // Print to main console
  sendLogLine(line); // Send to launcher log
};
const consoleError = console.error;
console.error = function(...args) {
  const line = args.join(' ');
  consoleError.apply(console, args); // Print to main console
  sendLogLine(`[ERROR] ${line}`); // Send error to launcher log
};


// --- Settings Functions ---

function getSettingsFilePath() {
    if (!settingsFilePath) {
        settingsFilePath = path.join(app.getPath('userData'), 'settings.json');
    }
    return settingsFilePath;
}

function loadSettings() {
  try {
    const filePath = getSettingsFilePath();
    if (!fs.existsSync(filePath)) {
        console.log('[SETTINGS] No saved settings file found. Using defaults.');
        return;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const json = JSON.parse(raw);

    currentSettings = { ...DEFAULT_SETTINGS, ...json };
    console.log('[SETTINGS] Loaded from disk:', JSON.stringify(currentSettings));
  } catch (err) {
    console.log('[SETTINGS] Error loading settings, using defaults:', err.message);
    currentSettings = { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(newSettings) {
  try {
    const filePath = getSettingsFilePath();
    currentSettings = { ...currentSettings, ...newSettings };
    fs.writeFileSync(filePath, JSON.stringify(currentSettings, null, 2), 'utf8');
    console.log('[SETTINGS] Settings saved to disk.');

    // Also push the settings to the emulator server
    setEmuSettings(currentSettings);
    console.log('[SETTINGS] Settings pushed to emulator server.');
  } catch (err) {
    console.error('[SETTINGS] Failed to save settings:', err.message);
  }
}

// --- Window & App Control ---

function createWindow() {
  loadSettings(); // Load settings before creating the window

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 800,
    minHeight: 600,
    frame: false, // Custom frame for a modern look
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    // Set a window icon for the launcher
    icon: path.join(__dirname, 'assets/icon.png')
  });

  // Load the index.html file
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Send initial settings and news data to the renderer
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('settings:init', currentSettings);
    mainWindow.webContents.send('news:update', MOCK_NEWS_DATA);
    console.log('[MAIN] Initial settings and news sent to renderer.');
    
    // Set the initial state of the server/client
    if (serverRunning) {
        sendStatusUpdate('SERVER ONLINE. GAME CLIENT RUNNING.', 100);
    } else {
        sendStatusUpdate('READY TO LAUNCH', 0);
    }
  });

  // Remove default menu
  Menu.setApplicationMenu(null);

  // Open the DevTools.
  // mainWindow.webContents.openDevTools();
}

function launchIdateLauncher() {
    const launcherPath = currentSettings.launcherPath;
    
    if (!launcherPath || !fs.existsSync(launcherPath)) {
        console.error(`[MAIN] Launcher executable not found at: ${launcherPath}`);
        sendStatusUpdate('ERROR: Launcher Path Invalid!', 0);
        return { ok: false, error: 'Launcher executable not found or path is invalid.' };
    }

    try {
        // Execute the game launcher
        execFile(launcherPath, (err) => {
            if (err) {
                console.error(`[MAIN] Error executing launcher: ${err.message}`);
                sendStatusUpdate('CLIENT LAUNCH FAILED!', 0);
                return;
            }
            console.log('[MAIN] Game client launched successfully.');
        });
        return { ok: true };
    } catch (err) {
        console.error(`[MAIN] Launch failed due to execution error: ${err.message}`);
        return { ok: false, error: `Execution failed: ${err.message}` };
    }
}


// --- Electron App Lifecycle ---

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Clean up server process on app exit
app.on('before-quit', async (event) => {
    if (serverRunning) {
        console.log('[MAIN] Shutting down server before quitting...');
        // Prevent immediate quit to allow server to stop
        event.preventDefault(); 
        await stopServer();
        serverRunning = false;
        console.log('[MAIN] Server shutdown complete. Quitting app.');
        app.quit();
    }
});


// --- IPC Handlers (Main Process) ---

ipcMain.on('settings:changed', (_event, settings) => {
  saveSettings(settings);
});

ipcMain.on('app:exit', () => {
    app.quit();
});

ipcMain.handle('dialog:open-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        filters: [
            { name: 'Executable', extensions: ['exe'] }
        ],
        title: 'Select iDate Game Launcher'
    });

    if (result.canceled || result.filePaths.length === 0) {
        return { ok: false, canceled: true };
    }
    
    return { ok: true, path: result.filePaths[0] };
});

ipcMain.handle('log:save', async (_event, logContent) => {
    try {
        const defaultPath = path.join(app.getPath('downloads'), `launcher_log_${new Date().toISOString().slice(0, 10)}.txt`);
        const result = await dialog.showSaveDialog(mainWindow, {
            defaultPath: defaultPath,
            filters: [
                { name: 'Text Files', extensions: ['txt'] }
            ],
            title: 'Save Launcher Log'
        });

        if (result.canceled || !result.filePath) {
            return { ok: false, error: 'Save dialog cancelled.' };
        }

        fs.writeFileSync(result.filePath, logContent, 'utf8');
        return { ok: true, path: result.filePath };

    } catch (err) {
        console.error('[MAIN] Failed to save log:', err.message);
        return { ok: false, error: err.message };
    }
});


ipcMain.handle('server:start', async () => {
  if (serverRunning) {
    launchIdateLauncher(); // Launch client even if server is running
    return { ok: true, alreadyRunning: true };
  }

  try {
    // 1. Start the emulator server (Progress 10% to 33%)
    sendStatusUpdate('STARTING SERVER...', 10);
    await startServer();
    serverRunning = true;
    console.log('[MAIN] Server successfully started.');
    sendStatusUpdate('SERVER ONLINE. RUNNING ANTI-CHEAT...', 33);


    // 2. Anti-cheat check delay (Progress 33% to 66%)
    await new Promise(resolve => setTimeout(resolve, LAUNCH_DELAY_MS));
    console.log('[MAIN] Anti-cheat simulation complete. Launching game client.');
    sendStatusUpdate('ANTI-CHEAT PASSED. LAUNCHING CLIENT...', 66);


    // 3. Launch the client after the delay (Progress 66% to 100%)
    launchIdateLauncher(); 
    sendStatusUpdate('LAUNCH COMPLETE. CLIENT RUNNING.', 100);
    
    return { ok: true };
  } catch (err) {
    console.error('[MAIN] server:start failed:', err);
    sendStatusUpdate('LAUNCH FAILED!', 0); // Reset on failure
    serverRunning = false;
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('server:stop', async () => {
  if (!serverRunning) {
    sendStatusUpdate('IDLE', 0); // Ensure status resets
    return { ok: true, alreadyStopped: true };
  }

  try {
    console.log('[MAIN] Stopping server...');
    sendStatusUpdate('STOPPING SERVER...', 0);
    await stopServer();
    serverRunning = false;
    console.log('[MAIN] Server stopped successfully.');
    sendStatusUpdate('IDLE', 0);
    return { ok: true };
  } catch (err) {
    console.error('[MAIN] server:stop failed:', err);
    sendStatusUpdate('SERVER STOP FAILED!', 0);
    serverRunning = false; // Assume it failed, but server state is uncertain
    return { ok: false, error: err.message || String(err) };
  }
});