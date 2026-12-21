import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('desktopApi', {
  isElectron: true,
  platform: process.platform,
  minimizeToTray: () => ipcRenderer.send('window:minimize-to-tray'),
  closeWindow: () => ipcRenderer.send('window:close'),
  sendNotification: (title: string, body: string) => {
    ipcRenderer.send('app:notification', { title, body });
  },
  onConfidentialMode: (callback: (isConfidential: boolean) => void) => {
    ipcRenderer.on('confidential:mode', (_event, value) => callback(value));
  },
});
