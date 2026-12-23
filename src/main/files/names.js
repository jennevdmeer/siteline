const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i
const WINDOWS_FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f]/g

function foldsCase(platform) {
    return platform === 'win32' || platform === 'darwin'
}

function fold(name, platform) {
    return foldsCase(platform) ? name.normalize('NFC').toLowerCase() : name
}

export function safeName(name, platform) {
    if (platform !== 'win32') {
        return name
    }

    let safe = name.replace(WINDOWS_FORBIDDEN, '_').replace(/[. ]+$/, '')

    if (safe === '') {
        safe = '_'
    }

    if (WINDOWS_RESERVED.test(safe)) {
        safe = `_${safe}`
    }

    return safe
}

function numbered(name, number) {
    const dot = name.lastIndexOf('.')

    if (dot <= 0) {
        return `${name} (${number})`
    }

    return `${name.slice(0, dot)} (${number})${name.slice(dot)}`
}

export function resolveNames(names, platform) {
    const resolved = new Map()
    const taken = new Set()
    const sorted = [...names].sort()
    const pending = []

    for (const name of sorted) {
        const key = fold(name, platform)

        if (safeName(name, platform) === name && !taken.has(key)) {
            taken.add(key)
            resolved.set(name, { name, reason: null })
        } else {
            pending.push(name)
        }
    }

    for (const name of pending) {
        const safe = safeName(name, platform)
        let candidate = safe
        let number = 2

        while (taken.has(fold(candidate, platform))) {
            candidate = numbered(safe, number)
            number += 1
        }

        taken.add(fold(candidate, platform))
        resolved.set(name, { name: candidate, reason: safe === name ? 'case' : 'invalid' })
    }

    return resolved
}
