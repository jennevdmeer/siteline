import { promises as fs } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createJsonFile } from '../../src/main/storage/jsonFile.js'
import { tempDir } from '../support/temp.js'

const options = { version: 2, defaults: () => ({ items: [] }) }

describe('json file', () => {
    it('returns the defaults when there is no file', async () => {
        const file = createJsonFile(path.join(await tempDir(), 'store.json'), options)

        expect(await file.read()).toEqual({ version: 2, items: [] })
    })

    it('writes an update and reads it back in a new instance', async () => {
        const target = path.join(await tempDir(), 'store.json')

        await createJsonFile(target, options).update((draft) => {
            draft.items.push('a')
        })

        expect(await createJsonFile(target, options).read()).toEqual({ version: 2, items: ['a'] })
    })

    it('keeps the previous file as a backup', async () => {
        const target = path.join(await tempDir(), 'store.json')
        const file = createJsonFile(target, options)

        await file.update((draft) => {
            draft.items.push('a')
        })
        await file.update((draft) => {
            draft.items.push('b')
        })

        expect(JSON.parse(await fs.readFile(`${target}.bak`, 'utf8')).items).toEqual(['a'])
    })

    it('restores the file when a write fails', async () => {
        const target = path.join(await tempDir(), 'store.json')

        await createJsonFile(target, options).update((draft) => {
            draft.items.push('a')
        })

        const failing = createJsonFile(target, {
            ...options,
            io: {
                ...fs,
                rename: async (from, to) => {
                    await fs.writeFile(to, 'broken', 'utf8')

                    throw new Error('disk full')
                },
            },
        })

        await expect(failing.update((draft) => {
            draft.items.push('b')
        })).rejects.toThrow('disk full')

        expect(JSON.parse(await fs.readFile(target, 'utf8')).items).toEqual(['a'])
        expect(await failing.read()).toEqual({ version: 2, items: ['a'] })
    })

    it('restores the file when it does not hold what was written', async () => {
        const target = path.join(await tempDir(), 'store.json')

        await createJsonFile(target, options).update((draft) => {
            draft.items.push('a')
        })

        const failing = createJsonFile(target, {
            ...options,
            io: {
                ...fs,
                rename: async (from, to) => {
                    await fs.writeFile(to, '{"version":2,"items":["x"]}', 'utf8')
                },
            },
        })

        await expect(failing.update((draft) => {
            draft.items.push('b')
        })).rejects.toThrow('does not hold what was written')

        expect(JSON.parse(await fs.readFile(target, 'utf8')).items).toEqual(['a'])
    })

    it('falls back to the backup when the file is damaged', async () => {
        const target = path.join(await tempDir(), 'store.json')
        const file = createJsonFile(target, options)

        await file.update((draft) => {
            draft.items.push('a')
        })
        await file.update((draft) => {
            draft.items.push('b')
        })
        await fs.writeFile(target, '{ not json', 'utf8')

        expect((await createJsonFile(target, options).read()).items).toEqual(['a'])
    })

    it('refuses a file from a newer version', async () => {
        const target = path.join(await tempDir(), 'store.json')

        await fs.writeFile(target, JSON.stringify({ version: 3, items: [] }), 'utf8')

        await expect(createJsonFile(target, options).read()).rejects.toThrow('newer version')
    })

    it('applies updates one after another', async () => {
        const file = createJsonFile(path.join(await tempDir(), 'store.json'), options)

        await Promise.all(['a', 'b', 'c'].map((item) => file.update((draft) => {
            draft.items.push(item)
        })))

        expect((await file.read()).items).toEqual(['a', 'b', 'c'])
    })
})
