import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach } from 'vitest'

const created = []

afterEach(async () => {
    for (const dir of created.splice(0)) {
        await fs.rm(dir, { recursive: true, force: true })
    }
})

export async function tempDir() {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'switchboard-test-'))

    created.push(dir)

    return dir
}

export const fakeCipher = {
    available: () => true,
    encrypt: (text) => Buffer.from(`sealed:${text}`, 'utf8').toString('base64'),
    decrypt: (sealed) => Buffer.from(sealed, 'base64').toString('utf8').replace(/^sealed:/, ''),
}

export function siteFields(overrides = {}) {
    return {
        name: 'Example',
        code: 'EXA',
        group: '',
        environment: '',
        host: '127.0.0.1',
        port: 22,
        username: 'tester',
        remoteDir: '',
        localDir: '',
        ...overrides,
    }
}
