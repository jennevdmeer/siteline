import { describe, expect, it } from 'vitest'
import { createQueue } from '../../src/main/transfers/queue.js'

function deferred() {
    let resolve
    let reject
    const promise = new Promise((resolvePromise, rejectPromise) => {
        resolve = resolvePromise
        reject = rejectPromise
    })

    return { promise, resolve, reject }
}

function tick() {
    return new Promise((resolve) => setTimeout(resolve, 0))
}

function harness(options = {}) {
    const runs = new Map()
    const queue = createQueue({
        ...options,
        run: (item, onProgress) => {
            const run = { ...deferred(), onProgress }

            runs.set(item.id, run)

            return run.promise
        },
    })

    return { queue, runs }
}

function item(id, siteId = 'site-a', size = 100) {
    return { id, siteId, size }
}

function states(queue) {
    return Object.fromEntries(queue.list().map((entry) => [entry.id, entry.state]))
}

describe('transfer queue', () => {
    it('runs up to the limit per site and keeps the rest waiting', async () => {
        const { queue } = harness({ concurrency: 2 })

        queue.add([item('1'), item('2'), item('3')])
        await tick()

        expect(states(queue)).toEqual({ 1: 'running', 2: 'running', 3: 'waiting' })
    })

    it('counts the limit per site', async () => {
        const { queue } = harness({ concurrency: 1 })

        queue.add([item('1', 'site-a'), item('2', 'site-a'), item('3', 'site-b')])
        await tick()

        expect(states(queue)).toEqual({ 1: 'running', 2: 'waiting', 3: 'running' })
    })

    it('starts the next one when a transfer is done', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2')])
        await tick()
        runs.get('1').resolve()
        await tick()

        expect(states(queue)).toEqual({ 1: 'done', 2: 'running' })
        expect(queue.list()[0].transferred).toBe(100)
    })

    it('reports progress', async () => {
        const { queue, runs } = harness()

        queue.add([item('1')])
        await tick()
        runs.get('1').onProgress(40)

        expect(queue.list()[0].transferred).toBe(40)
    })

    it('marks a failed transfer with its message and carries on', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2')])
        await tick()
        runs.get('1').reject(new Error('Permission denied'))
        await tick()

        expect(queue.list()[0]).toMatchObject({ state: 'failed', error: 'Permission denied' })
        expect(states(queue)[2]).toBe('running')
    })

    it('fails the running and waiting transfers of a dropped site only', async () => {
        const { queue } = harness({ concurrency: 1 })

        queue.add([item('1', 'site-a'), item('2', 'site-a'), item('3', 'site-b')])
        await tick()
        queue.failSite('site-a', 'The connection was lost')

        expect(states(queue)).toEqual({ 1: 'failed', 2: 'failed', 3: 'running' })
        expect(queue.list()[1].error).toBe('The connection was lost')
    })

    it('does not start failed transfers again by itself', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2')])
        await tick()
        queue.failSite('site-a', 'The connection was lost')
        runs.get('1').reject(new Error('socket closed'))
        await tick()

        expect(states(queue)).toEqual({ 1: 'failed', 2: 'failed' })
        expect(queue.list()[0].error).toBe('The connection was lost')
    })

    it('requeues one failed transfer or all of them', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2'), item('3')])
        await tick()
        queue.failSite('site-a', 'The connection was lost')
        runs.get('1').reject(new Error('socket closed'))
        await tick()

        queue.requeue(['2'])
        await tick()

        expect(states(queue)).toEqual({ 1: 'failed', 2: 'running', 3: 'failed' })

        queue.requeue()
        await tick()

        expect(states(queue)).toEqual({ 1: 'waiting', 2: 'running', 3: 'waiting' })
    })

    it('ignores the late result of a run that was failed and requeued', async () => {
        const { queue, runs } = harness({ concurrency: 2 })

        queue.add([item('1')])
        await tick()

        const first = runs.get('1')

        queue.failSite('site-a', 'The connection was lost')
        queue.requeue(['1'])
        await tick()
        first.reject(new Error('socket closed'))
        await tick()

        expect(states(queue)).toEqual({ 1: 'running' })
    })

    it('removes failed and waiting transfers, never running or done ones', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2'), item('3', 'site-b'), item('4', 'site-b')])
        await tick()
        runs.get('1').resolve()
        await tick()
        queue.failSite('site-b', 'The connection was lost')
        queue.remove()

        expect(states(queue)).toEqual({ 1: 'done', 2: 'running' })
    })

    it('clears the done transfers', async () => {
        const { queue, runs } = harness({ concurrency: 1 })

        queue.add([item('1'), item('2')])
        await tick()
        runs.get('1').resolve()
        await tick()
        queue.clearDone()

        expect(states(queue)).toEqual({ 2: 'running' })
    })

    it('knows when work is left', async () => {
        const { queue, runs } = harness()

        expect(queue.hasActive()).toBe(false)

        queue.add([item('1')])
        await tick()

        expect(queue.hasActive()).toBe(true)

        runs.get('1').resolve()
        await tick()

        expect(queue.hasActive()).toBe(false)
    })
})
