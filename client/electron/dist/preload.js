"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('desktopApi', {
    isElectron: true,
    platform: process.platform,
    minimizeToTray: () => electron_1.ipcRenderer.send('window:minimize-to-tray'),
    closeWindow: () => electron_1.ipcRenderer.send('window:close'),
    sendNotification: (title, body) => {
        electron_1.ipcRenderer.send('app:notification', { title, body });
    },
    onConfidentialMode: (callback) => {
        electron_1.ipcRenderer.on('confidential:mode', (_event, value) => callback(value));
    },
});
