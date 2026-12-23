import { promises as fs } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createConnectionManager } from '../../src/main/connections/manager.js'
import { openDocument, readEarlier, saveDocument } from '../../src/main/files/document.js'
import { createLocalFiles } from '../../src/main/files/local.js'
import { createRemoteFiles } from '../../src/main/files/remote.js'
import { createHostKeyStore } from '../../src/main/storage/hostKeys.js'
import { createLocalStore } from '../../src/main/storage/localStore.js'
import { createSettingsStore } from '../../src/main/storage/settings.js'
import { createTerminalService } from '../../src/main/terminal/service.js'
import { createTransferService } from '../../src/main/transfers/service.js'
import { startSshServer } from '../support/sshServer.js'
import { fakeCipher, siteFields, tempDir } from '../support/temp.js'

const MTIME = 1600000000

let server
let remoteRoot
let workDir
let store
let hostKeys
let settings
let connections
let transfers
let terminal
let local
let site
let emitted

async function write(target, content, mtime = MTIME) {
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, content)
    await fs.utimes(target, mtime, mtime)
}

async function tree(root, prefix = '') {
    const result = {}

    for (const name of (await fs.readdir(root)).sort()) {
        const target = path.join(root, name)
        const stats = await fs.stat(target)

        if (stats.isDirectory()) {
            Object.assign(result, await tree(target, `${prefix}${name}/`))

            if ((await fs.readdir(target)).length === 0) {
                result[`${prefix}${name}/`] = null
            }
        } else {
            result[`${prefix}${name}`] = await fs.readFile(target, 'utf8')
        }
    }

    return result
}

async function connectTrusted() {
    const first = await connections.connect(site.id)

    expect(first.reason).toBe('hostkey-unknown')

    await connections.trustHostKey(site.id, first.received.fingerprint)

    expect(await connections.connect(site.id)).toEqual({ ok: true })
}

async function drained() {
    for (let attempt = 0; attempt < 400; attempt += 1) {
        if (!transfers.hasActive()) {
            return transfers.list()
        }

        await new Promise((resolve) => setTimeout(resolve, 25))
    }

    throw new Error('The transfers did not finish')
}

async function transfer(direction, sources, targetDir, { names = 'rename', existing = 'overwrite', skipHidden = true, useIgnoreList = true } = {}) {
    const plan = await transfers.plan({ siteId: site.id, direction, sources, targetDir, skipHidden, useIgnoreList })
    const checked = await transfers.check({ id: plan.id, names })

    transfers.commit({ id: plan.id, existing })

    return { plan, checked, items: await drained() }
}

beforeEach(async () => {
    remoteRoot = await tempDir()
    workDir = await tempDir()
    emitted = []
    server = await startSshServer({ root: remoteRoot, username: 'tester', password: 'hunter2' })

    const dataDir = await tempDir()

    store = createLocalStore({ filePath: path.join(dataDir, 'sites.json'), cipher: fakeCipher })
    hostKeys = createHostKeyStore({ filePath: path.join(dataDir, 'hostkeys.json') })
    settings = createSettingsStore({ filePath: path.join(dataDir, 'settings.json') })
    local = createLocalFiles({ trash: (target) => fs.rm(target, { recursive: true }) })
    connections = createConnectionManager({ store, hostKeys, settings })
    terminal = createTerminalService({ connections, emit: (channel, payload) => emitted.push({ channel, payload }) })
    transfers = createTransferService({ connections, settings, local, emit: () => {}, platform: 'win32' })
    site = await store.save(siteFields({ port: server.port }))

    await store.setSecret(site.id, 'hunter2')
})

afterEach(async () => {
    connections.disconnectAll()
    await server.close()
})

