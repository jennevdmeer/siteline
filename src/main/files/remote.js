import path from 'node:path'

const posix = path.posix
const SCAN_CONCURRENCY = 5

function createLimiter(limit) {
    const waiting = []
    let active = 0

    return async (task) => {
        if (active >= limit) {
            await new Promise((resolve) => waiting.push(resolve))
        } else {
            active += 1
        }

        try {
            return await task()
        } finally {
            const next = waiting.shift()

            if (next === undefined) {
                active -= 1
            } else {
                next()
            }
        }
    }
}

function call(sftp, method, ...args) {
    return new Promise((resolve, reject) => {
        sftp[method](...args, (error, value) => {
            if (error) {
                reject(error)
            } else {
                resolve(value)
            }
        })
    })
}

function typeOf(attrs) {
    if (attrs.isDirectory()) {
        return 'dir'
    }

    if (attrs.isFile()) {
        return 'file'
    }

    if (attrs.isSymbolicLink()) {
        return 'link'
    }

    return 'other'
}

export function validName(name) {
    return name !== '' && name !== '.' && name !== '..' && !name.includes('/') && !name.includes('\u0000')
}

export function fromHome(dir) {
    if (dir === null || dir === '' || dir === '~') {
        return '.'
    }

    return dir.startsWith('~/') ? dir.slice(2) || '.' : dir
}

export function createRemoteFiles(sftp) {
    async function exists(target) {
        try {
            await call(sftp, 'lstat', target)

            return true
        } catch {
            return false
        }
    }

    async function linkTarget(target) {
        try {
            const type = typeOf(await call(sftp, 'stat', target))

            return type === 'dir' || type === 'file' ? type : null
        } catch {
            return null
        }
    }

    async function list(dir) {
        const resolved = await call(sftp, 'realpath', fromHome(dir))
        const items = await call(sftp, 'readdir', resolved)

        const entries = await Promise.all(items.map(async (item) => {
            const type = typeOf(item.attrs)
            const target = posix.join(resolved, item.filename)

            return {
                name: item.filename,
                path: target,
                type,
                linkTo: type === 'link' ? await linkTarget(target) : null,
                size: item.attrs.size,
                mtime: item.attrs.mtime * 1000,
                mode: item.attrs.mode & 0o7777,
            }
        }))

        return {
            path: resolved,
            parent: resolved === '/' ? null : posix.dirname(resolved),
            entries,
        }
    }

    async function names(dir) {
        try {
            return (await call(sftp, 'readdir', dir)).map((item) => item.filename)
        } catch {
            return []
        }
    }

    async function ensureFree(target) {
        if (await exists(target)) {
            throw new Error(`${posix.basename(target)} already exists`)
        }
    }

    async function rename(target, name) {
        const next = posix.join(posix.dirname(target), name)

        await ensureFree(next)
        await call(sftp, 'rename', target, next)
    }

    async function move(targets, dir) {
        for (const target of targets) {
            const next = posix.join(dir, posix.basename(target))

            await ensureFree(next)
            await call(sftp, 'rename', target, next)
        }
    }

    async function removeTree(target) {
        const attrs = await call(sftp, 'lstat', target)

        if (!attrs.isDirectory()) {
            await call(sftp, 'unlink', target)

            return
        }

        for (const item of await call(sftp, 'readdir', target)) {
            await removeTree(posix.join(target, item.filename))
        }

        await call(sftp, 'rmdir', target)
    }

    async function remove(targets) {
        for (const target of targets) {
            await removeTree(target)
        }
    }

    async function makeDir(dir, name) {
        await call(sftp, 'mkdir', posix.join(dir, name))
    }

    async function makeFile(dir, name) {
        const handle = await call(sftp, 'open', posix.join(dir, name), 'wx')

        await call(sftp, 'close', handle)
    }

    async function chmod(target, mode) {
        await call(sftp, 'chmod', target, mode)
    }

    async function ensureDir(dir) {
        const missing = []
        let current = dir

        while (current !== '/' && current !== '.' && !(await exists(current))) {
            missing.unshift(current)
            current = posix.dirname(current)
        }

        for (const target of missing) {
            try {
                await call(sftp, 'mkdir', target)
            } catch (error) {
                if (!(await exists(target))) {
                    throw error
                }
            }
        }
    }

    async function scan(target, skip) {
        const attrs = await call(sftp, 'lstat', target)

        return scanNode(target, posix.basename(target), attrs, skip, createLimiter(SCAN_CONCURRENCY))
    }

    async function scanNode(target, name, attrs, skip, limited) {
        const type = typeOf(attrs)

        if (type === 'file') {
            return { name, source: target, type, size: attrs.size, mtime: attrs.mtime, children: [] }
        }

        if (type !== 'dir') {
            return null
        }

        const items = (await limited(() => call(sftp, 'readdir', target))).filter((item) => !skip(item.filename))
        const children = await Promise.all(items.map((item) => scanNode(posix.join(target, item.filename), item.filename, item.attrs, skip, limited)))

        return { name, source: target, type, size: 0, mtime: attrs.mtime, children: children.filter((child) => child !== null) }
    }

    function download(source, target, onProgress) {
        return call(sftp, 'fastGet', source, target, { step: (transferred) => onProgress(transferred) })
    }

    function upload(source, target, onProgress) {
        return call(sftp, 'fastPut', source, target, { step: (transferred) => onProgress(transferred) })
    }

    function setTime(target, seconds) {
        return call(sftp, 'utimes', target, seconds, seconds)
    }

    async function stat(target) {
        const attrs = await call(sftp, 'stat', target)

        return { type: typeOf(attrs), size: attrs.size, mtime: attrs.mtime * 1000 }
    }

    async function readChunk(target, offset, length) {
        const buffer = Buffer.alloc(length)
        const handle = await call(sftp, 'open', target, 'r')
        let filled = 0

        try {
            while (filled < length) {
                const read = await call(sftp, 'read', handle, buffer, filled, length - filled, offset + filled)

                if (read === 0) {
                    break
                }

                filled += read
            }
        } finally {
            await call(sftp, 'close', handle)
        }

        return buffer.subarray(0, filled)
    }

    function write(target, buffer) {
        return call(sftp, 'writeFile', target, buffer)
    }

    return {
        stat,
        readChunk,
        write,
        list,
        names,
        rename,
        move,
        remove,
        makeDir,
        makeFile,
        chmod,
        ensureDir,
        scan,
        download,
        upload,
        setTime,
        join: posix.join,
        dirname: posix.dirname,
    }
}
