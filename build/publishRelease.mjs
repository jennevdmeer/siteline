import { execFileSync } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'

const REPOSITORY = 'jennevdmeer/siteline'

const root = path.join(import.meta.dirname, '..')
const feed = path.join(root, 'dist/feed')
const { version, file } = JSON.parse(await fs.readFile(path.join(feed, 'latest.json'), 'utf8'))
const { notes } = JSON.parse(await fs.readFile(path.join(feed, 'notes.json'), 'utf8'))
const files = [file, 'latest.json', 'latest.json.sig', 'notes.json', 'notes.json.sig'].map((name) => path.join(feed, name))

execFileSync('gh', ['release', 'create', version, ...files, '--repo', REPOSITORY, '--title', `Siteline ${version}`, '--notes', notes === '' ? `Siteline ${version}` : notes, '--latest'], { stdio: 'inherit' })
