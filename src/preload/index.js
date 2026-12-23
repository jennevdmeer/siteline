import { contextBridge, ipcRenderer, webUtils } from 'electron'

/**
 * @typedef {object} Environment
 * @property {string} id
 * @property {string} name
 * @property {string} icon
 * @property {string} color
 * @property {string} text
 * @property {{ remove: boolean, overwrite: boolean, upload: boolean, paste: boolean }} confirm
 *
 * @typedef {'local' | 'remote'} Side
 * @typedef {'upload' | 'download'} Direction
 *
 * @typedef {object} Site
 * @property {string} id
 * @property {string} name
 * @property {string} code
 * @property {string} group
 * @property {string} environment
 * @property {string} host
 * @property {number} port
 * @property {string} username
 * @property {string} remoteDir
 * @property {string} localDir
 * @property {boolean} hasPassword
 *
 * @typedef {Omit<Site, 'id' | 'hasPassword'> & { id?: string, password?: string, removePassword?: boolean, passwordFrom?: string }} SiteInput
 *
 * @typedef {object} ConnectionState
 * @property {string} siteId
 * @property {'disconnected' | 'connecting' | 'connected'} state
 * @property {string | null} message
 * @property {boolean} idle
 *
 * @typedef {object} HostKey
 * @property {string} algorithm
 * @property {string} fingerprint
 *
 * @typedef {{ ok: true }
 *     | { ok: false, reason: 'password', message: string, hasPassword: boolean }
 *     | { ok: false, reason: 'hostkey-unknown', host: string, port: number, received: HostKey }
 *     | { ok: false, reason: 'hostkey-changed', host: string, port: number, received: HostKey, stored: HostKey }
 *     | { ok: false, reason: 'error', message: string }} ConnectResult
 *
 * @typedef {object} Entry
 * @property {string} name
 * @property {string} path
 * @property {'dir' | 'file' | 'link' | 'other'} type
 * @property {'dir' | 'file' | null} linkTo
 * @property {number} size
 * @property {number} mtime
 * @property {number} mode
 *
 * @typedef {object} Listing
 * @property {string} path
 * @property {string | null} parent
 * @property {Entry[]} entries
 *
 * @typedef {object} Document
 * @property {string} content
 * @property {'lf' | 'crlf'} eol
 * @property {number} size
 * @property {number} mtime
 * @property {number} offset
 *
 * @typedef {object} Transfer
 * @property {string} id
 * @property {string} siteId
 * @property {Direction} direction
 * @property {'file' | 'dir'} kind
 * @property {string} name
 * @property {string} source
 * @property {string} target
 * @property {number} size
 * @property {number} transferred
 * @property {'waiting' | 'running' | 'done' | 'failed'} state
 * @property {string | null} error
 *
 * @typedef {object} TransferPlan
 * @property {string} id
 * @property {number} files
 * @property {number} bytes
 * @property {{ path: string, proposed: string, reason: 'invalid' | 'case' }[]} problems
 * @property {number} problemCount
 *
 * @typedef {object} Settings
 * @property {string} theme
 * @property {string} terminalTheme
 * @property {boolean} sidebarCollapsed
 * @property {number} sidebarWidth
 * @property {boolean} autoConnect
 * @property {boolean} autoUpdate
 * @property {string} skippedUpdate
 * @property {'terminal' | 'files' | 'split'} defaultView
 * @property {boolean} rememberViews
 * @property {boolean} minimizeToTray
 * @property {boolean} closeToTray
 * @property {number} idleMinutes
 * @property {{ idle: boolean, transfer: boolean, connection: boolean }} flash
 * @property {boolean} skipHidden
 * @property {boolean} useIgnoreList
 * @property {string[]} ignoreList
 * @property {number} wholeFileLimit
 * @property {number} editLimit
 * @property {Environment[]} environments
 * @property {string} lastBrowseDir
 * @property {Record<string, { local?: string, remote?: string }>} lastDirs
 * @property {Record<string, { view: 'terminal' | 'files' | 'split', ratio: number }>} views
 * @property {Record<string, true>} syncBrowsing
 * @property {string[]} recent
 *
 * @typedef {object} UpdateState
 * @property {'off' | 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'error'} status
 * @property {string | null} version
 * @property {string | null} message
 * @property {string | null} notes
 * @property {number | null} progress
 * @property {boolean} skipped
 *
 * @typedef {object} Events
 * @property {UpdateState} updates:state
 * @property {ConnectionState} connections:state
 * @property {{ siteId: string, minutes: number }} connections:idle
 * @property {{ siteId: string, data: Uint8Array }} terminal:data
 * @property {{ siteId: string }} terminal:exit
 * @property {Transfer[]} transfers:update
 * @property {{ siteId: string }} app:openSite
 */

