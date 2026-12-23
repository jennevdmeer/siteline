import { EventEmitter } from 'node:events'
import ssh2 from 'ssh2'

const { Client } = ssh2

const KEEPALIVE_INTERVAL = 15000
const KEEPALIVE_MISSES = 3
const READY_TIMEOUT = 20000
const IDLE_CHECK_INTERVAL = 30000

export function createConnectionManager({ store, hostKeys, settings, createClient = () => new Client() }) {
    const events = new EventEmitter()
    const connections = new Map()
    const states = new Map()
    const pendingKeys = new Map()

    function setState(siteId, state, message = null) {
        states.set(siteId, { siteId, state, message, idle: false })
        events.emit('state', states.get(siteId))
    }

    function stateOf(siteId) {
        return states.get(siteId) ?? { siteId, state: 'disconnected', message: null, idle: false }
    }

    function attempt(site, secret) {
        return new Promise((resolve) => {
            const client = createClient()
            let verdict = null

            client.on('ready', () => resolve({ client, verdict, error: null }))
            client.on('error', (error) => resolve({ client, verdict, error }))
            client.on('close', () => resolve({ client, verdict, error: new Error('The server closed the connection') }))
            client.on('keyboard-interactive', (name, instructions, language, prompts, finish) => {
                finish(prompts.map(() => secret))
            })

            client.connect({
                host: site.host,
                port: site.port,
                username: site.username,
                password: secret,
                tryKeyboard: true,
                keepaliveInterval: KEEPALIVE_INTERVAL,
                keepaliveCountMax: KEEPALIVE_MISSES,
                readyTimeout: READY_TIMEOUT,
                hostVerifier: (key, verify) => {
                    hostKeys.check(site.host, site.port, key).then((result) => {
                        verdict = { ...result, key }
                        verify(result.status === 'trusted')
                    }, () => verify(false))
                },
            })
        })
    }

    function register(site, client) {
        const connection = { client, sftp: null, lastActivity: Date.now(), idle: false, closing: false }

        connections.set(site.id, connection)

        client.removeAllListeners('error')
        client.on('error', (error) => {
            connection.message = error.message
        })
        client.on('close', () => {
            if (connections.get(site.id) !== connection) {
                return
            }

            connections.delete(site.id)
            setState(site.id, 'disconnected', connection.closing ? null : (connection.message ?? 'The connection was lost'))
            events.emit('closed', { siteId: site.id, expected: connection.closing })
        })
    }

    async function connect(siteId, { password, save } = {}) {
        const site = await store.get(siteId)

        if (site === null) {
            throw new Error('This site does not exist')
        }

        if (connections.has(siteId) || stateOf(siteId).state === 'connecting') {
            return { ok: true }
        }

        const secret = password ?? await store.getSecret(siteId)

        if (secret === null) {
            return { ok: false, reason: 'password', message: 'No password is stored for this site.', hasPassword: false }
        }

        setState(siteId, 'connecting')

        const { client, verdict, error } = await attempt(site, secret)

        if (error === null) {
            register(site, client)

            if (password !== undefined) {
                await store.setSecret(siteId, save === true ? password : null)
            }

            await settings.rememberSite(siteId)
            setState(siteId, 'connected')

            return { ok: true }
        }

        client.end()

        const failed = failure(siteId, site, verdict, error)

        setState(siteId, 'disconnected', failed.reason === 'error' ? failed.message : null)

        return failed.reason === 'password' ? { ...failed, hasPassword: site.hasPassword } : failed
    }

    function failure(pendingKey, target, verdict, error) {
        if (verdict !== null && verdict.status === 'unknown') {
            pendingKeys.set(pendingKey, { host: target.host, port: target.port, key: verdict.key, fingerprint: verdict.received.fingerprint })

            return { ok: false, reason: 'hostkey-unknown', host: target.host, port: target.port, received: verdict.received }
        }

        if (verdict !== null && verdict.status === 'changed') {
            return {
                ok: false,
                reason: 'hostkey-changed',
                host: target.host,
                port: target.port,
                received: verdict.received,
                stored: verdict.stored,
            }
        }

        if (error.level === 'client-authentication') {
            return { ok: false, reason: 'password', message: error.message }
        }

        return { ok: false, reason: 'error', message: error.message }
    }

    function testKey(host, port) {
        return `test:${host.toLowerCase()}:${port}`
    }

    async function test({ siteId, host, port, username, password }) {
        const secret = password ?? (siteId === undefined ? null : await store.getSecret(siteId))

        if (secret === null) {
            return { ok: false, reason: 'password', message: 'Type a password to test the connection.' }
        }

        const target = { host, port, username }
        const { client, verdict, error } = await attempt(target, secret)

        client.end()

        return error === null ? { ok: true } : failure(testKey(host, port), target, verdict, error)
    }

    async function trustHostKey(pendingKey, fingerprint) {
        const pending = pendingKeys.get(pendingKey)

        if (pending === undefined || pending.fingerprint !== fingerprint) {
            throw new Error('This host key is not the one that was shown')
        }

        pendingKeys.delete(pendingKey)
        await hostKeys.trust(pending.host, pending.port, pending.key)
    }

    function trustTestedKey(host, port, fingerprint) {
        return trustHostKey(testKey(host, port), fingerprint)
    }

    async function forgetHostKey(siteId) {
        const site = await store.get(siteId)

        if (site === null) {
            throw new Error('This site does not exist')
        }

        await hostKeys.forget(site.host, site.port)
    }

    function disconnect(siteId) {
        const connection = connections.get(siteId)

        if (connection !== undefined) {
            connection.closing = true
            connection.client.end()
        }
    }

    function disconnectAll() {
        for (const siteId of connections.keys()) {
            disconnect(siteId)
        }
    }

    function get(siteId) {
        const connection = connections.get(siteId)

        if (connection === undefined) {
            throw new Error('This site is not connected')
        }

        return connection
    }

    function isConnected(siteId) {
        return connections.has(siteId)
    }

    function client(siteId) {
        return get(siteId).client
    }

    function sftp(siteId) {
        const connection = get(siteId)

        if (connection.sftp === null) {
            connection.sftp = new Promise((resolve, reject) => {
                connection.client.sftp((error, session) => {
                    if (error) {
                        connection.sftp = null
                        reject(error)
                    } else {
                        resolve(session)
                    }
                })
            })
        }

        return connection.sftp
    }

    function touch(siteId) {
        const connection = connections.get(siteId)

        if (connection === undefined) {
            return
        }

        connection.lastActivity = Date.now()

        if (connection.idle) {
            connection.idle = false
            states.set(siteId, { ...stateOf(siteId), idle: false })
            events.emit('state', states.get(siteId))
        }
    }

    async function checkIdle() {
        const { idleMinutes } = await settings.get()

        if (idleMinutes <= 0) {
            return
        }

        for (const [siteId, connection] of connections) {
            if (!connection.idle && Date.now() - connection.lastActivity > idleMinutes * 60000) {
                connection.idle = true
                states.set(siteId, { ...stateOf(siteId), idle: true })
                events.emit('state', states.get(siteId))
                events.emit('idle', { siteId, minutes: idleMinutes })
            }
        }
    }

    const idleTimer = setInterval(() => {
        checkIdle().catch(() => {})
    }, IDLE_CHECK_INTERVAL)

    idleTimer.unref()

    return {
        events,
        connect,
        disconnect,
        disconnectAll,
        test,
        trustHostKey,
        trustTestedKey,
        forgetHostKey,
        isConnected,
        client,
        sftp,
        touch,
        checkIdle,
        states: () => [...states.values()],
    }
}
