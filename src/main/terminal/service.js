export function createTerminalService({ connections, emit }) {
    const shells = new Map()

    function open(siteId, { cols, rows }) {
        if (shells.has(siteId)) {
            return Promise.resolve({ opened: false })
        }

        return new Promise((resolve, reject) => {
            connections.client(siteId).shell({ term: 'xterm-256color', cols, rows }, (error, stream) => {
                if (error) {
                    reject(error)

                    return
                }

                shells.set(siteId, stream)

                stream.on('data', (data) => emit('terminal:data', { siteId, data }))
                stream.stderr.on('data', (data) => emit('terminal:data', { siteId, data }))
                stream.on('close', () => {
                    if (shells.get(siteId) === stream) {
                        shells.delete(siteId)
                        emit('terminal:exit', { siteId })
                    }
                })

                resolve({ opened: true })
            })
        })
    }

    function write(siteId, data) {
        const stream = shells.get(siteId)

        if (stream !== undefined) {
            stream.write(data)
            connections.touch(siteId)
        }
    }

    function resize(siteId, { cols, rows }) {
        const stream = shells.get(siteId)

        if (stream !== undefined) {
            stream.setWindow(rows, cols, 0, 0)
        }
    }

    return { open, write, resize }
}
