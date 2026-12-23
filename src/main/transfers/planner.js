import { resolveNames } from '../files/names.js'

export function applyNames(nodes, platform, prefix = '') {
    const problems = []
    const resolved = resolveNames(nodes.map((node) => node.name), platform)

    for (const node of nodes) {
        const result = resolved.get(node.name)

        node.targetName = result.name
        node.renamed = result.reason !== null

        if (node.renamed) {
            problems.push({ path: `${prefix}${node.name}`, proposed: result.name, reason: result.reason })
        }

        problems.push(...applyNames(node.children, platform, `${prefix}${node.name}/`))
    }

    return problems
}

export function countFiles(nodes) {
    let files = 0
    let bytes = 0

    for (const node of nodes) {
        if (node.type === 'file') {
            files += 1
            bytes += node.size
        } else {
            const inner = countFiles(node.children)

            files += inner.files
            bytes += inner.bytes
        }
    }

    return { files, bytes }
}

export function flatten(nodes, targetDir, join, { skipRenamed }) {
    const entries = []

    for (const node of nodes) {
        if (skipRenamed && node.renamed) {
            continue
        }

        const target = join(targetDir, node.targetName)

        if (node.type === 'file') {
            entries.push({ kind: 'file', name: node.targetName, source: node.source, target, size: node.size, mtime: node.mtime })

            continue
        }

        const inner = flatten(node.children, target, join, { skipRenamed })

        if (inner.length === 0) {
            entries.push({ kind: 'dir', name: node.targetName, source: node.source, target, size: 0, mtime: node.mtime })
        } else {
            entries.push(...inner)
        }
    }

    return entries
}

export async function findExisting(entries, { names, dirname, foldCase }) {
    const fold = foldCase ? (name) => name.normalize('NFC').toLowerCase() : (name) => name
    const listings = new Map()
    const existing = []

    for (const entry of entries) {
        if (entry.kind !== 'file') {
            continue
        }

        const dir = dirname(entry.target)

        if (!listings.has(dir)) {
            listings.set(dir, new Set((await names(dir)).map(fold)))
        }

        if (listings.get(dir).has(fold(entry.name))) {
            existing.push(entry)
        }
    }

    return existing
}
