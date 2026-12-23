import { spawn } from 'node:child_process'
import path from 'node:path'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, safeStorage, session, shell, Tray } from 'electron'
import { registerApp } from './app/ipc.js'
import { siteMenu } from './app/trayMenu.js'
import { createCipher } from './cipher.js'
import { registerConnections } from './connections/ipc.js'
import { createConnectionManager } from './connections/manager.js'
import { registerFiles } from './files/ipc.js'
import { createLocalFiles } from './files/local.js'
import { createRouter } from './ipc.js'
import { registerSettings } from './settings/ipc.js'
import { registerSites } from './sites/ipc.js'
import { createHostKeyStore } from './storage/hostKeys.js'
import { createLocalStore } from './storage/localStore.js'
import { createSettingsStore } from './storage/settings.js'
import { registerTerminal } from './terminal/ipc.js'
import { createTerminalService } from './terminal/service.js'
import { registerTransfers } from './transfers/ipc.js'
import { registerThemes } from './themes/ipc.js'
import { createThemeService } from './themes/service.js'
import { createTransferService } from './transfers/service.js'
import { FEED_URL } from './updates/config.js'
import { registerUpdates } from './updates/ipc.js'
import { PUBLIC_KEY } from './updates/publicKey.js'
import { createUpdateService } from './updates/service.js'

const APP_ID = 'nl.lensmedia.siteline'
const WINDOW_SAVE_DELAY = 500
const TITLE_BAR_HEIGHT = 35
const devUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL

let mainWindow = null
let failedTransfers = 0
let settingsStore = null
let siteStore = null
let tray = null
let quitting = false
let pendingInstaller = null
let trayOptions = { minimizeToTray: false, closeToTray: false }

function iconPath() {
    return path.join(__dirname, '../../build', process.platform === 'win32' ? 'icon.ico' : 'icon.png')
}

function showWindow() {
    if (mainWindow === null || mainWindow.isDestroyed()) {
        return
    }

    if (!mainWindow.isVisible()) {
        mainWindow.show()
    }

    if (mainWindow.isMinimized()) {
        mainWindow.restore()
    }

    mainWindow.focus()
}

function syncTray({ minimizeToTray, closeToTray }) {
    trayOptions = { minimizeToTray, closeToTray }

    const wanted = minimizeToTray || closeToTray

    if (wanted && tray === null) {
        tray = new Tray(process.platform === 'win32' ? iconPath() : nativeImage.createFromPath(iconPath()).resize({ width: 16, height: 16 }))
        tray.setToolTip('Siteline')
        tray.on('click', showWindow)
        refreshTrayMenu().catch(() => {})
    } else if (!wanted && tray !== null) {
        tray.destroy()
        tray = null
    }
}

function openSite(siteId) {
    showWindow()
    emit('app:openSite', { siteId })
}

async function refreshTrayMenu() {
    const sites = siteStore === null ? [] : await siteStore.list()

    if (tray === null) {
        return
    }

    tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Show Siteline', click: showWindow },
        ...(sites.length === 0 ? [] : [{ label: 'Sites', submenu: siteMenu(sites, openSite) }]),
        { type: 'separator' },
        { label: 'Quit', click: () => app.quit() },
    ]))
}

async function requestAttention(reason) {
    if (settingsStore === null || !(await settingsStore.get()).flash[reason]) {
        return
    }

    if (mainWindow === null || mainWindow.isDestroyed() || mainWindow.isFocused()) {
        return
    }

    if (process.platform === 'darwin') {
        app.dock.bounce('informational')
    } else {
        mainWindow.flashFrame(true)
    }
}

function emit(channel, payload) {
    if (channel === 'transfers:update') {
        const failed = payload.filter((item) => item.state === 'failed').length

        if (failed > failedTransfers) {
            requestAttention('transfer').catch(() => {})
        }

        failedTransfers = failed
    }

    if (mainWindow !== null && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload)
    }
}

function trusted(event) {
    return mainWindow !== null
        && !mainWindow.isDestroyed()
        && event.senderFrame === mainWindow.webContents.mainFrame
}

function setTitleBar({ color, symbolColor }) {
    if (process.platform !== 'darwin' && mainWindow !== null && !mainWindow.isDestroyed()) {
        mainWindow.setTitleBarOverlay({ color, symbolColor, height: TITLE_BAR_HEIGHT })
    }
}

function isExternal(url) {
    return /^https?:\/\//i.test(url) && (devUrl === undefined || !url.startsWith(devUrl))
}

const dialogs = {
    async saveFile(options) {
        const result = await dialog.showSaveDialog(mainWindow, options)

        return result.canceled ? null : result.filePath
    },
    async openFile(options) {
        const result = await dialog.showOpenDialog(mainWindow, { ...options, properties: ['openFile'] })

        return result.canceled ? null : result.filePaths[0]
    },
    async openDirectory(options) {
        const result = await dialog.showOpenDialog(mainWindow, { ...options, properties: ['openDirectory', 'createDirectory'] })

        return result.canceled ? null : result.filePaths[0]
    },
}

