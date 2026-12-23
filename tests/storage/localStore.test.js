import { promises as fs } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createLocalStore } from '../../src/main/storage/localStore.js'
import { fakeCipher, siteFields, tempDir } from '../support/temp.js'

async function createStore(cipher = fakeCipher) {
    const filePath = path.join(await tempDir(), 'sites.json')

    return { filePath, store: createLocalStore({ filePath, cipher }) }
}

describe('local store', () => {
    it('gives a new site an id and lists it', async () => {
        const { store } = await createStore()
        const saved = await store.save(siteFields())

        expect(saved.id).toMatch(/^[0-9a-f-]{36}$/)
        expect(await store.list()).toEqual([{ ...siteFields(), id: saved.id, hasPassword: false }])
    })

    it('updates a site by its id', async () => {
        const { store } = await createStore()
        const saved = await store.save(siteFields())

        await store.save({ ...siteFields({ name: 'Renamed' }), id: saved.id })

        expect((await store.list()).map((site) => site.name)).toEqual(['Renamed'])
    })

    it('keeps the password out of the site record and encrypted on disk', async () => {
        const { store, filePath } = await createStore()
        const saved = await store.save(siteFields())

        await store.setSecret(saved.id, 'hunter2')

        const onDisk = await fs.readFile(filePath, 'utf8')
        const site = await store.get(saved.id)

        expect(onDisk).not.toContain('hunter2')
        expect(site.hasPassword).toBe(true)
        expect(Object.values(site)).not.toContain('hunter2')
        expect(await store.getSecret(saved.id)).toBe('hunter2')
    })

    it('removes a password', async () => {
        const { store } = await createStore()
        const saved = await store.save(siteFields())

        await store.setSecret(saved.id, 'hunter2')
        await store.setSecret(saved.id, null)

        expect(await store.getSecret(saved.id)).toBeNull()
        expect((await store.get(saved.id)).hasPassword).toBe(false)
    })

    it('refuses to store a password without encryption', async () => {
        const { store } = await createStore({ ...fakeCipher, available: () => false })
        const saved = await store.save(siteFields())

        await expect(store.setSecret(saved.id, 'hunter2')).rejects.toThrow('no encryption')
        expect(await store.getSecret(saved.id)).toBeNull()
    })

    it('removes a site with its password', async () => {
        const { store, filePath } = await createStore()
        const saved = await store.save(siteFields())

        await store.setSecret(saved.id, 'hunter2')
        await store.remove(saved.id)

        expect(await store.list()).toEqual([])
        expect(JSON.parse(await fs.readFile(filePath, 'utf8')).secrets).toEqual({})
    })

    it('exports passwords in the clear and imports them encrypted', async () => {
        const source = await createStore()
        const target = await createStore()
        const saved = await source.store.save(siteFields())

        await source.store.setSecret(saved.id, 'hunter2')

        const exported = await source.store.exportAll()

        expect(exported.secrets).toEqual({ [saved.id]: 'hunter2' })

        await target.store.importAll(exported, { overwrite: false })

        expect(await target.store.getSecret(saved.id)).toBe('hunter2')
        expect(await fs.readFile(target.filePath, 'utf8')).not.toContain('hunter2')
    })

    it('keeps an existing site on import unless told to overwrite', async () => {
        const { store } = await createStore()
        const saved = await store.save(siteFields({ name: 'Mine' }))
        const incoming = { sites: [{ ...siteFields({ name: 'Theirs' }), id: saved.id }], secrets: { [saved.id]: 'theirs' } }

        await store.setSecret(saved.id, 'mine')

        expect(await store.importAll(incoming, { overwrite: false })).toEqual([])
        expect((await store.get(saved.id)).name).toBe('Mine')
        expect(await store.getSecret(saved.id)).toBe('mine')

        expect(await store.importAll(incoming, { overwrite: true })).toEqual([saved.id])
        expect((await store.get(saved.id)).name).toBe('Theirs')
        expect(await store.getSecret(saved.id)).toBe('theirs')
    })
})
