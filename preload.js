const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('emu', {
    // Methods for server control
    startServer: () => ipcRenderer.invoke('server:start'),
    stopServer: () => ipcRenderer.invoke('server:stop'),
    
    // Method for settings
    sendSettings: (settings) => ipcRenderer.send('settings:changed', settings),
    
    // Method for log saving
    saveLog: (logContent) => ipcRenderer.invoke('log:save', logContent),
    
    // Method for opening file dialog (for BROWSE button)
    openFileDialog: () => ipcRenderer.invoke('dialog:open-file'),

    // Method to exit the launcher
    exitLauncher: () => ipcRenderer.send('app:exit'),

    // Listeners for incoming data
    onInitSettings: (callback) => ipcRenderer.on('settings:init', (_event, settings) => callback(settings)),
    onLogLine: (callback) => ipcRenderer.on('log-line', (_event, line) => callback(line)),
    // NEW: Listener for status/progress updates
    onStatusUpdate: (callback) => ipcRenderer.on('status:update', (_event, data) => callback(data)),
    // NEW: Listener for news data
    onNewsUpdate: (callback) => ipcRenderer.on('news:update', (_event, newsData) => callback(newsData))
});