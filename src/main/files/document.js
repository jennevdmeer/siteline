import { decodeStrict, isText, lineStart, SAMPLE_SIZE } from './text.js'

function megabytes(bytes) {
    return `${Math.round(bytes / 1048576)} MB`
}

async function fileInfo(files, target) {
    const info = await files.stat(target)

    if (info.type !== 'file') {
        throw new Error('Only a file can be opened')
    }

    return info
}

export async function openDocument(files, target, mode, { wholeFileLimit, editLimit }) {
    const info = await fileInfo(files, target)
    const sampleSize = Math.min(info.size, SAMPLE_SIZE)

    if (!isText(await files.readChunk(target, 0, sampleSize), sampleSize === info.size)) {
        throw new Error('This is not a text file')
    }

    if (mode === 'edit') {
        if (info.size > editLimit) {
            throw new Error(`This file is too large to edit. The limit is ${megabytes(editLimit)}`)
        }

        const content = decodeStrict(await files.readChunk(target, 0, info.size))

        if (content === null) {
            throw new Error('This file is not UTF-8 text all the way through. It can be viewed, not edited')
        }

        const eol = content.includes('\r\n') ? 'crlf' : 'lf'

        return { content: content.replaceAll('\r\n', '\n'), eol, size: info.size, mtime: info.mtime, offset: 0 }
    }

    if (info.size <= wholeFileLimit) {
        const content = (await files.readChunk(target, 0, info.size)).toString('utf8')

        return { content, eol: 'lf', size: info.size, mtime: info.mtime, offset: 0 }
    }

    const start = info.size - wholeFileLimit
    const chunk = await files.readChunk(target, start, wholeFileLimit)
    const skipped = lineStart(chunk)

    return { content: chunk.subarray(skipped).toString('utf8'), eol: 'lf', size: info.size, mtime: info.mtime, offset: start + skipped }
}

export async function readEarlier(files, target, before, { wholeFileLimit }) {
    const info = await fileInfo(files, target)
    const end = Math.min(before, info.size)
    const start = Math.max(0, end - wholeFileLimit)
    const chunk = await files.readChunk(target, start, end - start)
    const skipped = start === 0 ? 0 : lineStart(chunk)

    return { content: chunk.subarray(skipped).toString('utf8'), offset: start + skipped }
}

export async function saveDocument(files, target, { content, eol, mtime, size, overwrite }, { editLimit }) {
    if (!overwrite) {
        const info = await files.stat(target).catch(() => null)

        if (info === null || info.mtime !== mtime || info.size !== size) {
            return { saved: false }
        }
    }

    const buffer = Buffer.from(eol === 'crlf' ? content.replaceAll('\n', '\r\n') : content, 'utf8')

    if (buffer.length > editLimit) {
        throw new Error(`This file is too large to save. The limit is ${megabytes(editLimit)}`)
    }

    await files.write(target, buffer)

    const info = await files.stat(target)

    return { saved: true, size: info.size, mtime: info.mtime }
}
