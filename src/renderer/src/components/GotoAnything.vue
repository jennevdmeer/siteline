<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { api } from '../api.js'
import { exportSites, importSites } from '../lib/portability.js'
import { useConnections } from '../stores/connections.js'
import { useSettings } from '../stores/settings.js'
import { useSites } from '../stores/sites.js'
import { useUi } from '../stores/ui.js'

const RESULT_LIMIT = 50

const ui = useUi()
const sites = useSites()
const settings = useSettings()
const connections = useConnections()
const element = ref(null)
const input = ref(null)
const list = ref(null)
const query = ref('')
const index = ref(0)

const items = computed(() => {
    const result = sites.list.map((site) => ({
        key: `site-${site.id}`,
        icon: connections.isConnected(site.id) ? 'fa-solid fa-plug text-test' : 'fa-light fa-server',
        label: site.name,
        detail: [site.group, site.host].filter((part) => part !== '').join(' - '),
        style: settings.environmentStyle(site),
        search: `${site.name} ${site.code} ${site.host} ${site.group}`,
        run: () => connections.open(site.id),
    }))

    const current = sites.byId(ui.selected)

    if (current !== null) {
        result.push(
            { key: 'terminal', icon: 'fa-light fa-terminal', label: `Terminal of ${current.name}`, run: () => ui.setView(current.id, 'terminal') },
            { key: 'files', icon: 'fa-light fa-folder-tree', label: `Files of ${current.name}`, run: () => ui.setView(current.id, 'files') },
            { key: 'split', icon: 'fa-light fa-table-rows', label: `Split view of ${current.name}`, run: () => ui.setView(current.id, 'split') },
            { key: 'edit', icon: 'fa-light fa-pen', label: `Edit ${current.name}`, run: () => ui.open('site', { site: current }) },
        )

        if (connections.isConnected(current.id)) {
            result.push({ key: 'disconnect', icon: 'fa-light fa-plug-circle-xmark', label: `Disconnect ${current.name}`, run: () => connections.disconnect(current.id) })
        }
    }

    result.push(
        { key: 'dashboard', icon: 'fa-light fa-gauge', label: 'Dashboard', run: () => ui.showDashboard() },
        { key: 'add', icon: 'fa-light fa-plus', label: 'Add a site', run: () => ui.open('site') },
        { key: 'settings', icon: 'fa-light fa-gear', label: 'Settings', run: () => ui.open('settings') },
        { key: 'themes', icon: 'fa-light fa-palette', label: 'Themes', run: () => ui.open('settings', { tab: 'general' }) },
        { key: 'sidebar', icon: 'fa-light fa-sidebar', label: 'Toggle the sidebar', run: () => settings.patch({ sidebarCollapsed: !settings.data.sidebarCollapsed }) },
        { key: 'transfers', icon: 'fa-light fa-arrow-right-arrow-left', label: 'Toggle the transfer list', run: () => { ui.drawerOpen = !ui.drawerOpen } },
        { key: 'export', icon: 'fa-light fa-file-export', label: 'Export sites', run: exportSites },
        { key: 'import', icon: 'fa-light fa-file-import', label: 'Import sites', run: importSites },
        { key: 'quit', icon: 'fa-light fa-power-off', label: 'Quit', run: () => api.app.quit() },
    )

    return result
})

const matches = computed(() => {
    const words = query.value.toLowerCase().split(/\s+/).filter((word) => word !== '')

    return items.value
        .filter((item) => {
            const text = (item.search ?? item.label).toLowerCase()

            return words.every((word) => text.includes(word))
        })
        .slice(0, RESULT_LIMIT)
})

function close() {
    ui.gotoOpen = false
}

function run(item) {
    close()
    ui.run(async () => item.run())
}

async function move(step) {
    if (matches.value.length === 0) {
        return
    }

    index.value = (index.value + step + matches.value.length) % matches.value.length
    await nextTick()
    list.value.children[index.value]?.scrollIntoView({ block: 'nearest' })
}

function onKeydown(event) {
    if (event.key === 'ArrowDown') {
        move(1)
    } else if (event.key === 'ArrowUp') {
        move(-1)
    } else if (event.key === 'Enter' && matches.value[index.value] !== undefined) {
        run(matches.value[index.value])
    } else if (event.key === 'Escape') {
        close()
    } else {
        return
    }

    event.preventDefault()
}

watch(query, () => {
    index.value = 0
})

watch(() => ui.gotoOpen, async (open) => {
    if (open) {
        query.value = ''
        index.value = 0
        element.value.showModal()
        await nextTick()
        input.value.focus()
    } else if (element.value.open) {
        element.value.close()
    }
})
</script>

<template>
    <dialog ref="element" class="modal mt-24 max-h-[calc(100dvh-8rem)]" closedby="none" @keydown="onKeydown" @click.self="close" @close="close">
        <div class="p-2">
            <input ref="input" v-model="query" type="text" placeholder="Go to a site or an action" spellcheck="false">
        </div>
        <div ref="list" class="min-h-0 flex-1 overflow-y-auto">
            <button v-for="(item, position) in matches" :key="item.key" type="button" class="flex w-full items-center gap-3 border-l-4 border-env px-3 py-2 text-left" :class="position === index ? 'bg-soft text-on-soft' : ''" :style="item.style" @click="run(item)" @pointermove="index = position">
                <i class="fa-fw" :class="item.icon"></i>
                <span class="truncate-x">{{ item.label }}</span>
                <span v-if="item.detail" class="truncate-x ml-auto text-muted">{{ item.detail }}</span>
            </button>
            <p v-if="matches.length === 0" class="px-4 py-2 text-muted">Nothing matches.</p>
        </div>
    </dialog>
</template>
