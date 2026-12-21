"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const http_1 = __importDefault(require("http"));
const child_process_1 = require("child_process");
let mainWindow = null;
let tray = null;
let isQuitting = false;
let backendProcess = null;
const isDev = process.env.NODE_ENV === 'development' || !electron_1.app.isPackaged;
function checkBackendAlive() {
    return new Promise((resolve) => {
        const req = http_1.default.get('http://127.0.0.1:4000/api/health', (res) => {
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
    const serverDir = path_1.default.resolve(__dirname, '../../../../server');
    try {
        backendProcess = (0, child_process_1.spawn)('npx', ['tsx', 'src/server.ts'], {
            cwd: serverDir,
            shell: true,
            stdio: 'ignore',
        });
        backendProcess.on('error', (err) => {
            console.error('Ошибка запуска бэкенда:', err);
        });
    }
    catch (err) {
        console.error('Не удалось запустить бэкенд:', err);
    }
}
function createTray() {
    const iconPath = path_1.default.join(__dirname, '../../public/logo.svg');
    let trayIcon;
    try {
        trayIcon = electron_1.nativeImage.createFromPath(iconPath);
    }
    catch (e) {
        trayIcon = electron_1.nativeImage.createEmpty();
    }
    tray = new electron_1.Tray(trayIcon);
    // Clean labels with explicit Unicode escapes to guarantee 100% correct display on Windows 10/11
    const appTooltip = '\u041E\u041E\u041E \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB \u2014 \u041A\u043E\u0440\u043F\u043E\u0440\u0430\u0442\u0438\u0432\u043D\u044B\u0439 \u043C\u0435\u0441\u0441\u0435\u043D\u0434\u0436\u0435\u0440';
    const openAppLabel = '\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB';
    const aboutLabel = '\u041E \u0441\u0438\u0441\u0442\u0435\u043C\u0435 True Fields / \u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442';
    const exitLabel = '\u0412\u044B\u0445\u043E\u0434';
    tray.setToolTip(appTooltip);
    const contextMenu = electron_1.Menu.buildFromTemplate([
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
                electron_1.app.quit();
            },
        },
    ]);
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
        if (mainWindow) {
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            }
            else {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });
}
function createWindow() {
    mainWindow = new electron_1.BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 950,
        minHeight: 650,
        title: '\u041E\u041E\u041E \u00AB\u0410\u0433\u0440\u043E\u043D\u043E\u0443\u0442\u00BB \u2014 \u041A\u043E\u0440\u043F\u043E\u0440\u0430\u0442\u0438\u0432\u043D\u044B\u0439 \u043C\u0435\u0441\u0441\u0435\u043D\u0434\u0436\u0435\u0440',
        backgroundColor: '#0f172a',
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false,
        },
        autoHideMenuBar: true,
    });
    if (isDev) {
        mainWindow.loadURL('http://localhost:5173');
    }
    else {
        mainWindow.loadFile(path_1.default.join(__dirname, '../../dist/index.html'));
    }
    // Handle minimize to tray
    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow?.hide();
        }
    });
    electron_1.ipcMain.on('window:minimize-to-tray', () => {
        mainWindow?.hide();
    });
    electron_1.ipcMain.on('app:notification', (_event, { title, body }) => {
        if (electron_1.Notification.isSupported()) {
            new electron_1.Notification({ title, body }).show();
        }
    });
}
electron_1.app.whenReady().then(async () => {
    await ensureBackendRunning();
    createWindow();
    createTray();
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
        else {
            mainWindow?.show();
        }
    });
});
electron_1.app.on('before-quit', () => {
    isQuitting = true;
    if (backendProcess) {
        try {
            backendProcess.kill();
        }
        catch (e) { }
    }
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
