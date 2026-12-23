import { randomUUID } from 'node:crypto'
import { createSkipFilter } from '../files/ignore.js'
import { createRemoteFiles } from '../files/remote.js'
import { applyNames, countFiles, findExisting, flatten } from './planner.js'
import { createQueue } from './queue.js'

const UPDATE_INTERVAL = 200
const PROBLEM_LIMIT = 200
const SAMPLE_LIMIT = 20
const PLAN_LIMIT = 20

export function createTransferService({ connections, settings, local, emit, platform = process.platform }) {
    const plans = new Map()
    const ensured = new Map()
    let timer = null

    const queue = createQueue({ run, onChange: schedule })

    function schedule() {
        if (timer !== null) {
            return
        }

        timer = setTimeout(() => {
            timer = null
            emit('transfers:update', queue.list())
        }, UPDATE_INTERVAL)
    }

    async function remoteFor(siteId) {
        return createRemoteFiles(await connections.sftp(siteId))
    }

    function ensureRemoteDir(siteId, remote, dir) {
        const key = `${siteId}:${dir}`

        if (!ensured.has(key)) {
            const pending = remote.ensureDir(dir)

            pending.catch(() => ensured.delete(key))
            ensured.set(key, pending)
        }

        return ensured.get(key)
    }

    async function run(item, onProgress) {
        const remote = await remoteFor(item.siteId)
        const progress = (transferred) => {
            connections.touch(item.siteId)
            onProgress(transferred)
        }

        if (item.direction === 'download') {
            if (item.kind === 'dir') {
                await local.ensureDir(item.target)

                return
            }

            await local.ensureDir(local.dirname(item.target))
            await remote.download(item.source, item.target, progress)
            await local.setTime(item.target, item.mtime)

            return
        }

        if (item.kind === 'dir') {
            await ensureRemoteDir(item.siteId, remote, item.target)

            return
        }

        await ensureRemoteDir(item.siteId, remote, remote.dirname(item.target))
        await remote.upload(item.source, item.target, progress)
        await remote.setTime(item.target, item.mtime).catch(() => {})
    }

    function getPlan(id) {
        const plan = plans.get(id)

        if (plan === undefined) {
            throw new Error('This transfer is no longer available, start it again')
        }

        return plan
    }

    async function plan({ siteId, direction, sources, targetDir, skipHidden, useIgnoreList }) {
        const { ignoreList } = await settings.get()
        const skip = createSkipFilter({ skipHidden, ignoreList: useIgnoreList ? ignoreList : [] })
        const source = direction === 'upload' ? local : await remoteFor(siteId)
        const nodes = []

        for (const target of sources) {
            const node = await source.scan(target, skip)

            if (node !== null) {
                nodes.push(node)
            }
        }

        const problems = applyNames(nodes, direction === 'download' ? platform : 'linux')
        const id = randomUUID()

        if (plans.size >= PLAN_LIMIT) {
            plans.delete(plans.keys().next().value)
        }

        plans.set(id, { siteId, direction, targetDir, nodes, entries: null, existing: null })

        return {
            id,
            ...countFiles(nodes),
            problems: problems.slice(0, PROBLEM_LIMIT),
            problemCount: problems.length,
        }
    }

    async function check({ id, names }) {
        const draft = getPlan(id)
        const downloading = draft.direction === 'download'
        const target = downloading ? local : await remoteFor(draft.siteId)

        draft.entries = flatten(draft.nodes, draft.targetDir, target.join, { skipRenamed: names === 'skip' })
        draft.existing = await findExisting(draft.entries, {
            names: target.names,
            dirname: target.dirname,
            foldCase: downloading && platform !== 'linux',
        })

        return {
            count: draft.entries.length,
            existingCount: draft.existing.length,
            existing: draft.existing.slice(0, SAMPLE_LIMIT).map((entry) => entry.name),
        }
    }

    function commit({ id, existing }) {
        const draft = getPlan(id)

        if (draft.entries === null) {
            throw new Error('This transfer is not checked yet')
        }

        const skipped = existing === 'skip' ? new Set(draft.existing) : new Set()
        const entries = draft.entries.filter((entry) => !skipped.has(entry))

        plans.delete(id)
        queue.add(entries.map((entry) => ({
            ...entry,
            id: randomUUID(),
            siteId: draft.siteId,
            direction: draft.direction,
        })))

        return { count: entries.length }
    }

    function cancel({ id }) {
        plans.delete(id)
    }

    function requeue({ ids }) {
        const selected = queue.list().filter((item) => item.state === 'failed' && (ids === undefined || ids.includes(item.id)))

        if (selected.some((item) => !connections.isConnected(item.siteId))) {
            throw new Error('Connect the site before requeueing its transfers')
        }

        queue.requeue(selected.map((item) => item.id))
    }

    connections.events.on('closed', ({ siteId }) => {
        for (const key of ensured.keys()) {
            if (key.startsWith(`${siteId}:`)) {
                ensured.delete(key)
            }
        }

        queue.failSite(siteId, 'The connection was lost')
    })

    return {
        plan,
        check,
        commit,
        cancel,
        requeue,
        list: () => queue.list(),
        remove: ({ ids }) => queue.remove(ids),
        clearDone: () => queue.clearDone(),
        hasActive: () => queue.hasActive(),
    }
}