async function createWindow(settings, transfers) {
    const saved = (await settings.get()).window
    const window = new BrowserWindow({
        width: saved.width,
        height: saved.height,
        x: saved.x ?? undefined,
        y: saved.y ?? undefined,
        minWidth: 800,
        minHeight: 500,
        show: false,
        titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
        titleBarOverlay: process.platform === 'darwin' ? false : { color: '#f1f5f9', symbolColor: '#0f172a', height: TITLE_BAR_HEIGHT },
        icon: iconPath(),
        backgroundColor: '#0f172a',
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    })

    mainWindow = window

    if (saved.maximized) {
        window.maximize()
    }

    let saveTimer = null

    function saveBounds() {
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => {
            if (window.isDestroyed()) {
                return
            }

            settings.patch({ window: { ...window.getNormalBounds(), maximized: window.isMaximized() } }).catch(() => {})
        }, WINDOW_SAVE_DELAY)
    }

    window.on('resize', saveBounds)
    window.on('move', saveBounds)
    window.on('maximize', saveBounds)
    window.on('unmaximize', saveBounds)

    window.on('minimize', () => {
        if (trayOptions.minimizeToTray) {
            window.hide()
        }
    })

    window.on('close', (event) => {
        if (!quitting && trayOptions.closeToTray) {
            event.preventDefault()
            window.hide()

            return
        }

        if (!transfers.hasActive()) {
            return
        }

        const choice = dialog.showMessageBoxSync(window, {
            type: 'warning',
            buttons: ['Keep running', 'Quit'],
            defaultId: 0,
            cancelId: 0,
            message: 'Transfers are still running',
            detail: 'Quitting stops them.',
        })

        if (choice === 0) {
            event.preventDefault()
            quitting = false
            pendingInstaller = null
        }
    })

    window.on('focus', () => window.flashFrame(false))

    window.on('closed', () => {
        mainWindow = null
    })

    window.once('ready-to-show', () => window.show())

    window.webContents.on('will-navigate', (event, url) => {
        if (devUrl === undefined || !url.startsWith(devUrl)) {
            event.preventDefault()
        }
    })

    window.webContents.setWindowOpenHandler(({ url }) => {
        if (isExternal(url)) {
            shell.openExternal(url)
        }

        return { action: 'deny' }
    })

    if (devUrl !== undefined) {
        window.webContents.on('before-input-event', (event, input) => {
            if (input.type === 'keyDown' && input.key === 'F12') {
                window.webContents.toggleDevTools()
            }
        })

        await window.loadURL(devUrl)
    } else {
        await window.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
}

async function start() {
    const dataDir = app.getPath('userData')
    const settings = createSettingsStore({ filePath: path.join(dataDir, 'settings.json') })
    const store = createLocalStore({ filePath: path.join(dataDir, 'sites.json'), cipher: createCipher(safeStorage) })
    const hostKeys = createHostKeyStore({ filePath: path.join(dataDir, 'hostkeys.json') })
    const local = createLocalFiles({ trash: (target) => shell.trashItem(target) })
    const connections = createConnectionManager({ store, hostKeys, settings })
    const terminal = createTerminalService({ connections, emit })
    const transfers = createTransferService({ connections, settings, local, emit })
    const router = createRouter({ ipcMain, trusted })
    const updates = createUpdateService({
        enabled: app.isPackaged && process.platform === 'win32',
        feedUrl: FEED_URL,
        publicKey: PUBLIC_KEY,
        currentVersion: app.getVersion(),
        dir: path.join(dataDir, 'updates'),
        emit,
        skippedVersion: async () => (await settings.get()).skippedUpdate,
        skipVersion: (version) => settings.patch({ skippedUpdate: version }),
        run(installer) {
            pendingInstaller = installer
            app.quit()
        },
    })

    registerApp({ router, shell, clipboard, dialogs, settings, setTitleBar, quit: () => app.quit(), version: app.getVersion() })
    registerUpdates({ router, updates })
    registerSettings({ router, settings, changed: syncTray })
    registerThemes({ router, themes: createThemeService({ dir: path.join(dataDir, 'themes') }), shell })
    registerSites({ router, store, hostKeys, settings, connections, dialogs, changed: () => refreshTrayMenu().catch(() => {}) })
    registerConnections({ router, connections, emit })
    registerTerminal({ router, terminal })
    registerFiles({ router, connections, settings, local })
    registerTransfers({ router, transfers })

    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)

    if (process.platform !== 'darwin') {
        Menu.setApplicationMenu(null)
    }

    settingsStore = settings

    connections.events.on('idle', () => requestAttention('idle').catch(() => {}))
    connections.events.on('closed', ({ expected }) => {
        if (!expected) {
            requestAttention('connection').catch(() => {})
        }
    })

    app.on('before-quit', () => {
        quitting = true
    })
    app.on('will-quit', () => {
        connections.disconnectAll()

        if (pendingInstaller !== null) {
            spawn(pendingInstaller, ['--updated', '--force-run'], { detached: true, stdio: 'ignore' }).unref()
        }
    })
    app.on('window-all-closed', () => app.quit())
    app.on('activate', showWindow)

    siteStore = store
    syncTray(await settings.get())
    await createWindow(settings, transfers)

    if ((await settings.get()).autoUpdate) {
        updates.check()
    }
}

if (process.platform === 'win32') {
    app.setAppUserModelId(APP_ID)
}

if (app.requestSingleInstanceLock()) {
    app.on('second-instance', showWindow)

    app.whenReady().then(start)
} else {
    app.quit()
}
