import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatNotes, NOTES_LENGTH } from '../../build/releaseNotes.mjs'
import { isNewer, MAX_NOTES_LENGTH, readManifest, readNotes } from '../../src/main/updates/manifest.js'
import { createUpdateService } from '../../src/main/updates/service.js'
import { tempDir } from '../support/temp.js'

const FEED = 'https://feed.test/siteline'
const INSTALLER = Buffer.from('this stands in for the installer')

function keys() {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519')

    return { privateKey, publicKey: publicKey.export({ type: 'spki', format: 'pem' }) }
}

function release(privateKey, overrides = {}) {
    const manifest = Buffer.from(JSON.stringify({
        version: '1.2.0',
        file: 'Siteline-Setup-1.2.0.exe',
        size: INSTALLER.length,
        sha512: createHash('sha512').update(INSTALLER).digest('hex'),
        ...overrides,
    }), 'utf8')

    return { manifest, signature: Buffer.from(sign(null, manifest, privateKey).toString('base64'), 'utf8') }
}

function releaseNotes(privateKey, overrides = {}) {
    const notes = Buffer.from(JSON.stringify({ version: '1.2.0', notes: 'Faster folder scans\n- Reads five folders at a time', ...overrides }), 'utf8')

    return { 'notes.json': notes, 'notes.json.sig': Buffer.from(sign(null, notes, privateKey).toString('base64'), 'utf8') }
}

function feed(files) {
    return async (url) => {
        const name = decodeURIComponent(url.slice(FEED.length + 1))

        return Object.hasOwn(files, name) ? new Response(files[name]) : new Response('', { status: 404 })
    }
}

async function createService({ files, publicKey, currentVersion = '1.0.0', enabled = true, skipped = '' }) {
    const dir = path.join(await tempDir(), 'updates')
    const states = []
    const ran = []
    const memory = { skipped }
    const service = createUpdateService({
        enabled,
        feedUrl: FEED,
        publicKey,
        currentVersion,
        dir,
        run: (installer) => ran.push(installer),
        emit: (channel, state) => states.push(state.status),
        skippedVersion: async () => memory.skipped,
        skipVersion: async (version) => {
            memory.skipped = version
        },
        fetch: feed(files),
    })

    return { service, states, ran, dir, memory }
}

describe('update manifest', () => {
    it('reads a manifest signed with the release key', () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)

        expect(readManifest(manifest, signature, publicKey).version).toBe('1.2.0')
    })

    it('refuses a manifest that was changed after signing', () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const changed = Buffer.from(manifest.toString('utf8').replace('1.2.0', '9.9.9'), 'utf8')

        expect(() => readManifest(changed, signature, publicKey)).toThrow('not signed with the release key')
    })

    it('refuses a manifest signed with another key, and one without a signature', () => {
        const { publicKey } = keys()
        const { manifest, signature } = release(keys().privateKey)

        expect(() => readManifest(manifest, signature, publicKey)).toThrow('not signed with the release key')
        expect(() => readManifest(manifest, Buffer.alloc(0), publicKey)).toThrow('not signed with the release key')
    })

    it.each([
        ['a file name with a path', { file: '../evil.exe' }],
        ['a file that is not an installer', { file: 'run.bat' }],
        ['a hash that is not a SHA-512', { sha512: 'abc' }],
        ['a field it does not know', { run: 'calc.exe' }],
    ])('refuses a signed manifest with %s', (label, overrides) => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey, overrides)

        expect(() => readManifest(manifest, signature, publicKey)).toThrow('does not understand')
    })

    it('compares versions by number', () => {
        expect(isNewer('1.10.0', '1.9.3')).toBe(true)
        expect(isNewer('1.2.0', '1.2.0')).toBe(false)
        expect(isNewer('1.1.9', '1.2.0')).toBe(false)
    })
})

describe('release notes', () => {
    it('reads notes signed with the release key and refuses changed ones', () => {
        const { privateKey, publicKey } = keys()
        const files = releaseNotes(privateKey)
        const changed = Buffer.from(files['notes.json'].toString('utf8').replace('Faster', 'Slower'), 'utf8')

        expect(readNotes(files['notes.json'], files['notes.json.sig'], publicKey).notes).toBe('Faster folder scans\n- Reads five folders at a time')
        expect(() => readNotes(changed, files['notes.json.sig'], publicKey)).toThrow('not signed with the release key')
    })

    it('lists the commits without the release commit and the issue trailers', () => {
        const log = 'Release 1.2.0\n\n\0\nFaster folder scans\n- Reads five folders at a time\n\nFixes #12\n\0\nNew icon\n\n\0\n'

        expect(formatNotes(log)).toBe('Faster folder scans\n- Reads five folders at a time\n\nNew icon')
        expect(formatNotes('x'.repeat(NOTES_LENGTH + 1))).toHaveLength(MAX_NOTES_LENGTH)
    })
})

