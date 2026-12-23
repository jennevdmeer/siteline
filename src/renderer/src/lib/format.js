const UNITS = ['B', 'KB', 'MB', 'GB', 'TB']

const dateFormat = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
})

export function formatSize(bytes) {
    let value = bytes
    let unit = 0

    while (value >= 1024 && unit < UNITS.length - 1) {
        value /= 1024
        unit += 1
    }

    return `${unit === 0 ? value : value.toFixed(1)} ${UNITS[unit]}`
}

export function formatTime(milliseconds) {
    return milliseconds > 0 ? dateFormat.format(milliseconds) : ''
}

export function formatMode(mode) {
    return mode.toString(8).padStart(3, '0')
}

export function formatAccess(mode) {
    return [...'rwxrwxrwx'].map((letter, index) => ((mode & (0o400 >> index)) === 0 ? '-' : letter)).join('')
}

export function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function siteCode(name) {
    return name.replace(/[^a-z0-9]/gi, '').slice(0, 3).toUpperCase()
}
