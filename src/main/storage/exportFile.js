import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'

export const EXPORT_FORMAT = 'switchboard-export'
export const EXPORT_VERSION = 1

const KDF = { name: 'scrypt', N: 32768, r: 8, p: 1 }
const MAX_N = 1048576

export class ExportError extends Error {}

function deriveKey(passphrase, salt, { N, r, p }) {
    return new Promise((resolve, reject) => {
        scrypt(passphrase.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 256 * N * r }, (error, key) => {
            if (error) {
                reject(error)
            } else {
                resolve(key)
            }
        })
    })
}

function header(file) {
    return Buffer.from(JSON.stringify([file.format, file.version, file.kdf, file.iv]), 'utf8')
}

export async function encryptExport(payload, passphrase) {
    const salt = randomBytes(16)
    const iv = randomBytes(12)
    const file = {
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        kdf: { ...KDF, salt: salt.toString('base64') },
        iv: iv.toString('base64'),
    }
    const cipher = createCipheriv('aes-256-gcm', await deriveKey(passphrase, salt, KDF), iv)

    cipher.setAAD(header(file))

    const data = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])

    return JSON.stringify({ ...file, tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }, null, 4)
}

function parseFile(text) {
    let file

    try {
        file = JSON.parse(text)
    } catch {
        throw new ExportError('This is not a Switchboard export file')
    }

    if (file === null || typeof file !== 'object' || file.format !== EXPORT_FORMAT) {
        throw new ExportError('This is not a Switchboard export file')
    }

    if (typeof file.version !== 'number' || file.version > EXPORT_VERSION) {
        throw new ExportError('This export file is written by a newer version of the app')
    }

    const kdf = file.kdf
    const valid = kdf !== null
        && typeof kdf === 'object'
        && kdf.name === 'scrypt'
        && Number.isInteger(kdf.N) && kdf.N >= 16384 && kdf.N <= MAX_N
        && Number.isInteger(kdf.r) && kdf.r >= 1 && kdf.r <= 16
        && Number.isInteger(kdf.p) && kdf.p >= 1 && kdf.p <= 4
        && [kdf.salt, file.iv, file.tag, file.data].every((value) => typeof value === 'string')

    if (!valid) {
        throw new ExportError('This export file is damaged')
    }

    return file
}

export async function decryptExport(text, passphrase) {
    const file = parseFile(text)
    const key = await deriveKey(passphrase, Buffer.from(file.kdf.salt, 'base64'), file.kdf)

    try {
        const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(file.iv, 'base64'))

        decipher.setAAD(header(file))
        decipher.setAuthTag(Buffer.from(file.tag, 'base64'))

        const plain = Buffer.concat([decipher.update(Buffer.from(file.data, 'base64')), decipher.final()])

        return JSON.parse(plain.toString('utf8'))
    } catch {
        throw new ExportError('The passphrase is wrong or the file is damaged')
    }
}
