import { randomUUID } from 'node:crypto'
import { createJsonFile } from './jsonFile.js'

export const STORE_VERSION = 1

export function createLocalStore({ filePath, cipher, io }) {
    const file = createJsonFile(filePath, {
        version: STORE_VERSION,
        defaults: () => ({ sites: [], secrets: {} }),
        io,
    })

    function withFlags(site, secrets) {
        return { ...site, hasPassword: Object.hasOwn(secrets, site.id) }
    }

    async function seal(secret) {
        if (!(await cipher.available())) {
            throw new Error('This system has no encryption for stored passwords, so the password is not saved')
        }

        return cipher.encrypt(secret)
    }

    async function list() {
        const data = await file.read()

        return data.sites.map((site) => withFlags(site, data.secrets))
    }

    async function get(id) {
        const data = await file.read()
        const site = data.sites.find((candidate) => candidate.id === id)

        return site === undefined ? null : withFlags(site, data.secrets)
    }

    async function save(site) {
        const id = site.id ?? randomUUID()
        const record = { ...site, id }

        const data = await file.update((draft) => {
            const index = draft.sites.findIndex((candidate) => candidate.id === id)

            if (index === -1) {
                draft.sites.push(record)
            } else {
                draft.sites[index] = record
            }
        })

        return withFlags(record, data.secrets)
    }

    async function remove(id) {
        await file.update((draft) => {
            draft.sites = draft.sites.filter((candidate) => candidate.id !== id)
            delete draft.secrets[id]
        })
    }

    async function getSecret(id) {
        const data = await file.read()

        if (!Object.hasOwn(data.secrets, id)) {
            return null
        }

        return cipher.decrypt(data.secrets[id])
    }

    async function setSecret(id, secret) {
        const sealed = secret === null ? null : await seal(secret)

        await file.update((draft) => {
            if (sealed === null) {
                delete draft.secrets[id]
            } else {
                draft.secrets[id] = sealed
            }
        })
    }

    async function exportAll() {
        const data = await file.read()
        const secrets = {}

        for (const [id, sealed] of Object.entries(data.secrets)) {
            secrets[id] = await cipher.decrypt(sealed)
        }

        return { sites: data.sites, secrets }
    }

    async function importAll({ sites, secrets }, { overwrite }) {
        const sealed = {}

        for (const [id, secret] of Object.entries(secrets)) {
            sealed[id] = await seal(secret)
        }

        const imported = []

        await file.update((draft) => {
            for (const site of sites) {
                const index = draft.sites.findIndex((candidate) => candidate.id === site.id)

                if (index !== -1 && !overwrite) {
                    continue
                }

                if (index === -1) {
                    draft.sites.push(site)
                } else {
                    draft.sites[index] = site
                }

                if (Object.hasOwn(sealed, site.id)) {
                    draft.secrets[site.id] = sealed[site.id]
                } else {
                    delete draft.secrets[site.id]
                }

                imported.push(site.id)
            }
        })

        return imported
    }

    return { list, get, save, remove, getSecret, setSecret, exportAll, importAll }
}
