import { createJsonFile } from './jsonFile.js'

export const SETTINGS_VERSION = 1
export const RECENT_LIMIT = 8

export function defaultSettings() {
    return {
        theme: 'system',
        terminalTheme: '',
        sidebarCollapsed: false,
        sidebarWidth: 224,
        autoConnect: true,
        autoUpdate: true,
        defaultView: 'terminal',
        rememberViews: true,
        minimizeToTray: false,
        closeToTray: false,
        window: { width: 1280, height: 800, x: null, y: null, maximized: false },
        idleMinutes: 30,
        flash: { idle: true, transfer: true, connection: true },
        skipHidden: true,
        useIgnoreList: true,
        ignoreList: ['Thumbs.db', 'desktop.ini', '.DS_Store', '._*'],
        environments: [
            {
                id: 'live',
                name: 'Live',
                icon: 'triangle-exclamation',
                color: '#dc2626',
                text: '#ffffff',
                confirm: { remove: true, overwrite: true, upload: true, paste: true },
            },
            {
                id: 'test',
                name: 'Test',
                icon: 'flask',
                color: '#059669',
                text: '#ffffff',
                confirm: { remove: false, overwrite: false, upload: false, paste: false },
            },
        ],
        lastBrowseDir: '',
        lastDirs: {},
        views: {},
        recent: [],
    }
}

export function createSettingsStore({ filePath, io }) {
    const file = createJsonFile(filePath, {
        version: SETTINGS_VERSION,
        defaults: defaultSettings,
        io,
    })

    function get() {
        return file.read()
    }

    function patch(values) {
        return file.update((draft) => {
            Object.assign(draft, values)
        })
    }

    function rememberDir(siteId, side, dir) {
        return file.update((draft) => {
            draft.lastDirs[siteId] = { ...draft.lastDirs[siteId], [side]: dir }
        })
    }

    function rememberView(siteId, view) {
        return file.update((draft) => {
            draft.views[siteId] = view
        })
    }

    function rememberSite(siteId) {
        return file.update((draft) => {
            draft.recent = [siteId, ...draft.recent.filter((id) => id !== siteId)].slice(0, RECENT_LIMIT)
        })
    }

    function forgetSite(siteId) {
        return file.update((draft) => {
            delete draft.lastDirs[siteId]
            delete draft.views[siteId]
            draft.recent = draft.recent.filter((id) => id !== siteId)
        })
    }

    return { get, patch, rememberDir, rememberView, rememberSite, forgetSite }
}
