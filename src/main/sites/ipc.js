import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import * as v from 'valibot'
import { Host, Id, None, Path, Port, Secret, Username } from '../ipc.js'
import { decryptExport, encryptExport } from '../storage/exportFile.js'

const Text = v.pipe(v.string(), v.trim(), v.maxLength(100))

const SiteFields = {
    name: v.pipe(Text, v.minLength(1)),
    code: v.pipe(v.string(), v.trim(), v.toUpperCase(), v.regex(/^[A-Z0-9]{1,3}$/)),
    group: Text,
    environment: v.pipe(v.string(), v.regex(/^[a-z0-9-]{0,40}$/)),
    host: Host,
    port: Port,
    username: Username,
    remoteDir: Path,
    localDir: Path,
}

const SaveSite = v.strictObject({
    ...SiteFields,
    id: v.optional(Id),
    password: v.optional(v.pipe(v.string(), v.maxLength(1024))),
    removePassword: v.optional(v.boolean()),
    passwordFrom: v.optional(Id),
})

const ExportPayload = v.object({
    sites: v.array(v.object({ ...SiteFields, id: Id })),
    secrets: v.record(Id, v.string()),
    hostKeys: v.record(v.string(), v.strictObject({
        algorithm: v.string(),
        fingerprint: v.string(),
        key: v.string(),
    })),
})

const FILTERS = [{ name: 'Switchboard export', extensions: ['switchboard'] }]

export function registerSites({ router, store, hostKeys, settings, connections, dialogs, changed = () => {} }) {
    const chosen = new Map()
    const opened = new Map()

    router.handle('sites:list', None, () => store.list())

    router.handle('sites:save', SaveSite, async ({ password, removePassword, passwordFrom, ...fields }) => {
        const saved = await store.save(fields)

        if (removePassword === true) {
            await store.setSecret(saved.id, null)
        } else if (password !== undefined && password !== '') {
            await store.setSecret(saved.id, password)
        } else if (passwordFrom !== undefined) {
            const copied = await store.getSecret(passwordFrom)

            if (copied !== null) {
                await store.setSecret(saved.id, copied)
            }
        }

        changed()

        return store.get(saved.id)
    })

    router.handle('sites:remove', v.strictObject({ id: Id }), async ({ id }) => {
        connections.disconnect(id)
        await store.remove(id)
        await settings.forgetSite(id)
        changed()
    })

    router.handle('sites:export', v.strictObject({ passphrase: Secret }), async ({ passphrase }) => {
        const target = await dialogs.saveFile({ defaultPath: 'sites.switchboard', filters: FILTERS })

        if (target === null) {
            return null
        }

        const payload = { ...(await store.exportAll()), hostKeys: await hostKeys.exportAll() }

        await fs.writeFile(target, await encryptExport(payload, passphrase), 'utf8')

        return { name: path.basename(target), count: payload.sites.length }
    })

    router.handle('sites:importChoose', None, async () => {
        const source = await dialogs.openFile({ filters: FILTERS })

        if (source === null) {
            return null
        }

        const token = randomUUID()

        chosen.clear()
        opened.clear()
        chosen.set(token, await fs.readFile(source, 'utf8'))

        return { token, name: path.basename(source) }
    })

    router.handle('sites:importOpen', v.strictObject({ token: Id, passphrase: Secret }), async ({ token, passphrase }) => {
        const text = chosen.get(token)

        if (text === undefined) {
            throw new Error('Choose the export file again')
        }

        const parsed = v.safeParse(ExportPayload, await decryptExport(text, passphrase))

        if (!parsed.success) {
            throw new Error('This export file holds data this version does not understand')
        }

        const known = new Set((await store.list()).map((site) => site.id))

        opened.set(token, parsed.output)

        return {
            total: parsed.output.sites.length,
            existing: parsed.output.sites.filter((site) => known.has(site.id)).map((site) => site.name),
        }
    })

    router.handle('sites:importApply', v.strictObject({ token: Id, overwrite: v.boolean() }), async ({ token, overwrite }) => {
        const payload = opened.get(token)

        if (payload === undefined) {
            throw new Error('Choose the export file again')
        }

        chosen.clear()
        opened.clear()

        const imported = await store.importAll(payload, { overwrite })

        await hostKeys.importAll(payload.hostKeys)
        changed()

        return { count: imported.length }
    })

    router.handle('sites:importCancel', None, () => {
        chosen.clear()
        opened.clear()
    })
}
