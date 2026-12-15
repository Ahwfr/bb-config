// Docket for Windows and Linux: a window that shows the Docket web app from the team server.
// The page, the sign-in (a team code) and all data live on the server, so this app never needs updating for new features.
const { app, BrowserWindow, shell, Menu, Tray, Notification, ipcMain, nativeImage, session, systemPreferences, dialog } = require('electron');
const https = require('https');
const crypto = require('crypto');
const os = require('os');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// On some Linux desktops (Ubuntu 24.04 and Mint 22) the bundled sandbox helper is refused; this window only ever shows our own site.
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');

let server = 'https://docket.blocxyalt.workers.dev';
try { server = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')).server || server; } catch (e) {}
if (process.env.DOCKET_SERVER) server = process.env.DOCKET_SERVER;
let buildNo = 0;
try { buildNo = Number(JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')).build) || 0; } catch (e) {}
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

// ---- updates: the page checks GitHub for a newer Docket.exe / AppImage; this downloads it, checks it, swaps it in and starts it again ----
// The place the running copy lives: the portable exe, or the AppImage file.
function selfFile() { return process.platform === 'win32' ? (process.env.PORTABLE_EXECUTABLE_FILE || '') : (process.env.APPIMAGE || ''); }
ipcMain.on('docket-info', (e) => { e.returnValue = { build: buildNo, platform: process.platform, canUpdate: !!selfFile() && buildNo > 0 }; });
function tell(o) { try { if (win && !win.isDestroyed()) win.webContents.executeJavaScript('window.__docketUpdate && window.__docketUpdate(' + JSON.stringify(o) + ')').catch(() => {}); } catch (e) {} }
function fetchTo(url, dest, size, hops, onPct) {
  return new Promise((resolve, reject) => {
    if (hops > 5) return reject(new Error('Too many redirects.'));
    let u; try { u = new URL(url); } catch (e) { return reject(new Error('Bad address.')); }
    if (u.protocol !== 'https:') return reject(new Error('Not a secure address.'));
    https.get(u, { headers: { 'user-agent': 'Docket-desktop', accept: 'application/octet-stream' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(fetchTo(new URL(res.headers.location, u).toString(), dest, size, hops + 1, onPct)); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('The download failed (' + res.statusCode + ').')); }
      const total = Number(res.headers['content-length']) || size || 0; let got = 0, last = -1;
      const out = fs.createWriteStream(dest); const h = crypto.createHash('sha256');
      res.on('data', (c) => { got += c.length; h.update(c); if (total) { const p = Math.floor(got * 100 / total); if (p !== last) { last = p; onPct(p); } } });
      res.pipe(out);
      out.on('finish', () => resolve(h.digest('hex')));
      out.on('error', reject); res.on('error', reject);
    }).on('error', reject);
  });
}
let updating = false;
ipcMain.on('docket-update', async (e, o) => {
  if (updating) return; updating = true;
  try {
    const target = selfFile();
    if (!target) throw new Error('This copy cannot update itself.');
    const url = String((o && o.url) || '');
    if (!/^https:\/\/github\.com\/Ahwfr\/bb-config\/releases\/download\/docket-desktop-build-\d+\/(Docket\.exe|Docket-x86_64\.AppImage)$/.test(url)) throw new Error('That is not a Docket download.');
    const next = target + '.new';
    const sum = await fetchTo(url, next, Number(o.size) || 0, 0, (p) => tell({ state: 'downloading', pct: p }));
    const want = String((o && o.sha) || '').toLowerCase();
    if (want && sum !== want) { try { fs.unlinkSync(next); } catch (x) {} throw new Error('The downloaded file did not match. Try again.'); }
    tell({ state: 'installing' });
    if (process.platform === 'win32') {
      const bat = path.join(os.tmpdir(), 'docket-update-' + process.pid + '.cmd');
      fs.writeFileSync(bat, ['@echo off', 'set n=0', ':r', 'ping 127.0.0.1 -n 3 >nul', 'move /y "' + next + '" "' + target + '" >nul 2>&1', 'if errorlevel 1 (set /a n+=1 & if %n% lss 20 goto r)', 'start "" "' + target + '"', 'del "%~f0"', ''].join('\r\n'));
      spawn('cmd.exe', ['/c', bat], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else {
      const sh = path.join(os.tmpdir(), 'docket-update-' + process.pid + '.sh');
      fs.writeFileSync(sh, ['#!/bin/sh', 'sleep 2', 'mv -f "' + next + '" "' + target + '" && chmod +x "' + target + '"', 'nohup "' + target + '" >/dev/null 2>&1 &', 'rm -f "$0"', ''].join('\n'), { mode: 0o755 });
      spawn('/bin/sh', [sh], { detached: true, stdio: 'ignore' }).unref();
    }
    quitting = true; setTimeout(() => app.quit(), 400);
  } catch (err) { updating = false; tell({ state: 'error', msg: String((err && err.message) || 'The update did not install.') }); }
});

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
