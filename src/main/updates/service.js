import { createHash } from 'node:crypto'
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { isNewer, readManifest } from './manifest.js'

const MANIFEST_LIMIT = 65536
const SIGNATURE_LIMIT = 1024

async function hashFile(target) {
    const hash = createHash('sha512')

    for await (const chunk of createReadStream(target)) {
        hash.update(chunk)
    }

    return hash.digest('hex')
}

export function createUpdateService({ enabled, feedUrl, publicKey, currentVersion, dir, run, emit, fetch = globalThis.fetch }) {
    let state = { status: enabled ? 'idle' : 'off', version: null, message: null }
    let ready = null
    let busy = false

    function set(next) {
        state = { version: null, message: null, ...next }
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

    async function download(manifest) {
        const target = path.join(dir, manifest.file)
        const hash = createHash('sha512')
        let size = 0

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

    async function check() {
        if (!enabled || busy) {
            return state
        }

        busy = true

        try {
            set({ status: 'checking' })

            const manifest = readManifest(await read('latest.json', MANIFEST_LIMIT), await read('latest.json.sig', SIGNATURE_LIMIT), publicKey)

            if (!isNewer(manifest.version, currentVersion)) {
                set({ status: 'current' })
            } else if (ready !== null && ready.version === manifest.version) {
                set({ status: 'ready', version: manifest.version })
            } else {
                set({ status: 'downloading', version: manifest.version })
                ready = { version: manifest.version, sha512: manifest.sha512, path: await download(manifest) }
                set({ status: 'ready', version: manifest.version })
            }
        } catch (error) {
            set({ status: 'error', message: error.message })
        } finally {
            busy = false
        }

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

    return { check, install, state: () => state }
}
