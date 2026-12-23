import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api.js'
import { plural } from '../lib/format.js'
import { useSettings } from './settings.js'
import { useUi } from './ui.js'

export const useTransfers = defineStore('transfers', () => {
    const items = ref([])

    const counts = computed(() => {
        const result = { waiting: 0, running: 0, done: 0, failed: 0 }

        for (const item of items.value) {
            result[item.state] += 1
        }

        return result
    })

    function doneFor(siteId) {
        return items.value.filter((item) => item.siteId === siteId && item.state === 'done').length
    }

    async function init() {
        api.on('transfers:update', (list) => {
            items.value = list
        })

        items.value = await api.transfers.list()
    }

    async function start({ site, direction, sources, hasFolder, targetDir }) {
        const ui = useUi()
        const settings = useSettings()
        const uploading = direction === 'upload'
        let options = { skipHidden: settings.data.skipHidden, useIgnoreList: settings.data.useIgnoreList }

        if (hasFolder) {
            const guard = uploading ? settings.guardOf(site, 'upload') : null

            options = await ui.open('transfer-options', { site, direction, guard, options, ignoreList: [...settings.data.ignoreList] })

            if (options === null) {
                return
            }
        }

        const plan = await api.transfers.plan({ siteId: site.id, direction, sources, targetDir, ...options })
        let names = 'rename'

        if (plan.problemCount > 0) {
            names = await ui.open('names', { plan })

            if (names === null) {
                await api.transfers.cancel({ id: plan.id })

                return
            }
        }

        const checked = await api.transfers.check({ id: plan.id, names })
        let existing = 'overwrite'

        if (checked.existingCount > 0) {
            const guard = uploading ? settings.guardOf(site, 'overwrite') : null

            existing = await ui.open('overwrite', { site, direction, guard, checked })

            if (existing === null) {
                await api.transfers.cancel({ id: plan.id })

                return
            }
        }

        const { count } = await api.transfers.commit({ id: plan.id, existing })

        if (count === 0) {
            ui.toast('There is nothing to transfer')
        } else {
            ui.toast(`${plural(count, 'transfer')} queued`)
        }
    }

    function requeue(ids) {
        return useUi().run(() => api.transfers.requeue({ ids }))
    }

    function remove(ids) {
        return useUi().run(() => api.transfers.remove({ ids }))
    }

    function clearDone() {
        return useUi().run(() => api.transfers.clearDone())
    }

    return { items, counts, doneFor, init, start, requeue, remove, clearDone }
})
