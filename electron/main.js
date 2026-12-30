const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

const isDev = !app.isPackaged
let mainWindow = null

function getDatabasePath() {
  if (isDev) {
    return path.join(__dirname, '..', 'prisma', 'indel.db')
  }
  const userDataDir = app.getPath('userData')
  const dbPath = path.join(userDataDir, 'indel.db')
  if (!fs.existsSync(dbPath)) {
    const bundledDb = path.join(process.resourcesPath, 'prisma', 'indel.db')
    if (fs.existsSync(bundledDb)) {
      fs.copyFileSync(bundledDb, dbPath)
    }
  }
  return dbPath
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Indel — Security Operations ERP',
    backgroundColor: '#F8FAFC',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const startUrl = process.env.ELECTRON_START_URL || 'http://localhost:3001'
  mainWindow.loadURL(startUrl)

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

ipcMain.handle('get-app-info', () => ({
  version: app.getVersion(),
  isOfflineDesktop: true,
  dbPath: getDatabasePath(),
}))

ipcMain.handle('backup-database', async () => {
  const dbPath = getDatabasePath()
  if (!fs.existsSync(dbPath)) {
    return { ok: false, error: 'Database file not found' }
  }
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup Indel ERP Database',
    defaultPath: `indel-backup-${new Date().toISOString().slice(0, 10)}.db`,
    filters: [{ name: 'SQLite Database', extensions: ['db'] }],
  })
  if (canceled || !filePath) {
    return { ok: false, canceled: true }
  }
  fs.copyFileSync(dbPath, filePath)
  return { ok: true, filePath }
})

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
