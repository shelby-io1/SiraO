const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('indelDesktop', {
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  backupDatabase: () => ipcRenderer.invoke('backup-database'),
})
