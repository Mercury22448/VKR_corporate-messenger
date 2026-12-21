import { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, Notification } from 'electron';
import path from 'path';
import http from 'http';
import { spawn, ChildProcess } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let backendProcess: ChildProcess | null = null;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function checkBackendAlive(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:4000/api/health', (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureBackendRunning() {
  const isAlive = await checkBackendAlive();
  if (isAlive) {
    console.log('🌾 Бэкенд уже запущен на порту 4000.');
    return;
  }

  console.log('🌾 Бэкенд не обнаружен. Автоматический запуск сервера...');
  const serverDir = path.resolve(__dirname, '../../../../server');

  try {
    backendProcess = spawn('npx', ['tsx', 'src/server.ts'], {
      cwd: serverDir,
      shell: true,
      stdio: 'ignore',
    });

    backendProcess.on('error', (err) => {
      console.error('Ошибка запуска бэкенда:', err);
    });
  } catch (err) {
    console.error('Не удалось запустить бэкенд:', err);
  }
}

function createTray() {
  const iconPath = path.join(__dirname, '../../public/logo.svg');
  let trayIcon: Electron.NativeImage;
  try {
    trayIcon = nativeImage.createFromPath(iconPath);
  } catch (e) {
    trayIcon = nativeImage.createEmpty();
  }

  tray = new Tray(trayIcon);
  
  // Clean labels with explicit Unicode escapes to guarantee 100% correct display on Windows 10/11
  const appTooltip = '\u041E\u041E\u041E \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB \u2014 \u041A\u043E\u0440\u043F\u043E\u0440\u0430\u0442\u0438\u0432\u043D\u044B\u0439 \u043C\u0435\u0441\u0441\u0435\u043D\u0434\u0436\u0435\u0440';
  const openAppLabel = '\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB';
  const aboutLabel = '\u041E \u0441\u0438\u0441\u0442\u0435\u043C\u0435 True Fields / \u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442';
  const exitLabel = '\u0412\u044B\u0445\u043E\u0434';

  tray.setToolTip(appTooltip);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: openAppLabel,
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: aboutLabel,
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: exitLabel,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 950,
    minHeight: 650,
    title: '\u041E\u041E\u041E \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB \u2014 \u041A\u043E\u0440\u043F\u043E\u0440\u0430\u0442\u0438\u0432\u043D\u044B\u0439 \u043C\u0435\u0441\u0441\u0435\u043D\u0434\u0436\u0435\u0440',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    autoHideMenuBar: true,
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  // Handle minimize to tray
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  ipcMain.on('window:minimize-to-tray', () => {
    mainWindow?.hide();
  });

  ipcMain.on('app:notification', (_event, { title, body }) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  });
}

app.whenReady().then(async () => {
  await ensureBackendRunning();
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow?.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (backendProcess) {
    try {
      backendProcess.kill();
    } catch (e) {}
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
