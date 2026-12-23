import { promises as fs } from 'node:fs'
import path from 'node:path'
import ssh2 from 'ssh2'

const { Server, utils } = ssh2
const { STATUS_CODE, flagsToString } = utils.sftp

function statusOf(error) {
    if (error.code === 'ENOENT') {
        return STATUS_CODE.NO_SUCH_FILE
    }

    if (error.code === 'EACCES' || error.code === 'EPERM') {
        return STATUS_CODE.PERMISSION_DENIED
    }

    return STATUS_CODE.FAILURE
}

function attrsOf(stats) {
    return {
        mode: stats.mode,
        uid: 0,
        gid: 0,
        size: stats.size,
        atime: Math.floor(stats.atimeMs / 1000),
        mtime: Math.floor(stats.mtimeMs / 1000),
    }
}

function serveSftp(sftp, root) {
    const handles = new Map()
    let counter = 0

    function local(remote) {
        return path.join(root, path.posix.resolve('/', remote))
    }

    function register(entry) {
        const handle = Buffer.alloc(4)

        counter += 1
        handle.writeUInt32BE(counter, 0)
        handles.set(counter, entry)

        return handle
    }

    function lookup(handle) {
        return handle.length === 4 ? handles.get(handle.readUInt32BE(0)) : undefined
    }

    function reply(reqid, task) {
        Promise.resolve()
            .then(task)
            .then((answered) => {
                if (answered !== true) {
                    sftp.status(reqid, STATUS_CODE.OK)
                }
            }, (error) => sftp.status(reqid, statusOf(error), error.message))
            .catch(() => {})
    }

    async function setAttrs(target, attrs) {
        if (attrs.mtime !== undefined) {
            await fs.utimes(target, attrs.atime ?? attrs.mtime, attrs.mtime)
        }

        if (attrs.mode !== undefined) {
            await fs.chmod(target, attrs.mode)
        }
    }

    sftp.on('REALPATH', (reqid, target) => {
        sftp.name(reqid, [{ filename: path.posix.resolve('/', target), longname: '', attrs: {} }])
    })

    sftp.on('OPEN', (reqid, filename, flags) => reply(reqid, async () => {
        const file = await fs.open(local(filename), flagsToString(flags))

        sftp.handle(reqid, register({ file, path: local(filename) }))

        return true
    }))

    sftp.on('READ', (reqid, handle, offset, length) => reply(reqid, async () => {
        const buffer = Buffer.alloc(length)
        const { bytesRead } = await lookup(handle).file.read(buffer, 0, length, offset)

        if (bytesRead === 0) {
            sftp.status(reqid, STATUS_CODE.EOF)
        } else {
            sftp.data(reqid, buffer.subarray(0, bytesRead))
        }

        return true
    }))

    sftp.on('WRITE', (reqid, handle, offset, data) => reply(reqid, async () => {
        await lookup(handle).file.write(data, 0, data.length, offset)
    }))

    sftp.on('FSTAT', (reqid, handle) => reply(reqid, async () => {
        sftp.attrs(reqid, attrsOf(await lookup(handle).file.stat()))

        return true
    }))

    sftp.on('FSETSTAT', (reqid, handle, attrs) => reply(reqid, () => setAttrs(lookup(handle).path, attrs)))

    sftp.on('CLOSE', (reqid, handle) => reply(reqid, async () => {
        const entry = lookup(handle)

        handles.delete(handle.readUInt32BE(0))

        if (entry.file !== undefined) {
            await entry.file.close()
        }
    }))

    sftp.on('OPENDIR', (reqid, target) => reply(reqid, async () => {
        const names = await fs.readdir(local(target))

        sftp.handle(reqid, register({ dir: local(target), names }))

        return true
    }))

    sftp.on('READDIR', (reqid, handle) => reply(reqid, async () => {
        const entry = lookup(handle)

        if (entry.names === null) {
            sftp.status(reqid, STATUS_CODE.EOF)

            return true
        }

        const names = []

        for (const name of entry.names) {
            names.push({ filename: name, longname: name, attrs: attrsOf(await fs.lstat(path.join(entry.dir, name))) })
        }

        entry.names = null
        sftp.name(reqid, names)

        return true
    }))

    for (const event of ['LSTAT', 'STAT']) {
        sftp.on(event, (reqid, target) => reply(reqid, async () => {
            sftp.attrs(reqid, attrsOf(await (event === 'LSTAT' ? fs.lstat : fs.stat)(local(target))))

            return true
        }))
    }

    sftp.on('SETSTAT', (reqid, target, attrs) => reply(reqid, () => setAttrs(local(target), attrs)))
    sftp.on('REMOVE', (reqid, target) => reply(reqid, () => fs.unlink(local(target))))
    sftp.on('RMDIR', (reqid, target) => reply(reqid, () => fs.rmdir(local(target))))
    sftp.on('MKDIR', (reqid, target) => reply(reqid, () => fs.mkdir(local(target))))
    sftp.on('RENAME', (reqid, from, to) => reply(reqid, () => fs.rename(local(from), local(to))))
}

function serveShell(stream) {
    let line = ''

    stream.write('test$ ')
    stream.on('data', (data) => {
        for (const character of data.toString('utf8')) {
            if (character !== '\r') {
                line += character
                stream.write(character)

                continue
            }

            if (line === 'exit') {
                stream.write('\r\n')
                stream.exit(0)
                stream.end()

                return
            }

            stream.write(`\r\nyou typed: ${line}\r\ntest$ `)
            line = ''
        }
    })
}

export function startSshServer({ root, username, password, port = 0 }) {
    const clients = new Set()
    const keys = utils.generateKeyPairSync('ed25519')

    const server = new Server({ hostKeys: [keys.private] }, (client) => {
        clients.add(client)
        client.on('close', () => clients.delete(client))
        client.on('error', () => {})

        client.on('authentication', (context) => {
            if (context.method === 'password' && context.username === username && context.password === password) {
                context.accept()
            } else {
                context.reject(['password'])
            }
        })

        client.on('ready', () => {
            client.on('session', (accept) => {
                const session = accept()

                session.on('pty', (acceptPty) => acceptPty())
                session.on('window-change', (acceptChange) => acceptChange?.())
                session.on('shell', (acceptShell) => serveShell(acceptShell()))
                session.on('sftp', (acceptSftp) => serveSftp(acceptSftp(), root))
            })
        })
    })

    return new Promise((resolve) => {
        server.listen(port, '127.0.0.1', () => {
            resolve({
                port: server.address().port,
                drop() {
                    for (const client of clients) {
                        client.end()
                    }
                },
                close() {
                    for (const client of clients) {
                        client.end()
                    }

                    return new Promise((done) => server.close(done))
                },
            })
        })
    })
}