describe('connecting', () => {
    it('asks about an unknown host key and connects once it is trusted', async () => {
        await connectTrusted()

        expect(connections.isConnected(site.id)).toBe(true)
        expect((await settings.get()).recent).toEqual([site.id])
    })

    it('refuses to trust a fingerprint other than the one shown', async () => {
        await connections.connect(site.id)

        await expect(connections.trustHostKey(site.id, 'SHA256:something-else')).rejects.toThrow('not the one that was shown')
    })

    it('blocks a changed host key until the stored one is removed', async () => {
        await hostKeys.trust(site.host, site.port, Buffer.from('another key'))

        const blocked = await connections.connect(site.id)

        expect(blocked.reason).toBe('hostkey-changed')
        expect(blocked.stored.fingerprint).not.toBe(blocked.received.fingerprint)
        expect(connections.isConnected(site.id)).toBe(false)
        expect((await connections.connect(site.id)).reason).toBe('hostkey-changed')

        await connections.forgetHostKey(site.id)

        expect((await connections.connect(site.id)).reason).toBe('hostkey-unknown')
    })

    it('reports a refused password and keeps the stored one', async () => {
        await store.setSecret(site.id, 'wrong')
        await connections.connect(site.id)
        await connections.trustHostKey(site.id, (await connections.connect(site.id)).received.fingerprint)

        const refused = await connections.connect(site.id)

        expect(refused).toMatchObject({ ok: false, reason: 'password', hasPassword: true })
        expect(await store.getSecret(site.id)).toBe('wrong')
    })

    it('asks for a password when none is stored, and saves a typed one only when asked', async () => {
        await store.setSecret(site.id, null)

        expect(await connections.connect(site.id)).toMatchObject({ ok: false, reason: 'password', hasPassword: false })

        const first = await connections.connect(site.id, { password: 'hunter2', save: false })

        await connections.trustHostKey(site.id, first.received.fingerprint)

        expect(await connections.connect(site.id, { password: 'hunter2', save: false })).toEqual({ ok: true })
        expect(await store.getSecret(site.id)).toBeNull()

        connections.disconnect(site.id)
        await new Promise((resolve) => connections.events.once('closed', resolve))

        expect(await connections.connect(site.id, { password: 'hunter2', save: true })).toEqual({ ok: true })
        expect(await store.getSecret(site.id)).toBe('hunter2')
    })

    it('tests typed connection details without connecting the site', async () => {
        const details = { host: site.host, port: site.port, username: 'tester', password: 'hunter2' }
        const first = await connections.test(details)

        expect(first.reason).toBe('hostkey-unknown')
        await expect(connections.trustTestedKey(site.host, site.port, 'SHA256:something-else')).rejects.toThrow('not the one that was shown')

        await connections.trustTestedKey(site.host, site.port, first.received.fingerprint)

        expect(await connections.test(details)).toEqual({ ok: true })
        expect(await connections.test({ ...details, password: 'wrong' })).toMatchObject({ ok: false, reason: 'password' })
        expect(connections.isConnected(site.id)).toBe(false)
        expect(connections.states()).toEqual([])
        expect((await settings.get()).recent).toEqual([])
    })

    it('tests with the stored password when none is typed', async () => {
        await connectTrusted()
        connections.disconnect(site.id)
        await new Promise((resolve) => connections.events.once('closed', resolve))

        expect(await connections.test({ siteId: site.id, host: site.host, port: site.port, username: 'tester' })).toEqual({ ok: true })
        expect(await connections.test({ host: site.host, port: site.port, username: 'tester' })).toMatchObject({ ok: false, reason: 'password' })
    })

    it('reports a dropped connection', async () => {
        await connectTrusted()

        const closed = new Promise((resolve) => connections.events.once('closed', resolve))

        server.drop()

        expect(await closed).toEqual({ siteId: site.id, expected: false })
        expect(connections.isConnected(site.id)).toBe(false)
    })
})

