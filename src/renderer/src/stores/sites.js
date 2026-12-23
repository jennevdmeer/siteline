import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api.js'
import { useUi } from './ui.js'

export const useSites = defineStore('sites', () => {
    const list = ref([])

    const groups = computed(() => {
        const byGroup = new Map()

        for (const site of [...list.value].sort((a, b) => a.name.localeCompare(b.name))) {
            if (!byGroup.has(site.group)) {
                byGroup.set(site.group, [])
            }

            byGroup.get(site.group).push(site)
        }

        return [...byGroup.entries()]
            .sort(([a], [b]) => (a === '') - (b === '') || a.localeCompare(b))
            .map(([name, sites]) => ({ name, sites }))
    })

    const groupNames = computed(() => groups.value.map((group) => group.name).filter((name) => name !== ''))

    function byId(id) {
        return list.value.find((site) => site.id === id) ?? null
    }

    async function load() {
        list.value = await api.sites.list()
    }

    async function save(input) {
        const saved = await api.sites.save(input)

        await load()

        return saved
    }

    async function remove(id) {
        await api.sites.remove({ id })
        useUi().closeSite(id)
        await load()
    }

    return { list, groups, groupNames, byId, load, save, remove }
})
