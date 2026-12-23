import { execFileSync } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'

const REPOSITORY = 'jennevdmeer/siteline'

const root = path.join(import.meta.dirname, '..')
const feed = path.join(root, 'dist/feed')
const { version, file } = JSON.parse(await fs.readFile(path.join(feed, 'latest.json'), 'utf8'))
const files = [file, 'latest.json', 'latest.json.sig'].map((name) => path.join(feed, name))

execFileSync('gh', ['release', 'create', `v${version}`, ...files, '--repo', REPOSITORY, '--title', `Siteline ${version}`, '--notes', `Siteline ${version}`, '--latest'], { stdio: 'inherit' })
