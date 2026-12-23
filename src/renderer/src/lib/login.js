const LOGIN = /^(?:(?:sftp|ssh|scp):\/\/)?(?:([^@:/\s]+)(?::([^@/\s]*))?@)?(\[[0-9a-f:]+\]|[^:/\s@]+)(?::(\d{1,5}))?(\/\S*)?$/i

export function parseLogin(text) {
    const match = LOGIN.exec(text.trim())

    if (match === null) {
        return null
    }

    const [, username, password, host, port, path] = match

    if (username === undefined && port === undefined && path === undefined && !/^[a-z]+:\/\//i.test(text.trim())) {
        return null
    }

    const login = { host: host.replace(/^\[|\]$/g, '') }

    if (username !== undefined) {
        login.username = decode(username)
    }

    if (password !== undefined && password !== '') {
        login.password = decode(password)
    }

    if (port !== undefined) {
        login.port = Number(port)
    }

    if (path !== undefined && path !== '/') {
        login.remoteDir = path
    }

    return login
}

function decode(value) {
    try {
        return decodeURIComponent(value)
    } catch {
        return value
    }
}
