// Docket for Windows and Linux: a window that shows the Docket web app from the team server.
// The page, the sign-in (a team code) and all data live on the server, so this app never needs updating for new features.
const { app, BrowserWindow, shell, Menu, Tray, Notification, ipcMain, nativeImage, session, systemPreferences, dialog } = require('electron');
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

// ---- small saved choices (microphone allowed, shortcut offered) ----
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = {};
function loadSettings() { try { settings = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) || {}; } catch (e) { settings = {}; } }
function saveSettings() { try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(settings)); } catch (e) {} }

// ---- microphone: ask with a popup, and say so when Windows itself is blocking it ----
async function micSystemOk() {
  let st = 'granted'; try { st = systemPreferences.getMediaAccessStatus('microphone'); } catch (e) {}
  if (st !== 'denied' && st !== 'restricted') return true;
  const r = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, {
    type: 'warning', buttons: ['Open the microphone settings', 'Cancel'], defaultId: 0, cancelId: 1, title: 'Docket',
    message: 'Your computer is blocking the microphone for apps.',
    detail: process.platform === 'win32' ? 'In the Windows settings that open, turn on "Microphone access" and "Let desktop apps access your microphone". Then try recording again.' : 'Allow the microphone for Docket in your system settings, then try again.',
  });
  if (r.response === 0 && process.platform === 'win32') shell.openExternal('ms-settings:privacy-microphone');
  return false;
}
async function askMic() {
  if (settings.mic !== 'granted') {
    const r = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, {
      type: 'question', buttons: ['Allow', 'Not now'], defaultId: 0, cancelId: 1, title: 'Docket',
      message: 'Allow Docket to use your microphone?',
      detail: 'Docket uses it only to record the voice messages you choose to send.',
    });
    if (r.response !== 0) return false;
    settings.mic = 'granted'; saveSettings();
  }
  return micSystemOk();
}
function setupPermissions() {
  const ses = session.defaultSession;
  const ours = (url) => { try { return new URL(url).host === host; } catch (e) { return false; } };
  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    if (!ours((details && details.requestingUrl) || wc.getURL())) return cb(false);
    if (permission === 'media') {
      const types = (details && details.mediaTypes) || ['audio'];
      if (types.indexOf('video') >= 0) return cb(false);
      askMic().then(cb, () => cb(false));
      return;
    }
    cb(permission === 'notifications' || permission === 'clipboard-sanitized-write' || permission === 'fullscreen');
  });
  ses.setPermissionCheckHandler((wc, permission, origin) => {
    if (!ours(origin || (wc && wc.getURL()) || '')) return false;
    if (permission === 'media') return settings.mic === 'granted';
    return permission === 'notifications' || permission === 'clipboard-sanitized-write' || permission === 'fullscreen';
  });
}

// ---- Windows: Docket.exe is a single file with no installer, so it offers to put its own shortcuts on the Desktop and in the Start menu ----
function shortcutPaths() {
  return [path.join(app.getPath('desktop'), 'Docket.lnk'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Docket.lnk')];
}
function writeShortcuts() {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  let ok = false;
  for (const f of shortcutPaths()) {
    try {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      ok = shell.writeShortcutLink(f, 'create', { target: exe, cwd: path.dirname(exe), description: 'Docket', icon: exe, iconIndex: 0, appUserModelId: 'com.docketapp.desktop' }) || ok;
    } catch (e) {}
  }
  return ok;
}
// If Docket.exe was moved, shortcuts that were made earlier follow it.
function repairShortcuts() {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE; if (!exe) return;
  for (const f of shortcutPaths()) {
    try { if (fs.existsSync(f) && shell.readShortcutLink(f).target.toLowerCase() !== exe.toLowerCase()) shell.writeShortcutLink(f, 'update', { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0 }); } catch (e) {}
  }
}
async function offerShortcuts(force) {
  if (process.platform !== 'win32' || !process.env.PORTABLE_EXECUTABLE_FILE) return;
  if (!force && (settings.shortcut || process.env.CI)) return;
  const r = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, {
    type: 'question', buttons: ['Add shortcuts', 'No thanks'], defaultId: 0, cancelId: 1, title: 'Docket',
    message: 'Add Docket to your Desktop and Start menu?',
    detail: 'Docket.exe runs from ' + path.dirname(process.env.PORTABLE_EXECUTABLE_FILE) + '. The shortcuts open it from there, so keep the file where it is (or move it first, then say yes).',
  });
  settings.shortcut = r.response === 0 ? 'yes' : 'no'; saveSettings();
  if (r.response === 0) {
    const ok = writeShortcuts();
    await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, { type: ok ? 'info' : 'warning', buttons: ['OK'], title: 'Docket', message: ok ? 'Done. Docket is on your Desktop and in the Start menu.' : 'Could not make the shortcuts.' });
  }
}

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
    width: 1280, height: 820, minWidth: 340, minHeight: 480,
    title: 'Docket', backgroundColor: '#1b1816', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.show(); setTimeout(() => { offerShortcuts(false).catch(() => {}); }, 2500); });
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
      ...(process.platform === 'win32' && process.env.PORTABLE_EXECUTABLE_FILE ? [{ label: 'Add Desktop and Start menu shortcuts', click: () => { offerShortcuts(true).catch(() => {}); } }] : []),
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
  app.whenReady().then(() => { loadSettings(); setupPermissions(); repairShortcuts(); makeTray(); create(); });
  app.on('window-all-closed', () => { if (quitting || !tray) app.quit(); });
  app.on('activate', showWindow);
}
