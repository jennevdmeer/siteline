import { createPublicKey, verify } from 'node:crypto'
import * as v from 'valibot'

const MAX_INSTALLER_SIZE = 1073741824

export const MAX_NOTES_LENGTH = 8000

const Version = v.pipe(v.string(), v.regex(/^\d{1,5}\.\d{1,5}\.\d{1,5}$/))

const Manifest = v.strictObject({
    version: Version,
    file: v.pipe(v.string(), v.maxLength(120), v.regex(/^[A-Za-z0-9][A-Za-z0-9._-]*\.exe$/)),
    size: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_INSTALLER_SIZE)),
    sha512: v.pipe(v.string(), v.regex(/^[0-9a-f]{128}$/)),
})

const Notes = v.strictObject({
    version: Version,
    notes: v.pipe(v.string(), v.maxLength(MAX_NOTES_LENGTH)),
})

function signed(data, signature, publicKey) {
    try {
        return verify(null, data, createPublicKey(publicKey), Buffer.from(signature.toString('utf8').trim(), 'base64'))
    } catch {
        return false
    }
}

function readSigned(schema, data, signature, publicKey) {
    if (!signed(data, signature, publicKey)) {
        throw new Error('The update is not signed with the release key')
    }

    let content

    try {
        content = JSON.parse(data.toString('utf8'))
    } catch {
        throw new Error('The update feed holds a file this version does not understand')
    }

    const parsed = v.safeParse(schema, content)

    if (!parsed.success) {
        throw new Error('The update feed holds a file this version does not understand')
    }

    return parsed.output
}

export function readManifest(data, signature, publicKey) {
    return readSigned(Manifest, data, signature, publicKey)
}

export function readNotes(data, signature, publicKey) {
    return readSigned(Notes, data, signature, publicKey)
}

export function isNewer(candidate, current) {
    const left = candidate.split('.').map((part) => Number.parseInt(part, 10) || 0)
    const right = current.split('.').map((part) => Number.parseInt(part, 10) || 0)

    for (let index = 0; index < 3; index += 1) {
        if ((left[index] ?? 0) !== (right[index] ?? 0)) {
            return (left[index] ?? 0) > (right[index] ?? 0)
        }
    }

    return false
}