describe('terminal', () => {
    it('opens a shell on the connection and passes input and output', async () => {
        await connectTrusted()
        await terminal.open(site.id, { cols: 80, rows: 24 })

        terminal.write(site.id, 'hello\r')

        await expect.poll(() => emitted.map((event) => event.payload.data?.toString('utf8') ?? '').join('')).toContain('you typed: hello')
    })

    it('reports the end of the shell', async () => {
        await connectTrusted()
        await terminal.open(site.id, { cols: 80, rows: 24 })

        terminal.write(site.id, 'exit\r')

        await expect.poll(() => emitted.some((event) => event.channel === 'terminal:exit')).toBe(true)
    })
})

describe('remote files', () => {
    it('lists, creates, renames, moves and deletes', async () => {
        await write(path.join(remoteRoot, 'site', 'index.php'), '<?php')
        await connectTrusted()

        const remote = createRemoteFiles(await connections.sftp(site.id))
        const listing = await remote.list('/site')

        expect(listing.path).toBe('/site')
        expect(listing.parent).toBe('/')
        expect(listing.entries).toMatchObject([{ name: 'index.php', path: '/site/index.php', type: 'file', size: 5, mtime: MTIME * 1000 }])

        await remote.makeDir('/site', 'assets')
        await remote.makeFile('/site', 'new.txt')
        await remote.rename('/site/new.txt', 'renamed.txt')
        await remote.move(['/site/renamed.txt'], '/site/assets')

        expect(await tree(remoteRoot)).toEqual({ 'site/assets/renamed.txt': '', 'site/index.php': '<?php' })

        await expect(remote.makeFile('/site', 'index.php')).rejects.toThrow()
        await expect(remote.rename('/site/index.php', 'assets')).rejects.toThrow('already exists')

        await remote.remove(['/site/assets'])

        expect(await tree(remoteRoot)).toEqual({ 'site/index.php': '<?php' })
    })
})

