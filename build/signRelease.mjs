import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { releaseKeyPath } from './releaseKey.mjs'
import { releaseNotes } from './releaseNotes.mjs'

const root = path.join(import.meta.dirname, '..')
const PUBLIC_KEY = (await fs.readFile(path.join(root, 'src/main/updates/publicKey.js'), 'utf8')).match(/-----BEGIN PUBLIC KEY-----[^`]+-----END PUBLIC KEY-----/)[0]
const { version } = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'))
const file = `Siteline-Setup-${version}.exe`
const feed = path.join(root, 'dist/feed')
const key = createPrivateKey(await fs.readFile(releaseKeyPath(), 'utf8'))
const spki = (candidate) => candidate.export({ type: 'spki', format: 'der' }).toString('hex')

if (spki(createPublicKey(key)) !== spki(createPublicKey(PUBLIC_KEY))) {
    console.error(`${releaseKeyPath()} is not the key the app was built with.`)
    process.exit(1)
}

const installer = await fs.readFile(path.join(root, 'dist', file))
const manifest = JSON.stringify({ version, file, size: installer.length, sha512: createHash('sha512').update(installer).digest('hex') }, null, 4)
const notes = JSON.stringify({ version, notes: releaseNotes(root, version) }, null, 4)

async function writeSigned(name, content) {
    await fs.writeFile(path.join(feed, name), content, 'utf8')
    await fs.writeFile(path.join(feed, `${name}.sig`), sign(null, Buffer.from(content, 'utf8'), key).toString('base64'), 'utf8')
}

await fs.rm(feed, { recursive: true, force: true })
await fs.mkdir(feed, { recursive: true })
await writeSigned('latest.json', manifest)
await writeSigned('notes.json', notes)
await fs.writeFile(path.join(feed, file), installer)

console.log(`Version ${version} is in ${feed}. Publish it with npm run release:publish.`)
