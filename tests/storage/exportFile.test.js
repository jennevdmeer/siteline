import { describe, expect, it } from 'vitest'
import { decryptExport, encryptExport, ExportError } from '../../src/main/storage/exportFile.js'

const payload = {
    sites: [{ id: 'a', name: 'Example' }],
    secrets: { a: 'hunter2' },
    hostKeys: {},
}

describe('export file', () => {
    it('round trips with the right passphrase', async () => {
        const text = await encryptExport(payload, 'correct horse battery')

        expect(await decryptExport(text, 'correct horse battery')).toEqual(payload)
    })

    it('holds nothing readable', async () => {
        const text = await encryptExport(payload, 'correct horse battery')

        expect(text).not.toContain('hunter2')
        expect(text).not.toContain('Example')
    })

    it('uses a new salt and nonce every time', async () => {
        const first = JSON.parse(await encryptExport(payload, 'correct horse battery'))
        const second = JSON.parse(await encryptExport(payload, 'correct horse battery'))

        expect(first.kdf.salt).not.toBe(second.kdf.salt)
        expect(first.iv).not.toBe(second.iv)
        expect(first.data).not.toBe(second.data)
    })

    it('refuses a wrong passphrase', async () => {
        const text = await encryptExport(payload, 'correct horse battery')

        await expect(decryptExport(text, 'wrong horse battery')).rejects.toThrow(ExportError)
    })

    it('refuses tampered data', async () => {
        const file = JSON.parse(await encryptExport(payload, 'correct horse battery'))
        const data = Buffer.from(file.data, 'base64')

        data[0] ^= 1
        file.data = data.toString('base64')

        await expect(decryptExport(JSON.stringify(file), 'correct horse battery')).rejects.toThrow('damaged')
    })

    it('refuses a tampered header', async () => {
        const file = JSON.parse(await encryptExport(payload, 'correct horse battery'))

        file.version = 0

        await expect(decryptExport(JSON.stringify(file), 'correct horse battery')).rejects.toThrow('damaged')
    })

    it('refuses a file that is not an export', async () => {
        await expect(decryptExport('{"hello":"world"}', 'correct horse battery')).rejects.toThrow('not a Switchboard export')
        await expect(decryptExport('not json', 'correct horse battery')).rejects.toThrow('not a Switchboard export')
    })

    it('refuses a file from a newer version', async () => {
        const file = JSON.parse(await encryptExport(payload, 'correct horse battery'))

        file.version = 99

        await expect(decryptExport(JSON.stringify(file), 'correct horse battery')).rejects.toThrow('newer version')
    })

    it('refuses key derivation settings outside the limits', async () => {
        const file = JSON.parse(await encryptExport(payload, 'correct horse battery'))

        file.kdf.N = 2 ** 30

        await expect(decryptExport(JSON.stringify(file), 'correct horse battery')).rejects.toThrow('damaged')
    })
})