describe.each(['remote', 'local'])('documents on the %s side', (side) => {
    const limits = { wholeFileLimit: 10, editLimit: 40 }
    let files
    let root
    let target

    beforeEach(async () => {
        await connectTrusted()

        files = side === 'remote' ? createRemoteFiles(await connections.sftp(site.id)) : local
        root = side === 'remote' ? remoteRoot : workDir
        target = (name) => (side === 'remote' ? `/${name}` : path.join(workDir, name))
    })

    it('views a small file whole', async () => {
        await write(path.join(root, 'small.txt'), 'one\r\ntwo')

        expect(await openDocument(files, target('small.txt'), 'view', limits)).toMatchObject({ content: 'one\r\ntwo', size: 8, offset: 0 })
    })

    it('views the tail of a large file from a full line, and reads earlier parts', async () => {
        await write(path.join(root, 'app.log'), 'one\ntwo\nthree\nfour\n')

        expect(await openDocument(files, target('app.log'), 'view', limits)).toMatchObject({ content: 'four\n', size: 19, offset: 14 })
        expect(await readEarlier(files, target('app.log'), 14, limits)).toEqual({ content: 'three\n', offset: 8 })
        expect(await readEarlier(files, target('app.log'), 8, limits)).toEqual({ content: 'one\ntwo\n', offset: 0 })
    })

    it('refuses a binary file', async () => {
        await write(path.join(root, 'image.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00]))

        await expect(openDocument(files, target('image.png'), 'view', limits)).rejects.toThrow('not a text file')
        await expect(openDocument(files, target('image.png'), 'edit', limits)).rejects.toThrow('not a text file')
    })

    it('refuses a folder', async () => {
        await fs.mkdir(path.join(root, 'folder'))

        await expect(openDocument(files, target('folder'), 'view', limits)).rejects.toThrow('Only a file')
    })

    it('edits a whole file up to the edit limit', async () => {
        await write(path.join(root, 'app.log'), 'one\ntwo\nthree\nfour\n')
        await write(path.join(root, 'huge.log'), 'x'.repeat(41))

        expect(await openDocument(files, target('app.log'), 'edit', limits)).toMatchObject({ content: 'one\ntwo\nthree\nfour\n', eol: 'lf', offset: 0 })
        await expect(openDocument(files, target('huge.log'), 'edit', limits)).rejects.toThrow('too large to edit')
    })

    it('saves in place with the line endings the file had', async () => {
        await write(path.join(root, 'config.ini'), 'a=1\r\nb=2\r\n')

        const opened = await openDocument(files, target('config.ini'), 'edit', limits)

        expect(opened).toMatchObject({ content: 'a=1\nb=2\n', eol: 'crlf' })

        const saved = await saveDocument(files, target('config.ini'), { ...opened, content: 'a=1\nb=3\nc=4\n', overwrite: false }, limits)

        expect(saved).toMatchObject({ saved: true, size: 15 })
        expect(saved.mtime).not.toBe(opened.mtime)
        expect(await fs.readFile(path.join(root, 'config.ini'), 'utf8')).toBe('a=1\r\nb=3\r\nc=4\r\n')
    })

    it('refuses a save when the file changed, unless told to overwrite', async () => {
        await write(path.join(root, 'index.php'), 'old')

        const opened = await openDocument(files, target('index.php'), 'edit', limits)

        await write(path.join(root, 'index.php'), 'theirs', MTIME + 60)

        expect(await saveDocument(files, target('index.php'), { ...opened, content: 'mine', overwrite: false }, limits)).toEqual({ saved: false })
        expect(await fs.readFile(path.join(root, 'index.php'), 'utf8')).toBe('theirs')

        expect(await saveDocument(files, target('index.php'), { ...opened, content: 'mine', overwrite: true }, limits)).toMatchObject({ saved: true })
        expect(await fs.readFile(path.join(root, 'index.php'), 'utf8')).toBe('mine')
    })

    it('refuses a save above the edit limit', async () => {
        await write(path.join(root, 'index.php'), 'old')

        const opened = await openDocument(files, target('index.php'), 'edit', limits)

        await expect(saveDocument(files, target('index.php'), { ...opened, content: 'x'.repeat(41), overwrite: false }, limits)).rejects.toThrow('too large to save')
        expect(await fs.readFile(path.join(root, 'index.php'), 'utf8')).toBe('old')
    })
})

describe('transfers', () => {
    it('uploads a folder and downloads it again with the same content and times', async () => {
        const source = path.join(workDir, 'project')

        await write(path.join(source, 'index.php'), '<?php echo 1;')
        await write(path.join(source, 'css', 'app.css'), 'body {}')
        await write(path.join(source, 'css', 'deep', 'more.css'), 'p {}')
        await write(path.join(source, '.env'), 'SECRET=1')
        await write(path.join(source, 'Thumbs.db'), 'junk')
        await write(path.join(source, 'img', '._photo.jpg'), 'junk')
        await fs.mkdir(path.join(source, 'empty'))
        await connectTrusted()

        const upload = await transfer('upload', [source], '/')

        expect(upload.plan.files).toBe(3)
        expect(upload.items.every((item) => item.state === 'done')).toBe(true)
        expect(await tree(remoteRoot)).toEqual({
            'project/css/app.css': 'body {}',
            'project/css/deep/more.css': 'p {}',
            'project/empty/': null,
            'project/img/': null,
            'project/index.php': '<?php echo 1;',
        })
        expect(Math.floor((await fs.stat(path.join(remoteRoot, 'project', 'css', 'app.css'))).mtimeMs / 1000)).toBe(MTIME)

        const target = path.join(workDir, 'download')

        await fs.mkdir(target)
        await transfer('download', ['/project'], target)

        expect(await tree(target)).toEqual(await tree(remoteRoot))
        expect(Math.floor((await fs.stat(path.join(target, 'project', 'index.php'))).mtimeMs / 1000)).toBe(MTIME)
    })

    it('uploads hidden and ignored files when the options are off', async () => {
        const source = path.join(workDir, 'project')

        await write(path.join(source, '.env'), 'SECRET=1')
        await write(path.join(source, 'Thumbs.db'), 'junk')
        await connectTrusted()
        await transfer('upload', [source], '/', { skipHidden: false, useIgnoreList: false })

        expect(await tree(remoteRoot)).toEqual({ 'project/.env': 'SECRET=1', 'project/Thumbs.db': 'junk' })
    })

    it('reports existing files and skips them when asked', async () => {
        const source = path.join(workDir, 'project')

        await write(path.join(source, 'index.php'), 'new')
        await write(path.join(source, 'fresh.php'), 'new')
        await write(path.join(remoteRoot, 'project', 'index.php'), 'old')
        await connectTrusted()

        const skipped = await transfer('upload', [source], '/', { existing: 'skip' })

        expect(skipped.checked).toMatchObject({ existingCount: 1, existing: ['index.php'] })
        expect(await tree(remoteRoot)).toEqual({ 'project/fresh.php': 'new', 'project/index.php': 'old' })

        await transfer('upload', [source], '/', { existing: 'overwrite' })

        expect(await tree(remoteRoot)).toEqual({ 'project/fresh.php': 'new', 'project/index.php': 'new' })
    })

    it('renames or skips downloads whose names this system refuses', async () => {
        await write(path.join(remoteRoot, 'project', 'aux.php'), 'reserved')
        await write(path.join(remoteRoot, 'project', 'index.php'), 'fine')
        await connectTrusted()

        const renamed = path.join(workDir, 'renamed')
        const skipped = path.join(workDir, 'skipped')

        await fs.mkdir(renamed)
        await fs.mkdir(skipped)

        const result = await transfer('download', ['/project'], renamed, { names: 'rename' })

        expect(result.plan.problems).toEqual([{ path: 'project/aux.php', proposed: '_aux.php', reason: 'invalid' }])
        expect(await tree(renamed)).toEqual({ 'project/_aux.php': 'reserved', 'project/index.php': 'fine' })

        await transfer('download', ['/project'], skipped, { names: 'skip' })

        expect(await tree(skipped)).toEqual({ 'project/index.php': 'fine' })
    })

    it('skips symlinks', async () => {
        const source = path.join(workDir, 'project')

        await write(path.join(source, 'index.php'), 'fine')

        try {
            await fs.symlink(path.join(source, 'index.php'), path.join(source, 'link.php'))
        } catch {
            return
        }

        await connectTrusted()
        await transfer('upload', [source], '/')

        expect(await tree(remoteRoot)).toEqual({ 'project/index.php': 'fine' })
    })

    it('moves the transfers of a dropped connection to failed and runs them again after a requeue', async () => {
        const source = path.join(workDir, 'project')

        for (let index = 0; index < 6; index += 1) {
            await write(path.join(source, `file-${index}.txt`), 'x'.repeat(1024))
        }

        await connectTrusted()

        const plan = await transfers.plan({ siteId: site.id, direction: 'upload', sources: [source], targetDir: '/', skipHidden: true, useIgnoreList: true })

        await transfers.check({ id: plan.id, names: 'rename' })

        const closed = new Promise((resolve) => connections.events.once('closed', resolve))

        transfers.commit({ id: plan.id, existing: 'overwrite' })
        server.drop()
        await closed

        const failed = transfers.list().filter((item) => item.state === 'failed')

        expect(failed.length).toBeGreaterThan(0)
        expect(transfers.hasActive()).toBe(false)
        expect(() => transfers.requeue({})).toThrow('Connect the site')

        expect(await connections.connect(site.id)).toEqual({ ok: true })

        transfers.requeue({})

        expect((await drained()).every((item) => item.state === 'done')).toBe(true)
        expect(Object.keys(await tree(remoteRoot))).toHaveLength(6)
    })
})
