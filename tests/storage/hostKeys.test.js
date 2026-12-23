import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createHostKeyStore, describeKey } from '../../src/main/storage/hostKeys.js'
import { tempDir } from '../support/temp.js'

function key(algorithm, body) {
    const name = Buffer.from(algorithm, 'ascii')
    const length = Buffer.alloc(4)

    length.writeUInt32BE(name.length, 0)

    return Buffer.concat([length, name, Buffer.from(body, 'utf8')])
}

async function createStore() {
    return createHostKeyStore({ filePath: path.join(await tempDir(), 'hostkeys.json') })
}

describe('host keys', () => {
    it('describes a key by algorithm and SHA256 fingerprint', () => {
        const described = describeKey(key('ssh-ed25519', 'first'))

        expect(described.algorithm).toBe('ssh-ed25519')
        expect(described.fingerprint).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/)
    })

    it('does not know a host before it is trusted', async () => {
        const store = await createStore()

        expect((await store.check('example.test', 22, key('ssh-ed25519', 'first'))).status).toBe('unknown')
    })

    it('trusts the stored key', async () => {
        const store = await createStore()

        await store.trust('example.test', 22, key('ssh-ed25519', 'first'))

        expect((await store.check('Example.TEST', 22, key('ssh-ed25519', 'first'))).status).toBe('trusted')
    })

    it('reports a changed key with both fingerprints', async () => {
        const store = await createStore()

        await store.trust('example.test', 22, key('ssh-ed25519', 'first'))

        const result = await store.check('example.test', 22, key('ssh-ed25519', 'second'))

        expect(result.status).toBe('changed')
        expect(result.stored.fingerprint).toBe(describeKey(key('ssh-ed25519', 'first')).fingerprint)
        expect(result.received.fingerprint).toBe(describeKey(key('ssh-ed25519', 'second')).fingerprint)
    })

    it('stores keys per host and port', async () => {
        const store = await createStore()

        await store.trust('example.test', 22, key('ssh-ed25519', 'first'))

        expect((await store.check('example.test', 2222, key('ssh-ed25519', 'first'))).status).toBe('unknown')
        expect((await store.check('other.test', 22, key('ssh-ed25519', 'first'))).status).toBe('unknown')
    })

    it('forgets a key', async () => {
        const store = await createStore()

        await store.trust('example.test', 22, key('ssh-ed25519', 'first'))
        await store.forget('example.test', 22)

        expect((await store.check('example.test', 22, key('ssh-ed25519', 'second'))).status).toBe('unknown')
    })

    it('keeps its own key when an import brings another for the same host', async () => {
        const store = await createStore()
        const other = await createStore()

        await store.trust('example.test', 22, key('ssh-ed25519', 'first'))
        await other.trust('example.test', 22, key('ssh-ed25519', 'second'))
        await other.trust('new.test', 22, key('ssh-ed25519', 'third'))
        await store.importAll(await other.exportAll())

        expect((await store.check('example.test', 22, key('ssh-ed25519', 'first'))).status).toBe('trusted')
        expect((await store.check('new.test', 22, key('ssh-ed25519', 'third'))).status).toBe('trusted')
    })
})
