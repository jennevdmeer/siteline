import { createHash } from 'node:crypto'
import { createJsonFile } from './jsonFile.js'

export const HOST_KEYS_VERSION = 1

export function describeKey(key) {
    const length = key.length >= 4 ? key.readUInt32BE(0) : 0
    const algorithm = length > 0 && length <= 64 && key.length >= 4 + length
        ? key.toString('ascii', 4, 4 + length)
        : 'unknown'
    const digest = createHash('sha256').update(key).digest('base64').replace(/=+$/, '')

    return { algorithm, fingerprint: `SHA256:${digest}` }
}

function address(host, port) {
    return `${host.toLowerCase()}:${port}`
}

export function createHostKeyStore({ filePath, io }) {
    const file = createJsonFile(filePath, {
        version: HOST_KEYS_VERSION,
        defaults: () => ({ keys: {} }),
        io,
    })

    async function check(host, port, key) {
        const data = await file.read()
        const stored = data.keys[address(host, port)]
        const received = describeKey(key)

        if (stored === undefined) {
            return { status: 'unknown', received }
        }

        if (stored.key === key.toString('base64')) {
            return { status: 'trusted', received }
        }

        return {
            status: 'changed',
            received,
            stored: { algorithm: stored.algorithm, fingerprint: stored.fingerprint },
        }
    }

    async function trust(host, port, key) {
        await file.update((draft) => {
            draft.keys[address(host, port)] = { ...describeKey(key), key: key.toString('base64') }
        })
    }

    async function forget(host, port) {
        await file.update((draft) => {
            delete draft.keys[address(host, port)]
        })
    }

    async function exportAll() {
        return (await file.read()).keys
    }

    async function importAll(keys) {
        await file.update((draft) => {
            for (const [name, entry] of Object.entries(keys)) {
                if (!Object.hasOwn(draft.keys, name)) {
                    draft.keys[name] = entry
                }
            }
        })
    }

    return { check, trust, forget, exportAll, importAll }
}
