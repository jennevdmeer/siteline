import { createHash } from 'node:crypto'
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { isNewer, readManifest, readNotes } from './manifest.js'

const MANIFEST_LIMIT = 65536
const NOTES_LIMIT = 65536
const SIGNATURE_LIMIT = 1024

async function hashFile(target) {
    const hash = createHash('sha512')

    for await (const chunk of createReadStream(target)) {
        hash.update(chunk)
    }

    return hash.digest('hex')
}

export function createUpdateService({ enabled, feedUrl, publicKey, currentVersion, dir, run, emit, skippedVersion = async () => '', skipVersion = async () => {}, fetch = globalThis.fetch }) {
    let state = { status: enabled ? 'idle' : 'off', version: null, message: null, notes: null, progress: null, skipped: false }
    let offered = null
    let ready = null
    let busy = false

    function set(next) {
        state = { version: null, message: null, notes: null, progress: null, skipped: false, ...next }
        emit('updates:state', state)
    }

    async function open(name) {
        let response

        try {
            response = await fetch(`${feedUrl}/${encodeURIComponent(name)}`, { cache: 'no-store' })
        } catch (error) {
            throw new Error('The update feed cannot be reached', { cause: error })
        }

        if (!response.ok || response.body === null) {
            throw new Error(`The update feed answered ${response.status} for ${name}`)
        }

        return response.body
    }

    async function read(name, limit) {
        const parts = []
        let size = 0

        for await (const chunk of await open(name)) {
            size += chunk.length

            if (size > limit) {
                throw new Error(`${name} on the update feed is too large`)
            }

            parts.push(chunk)
        }

        return Buffer.concat(parts)
    }

    async function notesOf(version) {
        try {
            const notes = readNotes(await read('notes.json', NOTES_LIMIT), await read('notes.json.sig', SIGNATURE_LIMIT), publicKey)

            return notes.version === version ? notes.notes : null
        } catch {
            return null
        }
    }

    async function fetchInstaller(manifest, progressed) {
        const target = path.join(dir, manifest.file)
        const hash = createHash('sha512')
        let size = 0
        let progress = 0

        await fs.rm(dir, { recursive: true, force: true })
        await fs.mkdir(dir, { recursive: true })

        const handle = await fs.open(target, 'wx')

        try {
            for await (const chunk of await open(manifest.file)) {
                size += chunk.length

                if (size > manifest.size) {
                    break
                }

                hash.update(chunk)
                await handle.write(chunk)

                const reached = Math.floor((size / manifest.size) * 100)

                if (reached !== progress) {
                    progress = reached
                    progressed(progress)
                }
            }
        } finally {
            await handle.close()
        }

        if (size !== manifest.size || hash.digest('hex') !== manifest.sha512) {
            await fs.rm(target, { force: true })

            throw new Error('The downloaded update is not the one that was signed')
        }

        return target
    }

    async function check({ manual = false } = {}) {
        if (!enabled || busy) {
            return state
        }

        busy = true

        try {
            set({ status: 'checking' })

            const manifest = readManifest(await read('latest.json', MANIFEST_LIMIT), await read('latest.json.sig', SIGNATURE_LIMIT), publicKey)

            if (!isNewer(manifest.version, currentVersion)) {
                offered = null
                set({ status: 'current' })
            } else if (ready !== null && ready.version === manifest.version) {
                set({ status: 'ready', version: ready.version, notes: ready.notes })
            } else {
                offered = { manifest, notes: await notesOf(manifest.version) }
                set({
                    status: 'available',
                    version: manifest.version,
                    notes: offered.notes,
                    skipped: !manual && (await skippedVersion()) === manifest.version,
                })
            }
        } catch (error) {
            set({ status: 'error', message: error.message })
        } finally {
            busy = false
        }

        return state
    }

    async function download() {
        if (offered === null || busy) {
            return state
        }

        const { manifest, notes } = offered
        const { version } = manifest

        busy = true

        try {
            set({ status: 'downloading', version, notes, progress: 0 })

            const installer = await fetchInstaller(manifest, (progress) => set({ status: 'downloading', version, notes, progress }))

            ready = { version, notes, sha512: manifest.sha512, path: installer }
            offered = null
            set({ status: 'ready', version, notes })
        } catch (error) {
            set({ status: 'error', message: error.message })
        } finally {
            busy = false
        }

        return state
    }

    async function skip() {
        if (state.status !== 'available') {
            return state
        }

        await skipVersion(state.version)
        set({ ...state, skipped: true })

        return state
    }

    async function install() {
        if (ready === null) {
            throw new Error('No update is ready to install')
        }

        const installer = ready.path
        const unchanged = await hashFile(installer).then((hash) => hash === ready.sha512, () => false)

        if (!unchanged) {
            ready = null
            set({ status: 'error', message: 'The downloaded update changed on disk. Check again to fetch it once more.' })

            throw new Error(state.message)
        }

        run(installer)
    }

    return { check, download, skip, install, state: () => state }
}
