export function createQueue({ run, concurrency = 2, onChange = () => {} }) {
    let items = []
    const running = new Map()

    function matches(ids) {
        return ids === undefined ? () => true : (item) => ids.includes(item.id)
    }

    function settle(item, attempt, error) {
        running.set(item.siteId, running.get(item.siteId) - 1)

        if (item.attempt === attempt && item.state === 'running') {
            if (error === null) {
                item.state = 'done'
                item.transferred = item.size
            } else {
                item.state = 'failed'
                item.error = error.message
            }
        }

        onChange()
        pump()
    }

    function start(item) {
        const attempt = item.attempt + 1

        item.attempt = attempt
        item.state = 'running'
        item.transferred = 0
        item.error = null
        running.set(item.siteId, (running.get(item.siteId) ?? 0) + 1)

        const progress = (transferred) => {
            if (item.attempt === attempt && item.state === 'running') {
                item.transferred = transferred
                onChange()
            }
        }

        Promise.resolve()
            .then(() => run(item, progress))
            .then(() => settle(item, attempt, null), (error) => settle(item, attempt, error))
    }

    function pump() {
        for (const item of items) {
            if (item.state === 'waiting' && (running.get(item.siteId) ?? 0) < concurrency) {
                start(item)
            }
        }
    }

    function add(entries) {
        for (const entry of entries) {
            items.push({ ...entry, state: 'waiting', transferred: 0, error: null, attempt: 0 })
        }

        onChange()
        pump()
    }

    function list() {
        return items.map((item) => {
            const copy = { ...item }

            delete copy.attempt

            return copy
        })
    }

    function failSite(siteId, message) {
        for (const item of items) {
            if (item.siteId === siteId && (item.state === 'running' || item.state === 'waiting')) {
                item.state = 'failed'
                item.error = message
            }
        }

        onChange()
    }

    function requeue(ids) {
        const selected = matches(ids)

        for (const item of items) {
            if (item.state === 'failed' && selected(item)) {
                item.state = 'waiting'
                item.transferred = 0
                item.error = null
            }
        }

        onChange()
        pump()
    }

    function remove(ids) {
        const selected = matches(ids)

        items = items.filter((item) => item.state === 'running' || item.state === 'done' || !selected(item))
        onChange()
    }

    function clearDone() {
        items = items.filter((item) => item.state !== 'done')
        onChange()
    }

    function hasActive() {
        return items.some((item) => item.state === 'running' || item.state === 'waiting')
    }

    return { add, list, failSite, requeue, remove, clearDone, hasActive }
}
