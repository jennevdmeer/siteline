import { promises as nodeFs } from 'node:fs'
import path from 'node:path'

export function createJsonFile(filePath, { version, defaults, io = nodeFs }) {
    const backupPath = `${filePath}.bak`
    const tempPath = `${filePath}.tmp`
    let cache = null
    let queue = Promise.resolve()

    async function exists(target) {
        try {
            await io.access(target)

            return true
        } catch {
            return false
        }
    }

    async function parse(target) {
        const data = JSON.parse(await io.readFile(target, 'utf8'))

        if (typeof data !== 'object' || data === null || typeof data.version !== 'number') {
            throw new Error(`${path.basename(target)} is not a store file`)
        }

        if (data.version > version) {
            throw new Error(`${path.basename(target)} is written by a newer version of the app`)
        }

        return { ...defaults(), ...data }
    }

    async function load() {
        if (!(await exists(filePath))) {
            if (await exists(backupPath)) {
                return parse(backupPath)
            }

            return { version, ...defaults() }
        }

        try {
            return await parse(filePath)
        } catch (error) {
            if (await exists(backupPath)) {
                return parse(backupPath)
            }

            throw error
        }
    }

    async function current() {
        if (cache === null) {
            cache = await load()
        }

        return cache
    }

    async function persist(data) {
        const next = { ...data, version }
        const serialized = JSON.stringify(next, null, 4)
        const hadFile = await exists(filePath)

        await io.mkdir(path.dirname(filePath), { recursive: true })

        if (hadFile) {
            await io.copyFile(filePath, backupPath)
        }

        try {
            await io.writeFile(tempPath, serialized, 'utf8')
            await io.rename(tempPath, filePath)

            if ((await io.readFile(filePath, 'utf8')) !== serialized) {
                throw new Error(`${path.basename(filePath)} does not hold what was written`)
            }
        } catch (error) {
            if (hadFile) {
                await io.copyFile(backupPath, filePath)
            } else {
                await io.rm(filePath, { force: true })
            }

            await io.rm(tempPath, { force: true })

            throw error
        }

        cache = next
    }

    async function read() {
        await queue

        return structuredClone(await current())
    }

    function update(change) {
        const result = queue.then(async () => {
            const draft = structuredClone(await current())
            const next = (await change(draft)) ?? draft

            await persist(next)

            return structuredClone(cache)
        })

        queue = result.catch(() => {})

        return result
    }

    return { read, update }
}
