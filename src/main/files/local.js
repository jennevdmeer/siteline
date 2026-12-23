import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DRIVES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function typeOf(stats) {
    if (stats.isDirectory()) {
        return 'dir'
    }

    if (stats.isFile()) {
        return 'file'
    }

    if (stats.isSymbolicLink()) {
        return 'link'
    }

    return 'other'
}

export function validName(name) {
    return name !== '' && name !== '.' && name !== '..' && !/[/\\\u0000]/.test(name)
}

export function createLocalFiles({ trash, platform = process.platform }) {
    async function exists(target) {
        try {
            await fs.lstat(target)

            return true
        } catch {
            return false
        }
    }

    async function drives() {
        const found = await Promise.all([...DRIVES].map(async (letter) => {
            const root = `${letter}:\\`

            return (await exists(root)) ? root : null
        }))

        return {
            path: '',
            parent: null,
            entries: found.filter((root) => root !== null).map((root) => ({
                name: root,
                path: root,
                type: 'dir',
                linkTo: null,
                size: 0,
                mtime: 0,
                mode: 0,
            })),
        }
    }

    async function describe(dir, name) {
        const target = path.join(dir, name)

        try {
            const stats = await fs.lstat(target)
            const type = typeOf(stats)
            let linkTo = null

            if (type === 'link') {
                try {
                    const followed = typeOf(await fs.stat(target))

                    linkTo = followed === 'dir' || followed === 'file' ? followed : null
                } catch {
                    linkTo = null
                }
            }

            return {
                name,
                path: target,
                type,
                linkTo,
                size: stats.size,
                mtime: stats.mtimeMs,
                mode: stats.mode & 0o7777,
            }
        } catch {
            return null
        }
    }

    async function list(dir) {
        if (dir === '' && platform === 'win32') {
            return drives()
        }

        const resolved = path.resolve(dir === null || dir === '' ? os.homedir() : dir)
        const names = await fs.readdir(resolved)
        const entries = await Promise.all(names.map((name) => describe(resolved, name)))
        const parent = path.dirname(resolved)
        let up = parent

        if (parent === resolved) {
            up = platform === 'win32' ? '' : null
        }

        return {
            path: resolved,
            parent: up,
            entries: entries.filter((entry) => entry !== null),
        }
    }

    async function names(dir) {
        try {
            return await fs.readdir(dir)
        } catch {
            return []
        }
    }

    async function kinds(targets) {
        return Promise.all(targets.map(async (target) => {
            try {
                return typeOf(await fs.lstat(target))
            } catch {
                return 'other'
            }
        }))
    }

    async function ensureFree(target, source) {
        const sameFile = source !== undefined && path.resolve(source).toLowerCase() === path.resolve(target).toLowerCase()

        if (!sameFile && await exists(target)) {
            throw new Error(`${path.basename(target)} already exists`)
        }
    }

    async function rename(target, name) {
        const next = path.join(path.dirname(target), name)

        await ensureFree(next, target)
        await fs.rename(target, next)
    }

    async function move(targets, dir) {
        for (const target of targets) {
            const next = path.join(dir, path.basename(target))

            await ensureFree(next)
            await fs.rename(target, next)
        }
    }

    async function remove(targets) {
        for (const target of targets) {
            await trash(target)
        }
    }

    async function makeDir(dir, name) {
        await fs.mkdir(path.join(dir, name))
    }

    async function makeFile(dir, name) {
        const handle = await fs.open(path.join(dir, name), 'wx')

        await handle.close()
    }

    async function ensureDir(dir) {
        await fs.mkdir(dir, { recursive: true })
    }

    async function scan(target, skip) {
        return scanNode(target, path.basename(target) || target, await fs.lstat(target), skip)
    }

    async function scanNode(target, name, stats, skip) {
        const type = typeOf(stats)
        const mtime = Math.floor(stats.mtimeMs / 1000)

        if (type === 'file') {
            return { name, source: target, type, size: stats.size, mtime, children: [] }
        }

        if (type !== 'dir') {
            return null
        }

        const children = []

        for (const item of await fs.readdir(target)) {
            if (skip(item)) {
                continue
            }

            const itemPath = path.join(target, item)
            let itemStats

            try {
                itemStats = await fs.lstat(itemPath)
            } catch {
                continue
            }

            const child = await scanNode(itemPath, item, itemStats, skip)

            if (child !== null) {
                children.push(child)
            }
        }

        return { name, source: target, type, size: 0, mtime, children }
    }

    function setTime(target, seconds) {
        return fs.utimes(target, seconds, seconds)
    }

    async function stat(target) {
        const stats = await fs.stat(target)

        return { type: typeOf(stats), size: stats.size, mtime: stats.mtimeMs }
    }

    async function readChunk(target, offset, length) {
        const buffer = Buffer.alloc(length)
        const handle = await fs.open(target, 'r')
        let filled = 0

        try {
            while (filled < length) {
                const { bytesRead } = await handle.read(buffer, filled, length - filled, offset + filled)

                if (bytesRead === 0) {
                    break
                }

                filled += bytesRead
            }
        } finally {
            await handle.close()
        }

        return buffer.subarray(0, filled)
    }

    async function write(target, buffer) {
        await fs.writeFile(target, buffer)
    }

    return {
        stat,
        readChunk,
        write,
        list,
        names,
        kinds,
        rename,
        move,
        remove,
        makeDir,
        makeFile,
        ensureDir,
        scan,
        setTime,
        join: path.join,
        dirname: path.dirname,
    }
}
