import { promises as fs } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRouter } from '../../src/main/ipc.js'
import { registerSites } from '../../src/main/sites/ipc.js'
import { createHostKeyStore } from '../../src/main/storage/hostKeys.js'
import { createLocalStore } from '../../src/main/storage/localStore.js'
import { createSettingsStore } from '../../src/main/storage/settings.js'
import { fakeCipher, siteFields, tempDir } from '../support/temp.js'

async function createApp({ exportPath, trusted = () => true } = {}) {
    const dataDir = await tempDir()
    const handlers = new Map()
    const disconnected = []
    const store = createLocalStore({ filePath: path.join(dataDir, 'sites.json'), cipher: fakeCipher })
    const hostKeys = createHostKeyStore({ filePath: path.join(dataDir, 'hostkeys.json') })
    const settings = createSettingsStore({ filePath: path.join(dataDir, 'settings.json') })
    const router = createRouter({
        ipcMain: { handle: (channel, handler) => handlers.set(channel, handler), on: () => {} },
        trusted,
    })

    registerSites({
        router,
        store,
        hostKeys,
        settings,
        connections: { disconnect: (id) => disconnected.push(id) },
        dialogs: { saveFile: async () => exportPath ?? null, openFile: async () => exportPath ?? null },
    })

    async function call(channel, payload) {
        const result = await handlers.get(channel)({}, payload)

        if (!result.ok) {
            throw new Error(result.message)
        }

        return result.value
    }

    return { call, store, hostKeys, settings, disconnected, dataDir }
}

