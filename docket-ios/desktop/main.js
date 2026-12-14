// Docket for Windows and Linux: a window that shows the Docket web app from the team server.
// The page, the sign-in (a team code) and all data live on the server, so this app never needs updating for new features.
const { app, BrowserWindow, shell, Menu, Tray, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// On some Linux desktops (Ubuntu 24.04 and Mint 22) the bundled sandbox helper is refused; this window only ever shows our own site.
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');

let server = 'https://docket.blocxyalt.workers.dev';
try { server = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')).server || server; } catch (e) {}
if (process.env.DOCKET_SERVER) server = process.env.DOCKET_SERVER;
server = server.replace(/\/+$/, '');
const host = new URL(server).host;

let win = null;
let tray = null;
let quitting = false;
let retryTimer = null;

// Windows only shows alerts for apps that have an id.
app.setAppUserModelId('com.docketapp.desktop');

function showOffline() {
  if (!win || win.isDestroyed()) return;
  win.loadFile(path.join(__dirname, 'offline.html'), { query: { server } });
  clearTimeout(retryTimer);
  retryTimer = setTimeout(load, 8000);
}

function load() {
  clearTimeout(retryTimer);
  if (!win || win.isDestroyed()) return;
  win.loadURL(server).catch(() => {});
}

function create() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 560,
    title: 'Docket', backgroundColor: '#1b1816', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (isMain && code !== -3 && url.indexOf('offline.html') < 0) showOffline();
  });
  // Links to other sites open in the normal browser; the window only ever shows the Docket server.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    let u; try { u = new URL(url); } catch (x) { e.preventDefault(); return; }
    if (u.protocol === 'file:' || u.host === host) return;
    e.preventDefault();
    if (/^https?:$/.test(u.protocol)) shell.openExternal(url);
  });
  // Closing the window keeps Docket running in the tray, so alerts keep coming. If no tray could be made, closing quits.
  win.on('close', (e) => { if (!quitting && tray) { e.preventDefault(); win.hide(); } });
  win.on('closed', () => { clearTimeout(retryTimer); win = null; });
  load();
}

function showWindow() {
  if (!win || win.isDestroyed()) { create(); return; }
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

function makeTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 22, height: 22 });
    tray = new Tray(img);
    tray.setToolTip('Docket');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Docket', click: showWindow },
      { type: 'separator' },
      { label: 'Quit', click: () => { quitting = true; app.quit(); } },
    ]));
    tray.on('click', showWindow);
  } catch (e) { tray = null; }
}

// The page asks for a system alert when a message arrives while the window is hidden or not in front.
ipcMain.on('docket-notify', (e, n) => {
  try {
    if (!n || typeof n.title !== 'string' || !Notification.isSupported()) return;
    const note = new Notification({ title: n.title.slice(0, 120), body: String(n.body || '').slice(0, 300), icon: path.join(__dirname, 'build', 'icon.png') });
    note.on('click', showWindow);
    note.show();
  } catch (x) {}
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
  app.on('before-quit', () => { quitting = true; });
  app.whenReady().then(() => { makeTray(); create(); });
  app.on('window-all-closed', () => { if (quitting || !tray) app.quit(); });
  app.on('activate', showWindow);
}
