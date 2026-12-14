// Gives the Docket page one thing: a way to ask for a system alert.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('DocketDesktop', {
  notify: (n) => { ipcRenderer.send('docket-notify', { title: String((n && n.title) || 'Docket'), body: String((n && n.body) || '') }); },
});