const EVENTS = ['connections:state', 'connections:idle', 'terminal:data', 'terminal:exit', 'transfers:update', 'app:openSite', 'updates:state']

function call(channel) {
    return async (payload) => {
        const result = await ipcRenderer.invoke(channel, payload)

        if (!result.ok) {
            throw new Error(result.message)
        }

        return result.value
    }
}

function send(channel) {
    return (payload) => ipcRenderer.send(channel, payload)
}

const api = {
    app: {
        /** @type {() => Promise<{ platform: string, home: string, version: string }>} */
        info: call('app:info'),
        /** @type {(input: { url: string }) => Promise<void>} */
        openExternal: call('app:openExternal'),
        /** @type {(input: { color: string, symbolColor: string }) => Promise<void>} */
        titleBar: call('app:titleBar'),
        /** @type {() => Promise<string>} */
        clipboardRead: call('app:clipboardRead'),
        /** @type {(input: { text: string }) => Promise<void>} */
        clipboardWrite: call('app:clipboardWrite'),
        /** @type {(input: { current?: string }) => Promise<string | null>} */
        chooseDirectory: call('app:chooseDirectory'),
        /** @type {() => Promise<void>} */
        quit: call('app:quit'),
    },
    settings: {
        /** @type {() => Promise<Settings>} */
        get: call('settings:get'),
        /** @type {(input: Partial<Settings>) => Promise<Settings>} */
        patch: call('settings:patch'),
        /** @type {(input: { siteId: string, view: 'terminal' | 'files' | 'split', ratio: number }) => Promise<Settings>} */
        rememberView: call('settings:rememberView'),
        /** @type {(input: { siteId: string, on: boolean }) => Promise<Settings>} */
        rememberSync: call('settings:rememberSync'),
    },
    themes: {
        /** @type {() => Promise<{ themes: { id: string, name: string, extends: 'light' | 'dark', colors: Record<string, string> }[], errors: string[] }>} */
        list: call('themes:list'),
        /** @type {() => Promise<void>} */
        openFolder: call('themes:openFolder'),
    },
    updates: {
        /** @type {() => Promise<UpdateState>} */
        state: call('updates:state'),
        /** @type {() => Promise<UpdateState>} */
        check: call('updates:check'),
        /** @type {() => Promise<UpdateState>} */
        download: call('updates:download'),
        /** @type {() => Promise<UpdateState>} */
        skip: call('updates:skip'),
        /** @type {() => Promise<void>} */
        install: call('updates:install'),
    },
    sites: {
        /** @type {() => Promise<Site[]>} */
        list: call('sites:list'),
        /** @type {(input: SiteInput) => Promise<Site>} */
        save: call('sites:save'),
        /** @type {(input: { id: string }) => Promise<void>} */
        remove: call('sites:remove'),
        /** @type {(input: { passphrase: string }) => Promise<{ name: string, count: number } | null>} */
        exportFile: call('sites:export'),
        /** @type {() => Promise<{ token: string, name: string } | null>} */
        importChoose: call('sites:importChoose'),
        /** @type {(input: { token: string, passphrase: string }) => Promise<{ total: number, existing: string[] }>} */
        importOpen: call('sites:importOpen'),
        /** @type {(input: { token: string, overwrite: boolean }) => Promise<{ count: number }>} */
        importApply: call('sites:importApply'),
        /** @type {() => Promise<void>} */
        importCancel: call('sites:importCancel'),
    },
    connections: {
        /** @type {() => Promise<ConnectionState[]>} */
        states: call('connections:states'),
        /** @type {(input: { siteId: string, password?: string, save?: boolean }) => Promise<ConnectResult>} */
        connect: call('connections:connect'),
        /** @type {(input: { siteId: string }) => Promise<void>} */
        disconnect: call('connections:disconnect'),
        /** @type {(input: { siteId: string, fingerprint: string }) => Promise<void>} */
        trustHostKey: call('connections:trustHostKey'),
        /** @type {(input: { siteId?: string, host: string, port: number, username: string, password?: string }) => Promise<ConnectResult>} */
        test: call('connections:test'),
        /** @type {(input: { host: string, port: number, fingerprint: string }) => Promise<void>} */
        trustTestedKey: call('connections:trustTestedKey'),
        /** @type {(input: { siteId: string }) => Promise<void>} */
        forgetHostKey: call('connections:forgetHostKey'),
    },
    terminal: {
        /** @type {(input: { siteId: string, cols: number, rows: number }) => Promise<{ opened: boolean }>} */
        open: call('terminal:open'),
        /** @type {(input: { siteId: string, data: string }) => void} */
        write: send('terminal:write'),
        /** @type {(input: { siteId: string, cols: number, rows: number }) => void} */
        resize: send('terminal:resize'),
    },
    files: {
        /** @type {(input: { siteId: string, side: Side, path: string | null }) => Promise<Listing>} */
        list: call('files:list'),
        /** @type {(input: { siteId: string, side: Side, path: string, name: string }) => Promise<void>} */
        rename: call('files:rename'),
        /** @type {(input: { siteId: string, side: Side, paths: string[], dir: string }) => Promise<void>} */
        move: call('files:move'),
        /** @type {(input: { siteId: string, side: Side, paths: string[] }) => Promise<void>} */
        remove: call('files:remove'),
        /** @type {(input: { siteId: string, side: Side, dir: string, name: string }) => Promise<void>} */
        makeDir: call('files:makeDir'),
        /** @type {(input: { siteId: string, side: Side, dir: string, name: string }) => Promise<void>} */
        makeFile: call('files:makeFile'),
        /** @type {(input: { siteId: string, path: string, mode: number }) => Promise<void>} */
        chmod: call('files:chmod'),
        /** @type {(input: { paths: string[] }) => Promise<Entry['type'][]>} */
        kinds: call('files:kinds'),
        /** @type {(input: { siteId: string, side: Side, path: string, mode: 'view' | 'edit' }) => Promise<Document>} */
        open: call('files:open'),
        /** @type {(input: { siteId: string, side: Side, path: string, before: number }) => Promise<{ content: string, offset: number }>} */
        readEarlier: call('files:readEarlier'),
        /** @type {(input: { siteId: string, side: Side, path: string, content: string, eol: 'lf' | 'crlf', mtime: number, size: number, overwrite: boolean }) => Promise<{ saved: false } | { saved: true, size: number, mtime: number }>} */
        save: call('files:save'),
        /** @type {(file: File) => string} */
        pathForFile: (file) => webUtils.getPathForFile(file),
    },
    transfers: {
        /** @type {() => Promise<Transfer[]>} */
        list: call('transfers:list'),
        /** @type {(input: { siteId: string, direction: Direction, sources: string[], targetDir: string, skipHidden: boolean, useIgnoreList: boolean }) => Promise<TransferPlan>} */
        plan: call('transfers:plan'),
        /** @type {(input: { id: string, names: 'rename' | 'skip' }) => Promise<{ count: number, existingCount: number, existing: string[] }>} */
        check: call('transfers:check'),
        /** @type {(input: { id: string, existing: 'overwrite' | 'skip' }) => Promise<{ count: number }>} */
        commit: call('transfers:commit'),
        /** @type {(input: { id: string }) => Promise<void>} */
        cancel: call('transfers:cancel'),
        /** @type {(input: { ids?: string[] }) => Promise<void>} */
        requeue: call('transfers:requeue'),
        /** @type {(input: { ids?: string[] }) => Promise<void>} */
        remove: call('transfers:remove'),
        /** @type {() => Promise<void>} */
        clearDone: call('transfers:clearDone'),
    },
    /**
     * @template {keyof Events} Name
     * @param {Name} name
     * @param {(payload: Events[Name]) => void} listener
     * @returns {() => void}
     */
    on(name, listener) {
        if (!EVENTS.includes(name)) {
            throw new Error(`Unknown event ${name}`)
        }

        const wrapped = (event, payload) => listener(payload)

        ipcRenderer.on(name, wrapped)

        return () => ipcRenderer.removeListener(name, wrapped)
    },
}

contextBridge.exposeInMainWorld('api', api)

/** @typedef {typeof api} Api */
