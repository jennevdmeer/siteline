import os from 'node:os'
import path from 'node:path'

export function releaseKeyPath() {
    return process.env.SITELINE_RELEASE_KEY ?? path.join(os.homedir(), '.siteline', 'release-key.pem')
}

export function publicKeyModule(pem) {
    return `export const PUBLIC_KEY = \`${pem.trim()}\`\n`
}
