import { generateKeyPairSync } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { publicKeyModule, releaseKeyPath } from './releaseKey.mjs'

const target = releaseKeyPath()
const moduleFile = path.join(import.meta.dirname, '../src/main/updates/publicKey.js')
const { privateKey, publicKey } = generateKeyPairSync('ed25519')

await fs.mkdir(path.dirname(target), { recursive: true })

try {
    await fs.writeFile(target, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 })
} catch (error) {
    if (error.code !== 'EEXIST') {
        throw error
    }

    console.error(`${target} already exists. Move it away first to make a new release key.`)
    process.exit(1)
}

await fs.writeFile(moduleFile, publicKeyModule(publicKey.export({ type: 'spki', format: 'pem' })), 'utf8')

console.log(`The release key is in ${target}. Keep a copy somewhere safe.`)
console.log(`Its public half is in ${moduleFile}.`)