describe('update service', () => {
    it('offers a newer signed version with its notes and downloads it when asked', async () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service, states, ran, dir } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature, ...releaseNotes(privateKey), 'Siteline-Setup-1.2.0.exe': INSTALLER },
        })
        const notes = 'Faster folder scans\n- Reads five folders at a time'

        expect(await service.check()).toEqual({ status: 'available', version: '1.2.0', message: null, notes, progress: null, skipped: false })
        await expect(fs.access(dir)).rejects.toThrow()
        await expect(service.install()).rejects.toThrow('No update is ready')

        expect(await service.download()).toEqual({ status: 'ready', version: '1.2.0', message: null, notes, progress: null, skipped: false })
        expect(states).toEqual(['checking', 'available', 'downloading', 'downloading', 'ready'])
        expect(ran).toEqual([])

        await service.install()

        expect(ran).toEqual([path.join(dir, 'Siteline-Setup-1.2.0.exe')])
        expect(await fs.readFile(ran[0])).toEqual(INSTALLER)
    })

    it.each([
        ['are missing', () => ({})],
        ['are signed with another key', () => releaseNotes(keys().privateKey)],
        ['belong to another version', (privateKey) => releaseNotes(privateKey, { version: '1.1.0' })],
    ])('offers the version without notes when they %s', async (label, notesFiles) => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature, ...notesFiles(privateKey) },
        })

        expect(await service.check()).toEqual({ status: 'available', version: '1.2.0', message: null, notes: null, progress: null, skipped: false })
    })

    it('remembers a skipped version until it is checked for by hand', async () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service, memory } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature },
        })

        await service.check()

        expect((await service.skip()).skipped).toBe(true)
        expect(memory.skipped).toBe('1.2.0')
        expect((await service.check()).skipped).toBe(true)
        expect((await service.check({ manual: true })).skipped).toBe(false)
    })

    it('downloads nothing before a version is offered', async () => {
        const { publicKey } = keys()
        const { service, states, dir } = await createService({ publicKey, files: {} })

        expect((await service.download()).status).toBe('idle')
        expect((await service.skip()).status).toBe('idle')
        expect(states).toEqual([])
        await expect(fs.access(dir)).rejects.toThrow()
    })

    it('leaves a version that is not newer alone', async () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service, dir } = await createService({
            publicKey,
            currentVersion: '1.2.0',
            files: { 'latest.json': manifest, 'latest.json.sig': signature, 'Siteline-Setup-1.2.0.exe': INSTALLER },
        })

        expect((await service.check()).status).toBe('current')
        await expect(fs.access(dir)).rejects.toThrow()
        await expect(service.install()).rejects.toThrow('No update is ready')
    })

    it('downloads nothing when the manifest is not signed with the release key', async () => {
        const { publicKey } = keys()
        const { manifest, signature } = release(keys().privateKey)
        const { service, dir } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature, 'Siteline-Setup-1.2.0.exe': INSTALLER },
        })

        expect(await service.check()).toMatchObject({ status: 'error', version: null, message: 'The update is not signed with the release key' })
        await expect(fs.access(dir)).rejects.toThrow()
        await expect(service.install()).rejects.toThrow('No update is ready')
    })

    it.each([
        ['other content of the same size', Buffer.from('this stands in for the 1nstaller')],
        ['more content than was signed', Buffer.concat([INSTALLER, Buffer.from('and more')])],
        ['less content than was signed', INSTALLER.subarray(0, 10)],
    ])('refuses an installer with %s and removes it', async (label, served) => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service, dir } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature, 'Siteline-Setup-1.2.0.exe': served },
        })

        await service.check()

        expect((await service.download()).message).toBe('The downloaded update is not the one that was signed')
        expect(await fs.readdir(dir)).toEqual([])
        await expect(service.install()).rejects.toThrow('No update is ready')
    })

    it('does not run an installer that changed on disk after the download', async () => {
        const { privateKey, publicKey } = keys()
        const { manifest, signature } = release(privateKey)
        const { service, ran, dir } = await createService({
            publicKey,
            files: { 'latest.json': manifest, 'latest.json.sig': signature, 'Siteline-Setup-1.2.0.exe': INSTALLER },
        })

        await service.check()
        await service.download()
        await fs.writeFile(path.join(dir, 'Siteline-Setup-1.2.0.exe'), 'swapped')

        await expect(service.install()).rejects.toThrow('changed on disk')
        expect(ran).toEqual([])
    })

    it('reports a feed that is missing and stays off when it is not the installed app', async () => {
        const { publicKey } = keys()
        const missing = await createService({ publicKey, files: {} })
        const off = await createService({ publicKey, files: {}, enabled: false })

        expect((await missing.service.check()).message).toBe('The update feed answered 404 for latest.json')
        expect(await off.service.check()).toMatchObject({ status: 'off', version: null, message: null })
        expect(off.states).toEqual([])
    })
})
