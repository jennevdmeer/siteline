export const SAMPLE_SIZE = 8192

function decode(buffer, complete) {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer, { stream: !complete })
}

export function isText(sample, complete) {
    if (sample.includes(0)) {
        return false
    }

    try {
        decode(sample, complete)

        return true
    } catch {
        return false
    }
}

export function decodeStrict(buffer) {
    try {
        return decode(buffer, true)
    } catch {
        return null
    }
}

export function lineStart(chunk) {
    const newline = chunk.indexOf(0x0a)

    if (newline !== -1 && newline + 1 < chunk.length) {
        return newline + 1
    }

    let start = 0

    while (start < chunk.length && start < 3 && (chunk[start] & 0xc0) === 0x80) {
        start += 1
    }

    return start
}