describe('sites over IPC', () => {
    it('saves a site and never returns its password', async () => {
        const app = await createApp()
        const saved = await app.call('sites:save', { ...siteFields(), password: 'hunter2' })

        expect(saved.hasPassword).toBe(true)
        expect(JSON.stringify(saved)).not.toContain('hunter2')
        expect(JSON.stringify(await app.call('sites:list'))).not.toContain('hunter2')
        expect(await app.store.getSecret(saved.id)).toBe('hunter2')
    })

    it('keeps the stored password when the field is left blank', async () => {
        const app = await createApp()
        const saved = await app.call('sites:save', { ...siteFields(), password: 'hunter2' })

        await app.call('sites:save', { ...siteFields({ name: 'Renamed' }), id: saved.id, password: '' })
        await app.call('sites:save', { ...siteFields({ name: 'Renamed again' }), id: saved.id })

        expect(await app.store.getSecret(saved.id)).toBe('hunter2')
    })

    it('replaces and removes the stored password', async () => {
        const app = await createApp()
        const saved = await app.call('sites:save', { ...siteFields(), password: 'hunter2' })

        await app.call('sites:save', { ...siteFields(), id: saved.id, password: 'changed' })

        expect(await app.store.getSecret(saved.id)).toBe('changed')

        const cleared = await app.call('sites:save', { ...siteFields(), id: saved.id, removePassword: true })

        expect(cleared.hasPassword).toBe(false)
        expect(await app.store.getSecret(saved.id)).toBeNull()
    })

    it('copies the stored password of another site without returning it', async () => {
        const app = await createApp()
        const first = await app.call('sites:save', { ...siteFields(), password: 'hunter2' })
        const copy = await app.call('sites:save', { ...siteFields({ name: 'Example copy' }), passwordFrom: first.id })

        expect(copy.id).not.toBe(first.id)
        expect(copy.hasPassword).toBe(true)
        expect(JSON.stringify(copy)).not.toContain('hunter2')
        expect(await app.store.getSecret(copy.id)).toBe('hunter2')
    })

    it('normalises the code and trims the text fields', async () => {
        const app = await createApp()
        const saved = await app.call('sites:save', siteFields({ name: '  Example  ', code: 'exa', host: ' example.test ' }))

        expect(saved).toMatchObject({ name: 'Example', code: 'EXA', host: 'example.test' })
    })

    it.each([
        ['an unknown field', { ...siteFields(), admin: true }],
        ['a port out of range', siteFields({ port: 70000 })],
        ['a host with a user in it', siteFields({ host: 'root@example.test' })],
        ['an environment that is not an id', siteFields({ environment: 'Not an id!' })],
        ['a code that is too long', siteFields({ code: 'ABCD' })],
        ['an id that is not an id', { ...siteFields(), id: '../../etc' }],
    ])('refuses %s', async (label, payload) => {
        const app = await createApp()

        await expect(app.call('sites:save', { ...payload, password: 'hunter2' })).rejects.toThrow('This request is not valid')
        expect(await app.store.list()).toEqual([])
    })

    it('refuses a sender it does not trust', async () => {
        const app = await createApp({ trusted: () => false })

        await expect(app.call('sites:list')).rejects.toThrow('refused')
    })

    it('removes a site, its password and its connection', async () => {
        const app = await createApp()
        const saved = await app.call('sites:save', { ...siteFields(), password: 'hunter2' })

        await app.settings.rememberSite(saved.id)
        await app.call('sites:remove', { id: saved.id })

        expect(await app.store.list()).toEqual([])
        expect(await app.store.getSecret(saved.id)).toBeNull()
        expect(app.disconnected).toEqual([saved.id])
        expect((await app.settings.get()).recent).toEqual([])
    })

    it('exports to an encrypted file and imports it elsewhere', async () => {
        const exportPath = path.join(await tempDir(), 'sites.switchboard')
        const source = await createApp({ exportPath })
        const target = await createApp({ exportPath })
        const saved = await source.call('sites:save', { ...siteFields(), password: 'hunter2' })

        await source.hostKeys.trust('127.0.0.1', 22, Buffer.from('a host key'))

        expect(await source.call('sites:export', { passphrase: 'correct horse battery' })).toEqual({ name: 'sites.switchboard', count: 1 })
        expect(await fs.readFile(exportPath, 'utf8')).not.toContain('hunter2')

        const chosen = await target.call('sites:importChoose')

        await expect(target.call('sites:importOpen', { token: chosen.token, passphrase: 'wrong passphrase' })).rejects.toThrow('passphrase is wrong')
        expect(await target.call('sites:importOpen', { token: chosen.token, passphrase: 'correct horse battery' })).toEqual({ total: 1, existing: [] })
        expect(await target.call('sites:importApply', { token: chosen.token, overwrite: false })).toEqual({ count: 1 })

        expect(await target.store.getSecret(saved.id)).toBe('hunter2')
        expect((await target.store.get(saved.id)).name).toBe('Example')
        expect((await target.hostKeys.check('127.0.0.1', 22, Buffer.from('a host key'))).status).toBe('trusted')
        await expect(target.call('sites:importApply', { token: chosen.token, overwrite: false })).rejects.toThrow('Choose the export file again')
    })

    it('imports a site without the fields it does not know', async () => {
        const exportPath = path.join(await tempDir(), 'sites.switchboard')
        const source = await createApp({ exportPath })
        const target = await createApp({ exportPath })
        const saved = await source.store.save({ ...siteFields(), colour: 'teal' })

        await source.call('sites:export', { passphrase: 'correct horse battery' })

        const chosen = await target.call('sites:importChoose')

        await target.call('sites:importOpen', { token: chosen.token, passphrase: 'correct horse battery' })
        await target.call('sites:importApply', { token: chosen.token, overwrite: false })

        expect(await target.store.get(saved.id)).toEqual({ ...siteFields(), id: saved.id, hasPassword: false })
    })

    it('names the sites that already exist and overwrites them only when told to', async () => {
        const exportPath = path.join(await tempDir(), 'sites.switchboard')
        const app = await createApp({ exportPath })
        const saved = await app.call('sites:save', { ...siteFields({ name: 'Before' }), password: 'before' })

        await app.call('sites:export', { passphrase: 'correct horse battery' })
        await app.call('sites:save', { ...siteFields({ name: 'After' }), id: saved.id, password: 'after' })

        const first = await app.call('sites:importChoose')

        expect(await app.call('sites:importOpen', { token: first.token, passphrase: 'correct horse battery' })).toEqual({ total: 1, existing: ['Before'] })
        expect(await app.call('sites:importApply', { token: first.token, overwrite: false })).toEqual({ count: 0 })
        expect((await app.store.get(saved.id)).name).toBe('After')

        const second = await app.call('sites:importChoose')

        await app.call('sites:importOpen', { token: second.token, passphrase: 'correct horse battery' })
        await app.call('sites:importApply', { token: second.token, overwrite: true })

        expect((await app.store.get(saved.id)).name).toBe('Before')
        expect(await app.store.getSecret(saved.id)).toBe('before')
    })

    it('does nothing when the file dialog is cancelled', async () => {
        const app = await createApp()

        expect(await app.call('sites:export', { passphrase: 'correct horse battery' })).toBeNull()
        expect(await app.call('sites:importChoose')).toBeNull()
    })
})
