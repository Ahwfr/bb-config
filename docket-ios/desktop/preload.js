// Gives the Docket page one thing: a way to ask for a system alert.
const { contextBridge, ipcRenderer } = require('electron');
let info = {}; try { info = ipcRenderer.sendSync('docket-info') || {}; } catch (e) {}
contextBridge.exposeInMainWorld('DocketDesktop', {
  build: Number(info.build) || 0, platform: String(info.platform || ''), canUpdate: !!info.canUpdate,
  update: (url, size, sha) => { ipcRenderer.send('docket-update', { url: String(url || ''), size: Number(size) || 0, sha: String(sha || '') }); },
  notify: (n) => { ipcRenderer.send('docket-notify', { title: String((n && n.title) || 'Docket'), body: String((n && n.body) || '') }); },
});
