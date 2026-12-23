<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSidebar from './components/AppSidebar.vue'
import DashboardView from './components/DashboardView.vue'
import DialogHost from './components/DialogHost.vue'
import GotoAnything from './components/GotoAnything.vue'
import SiteView from './components/SiteView.vue'
import TitleBar from './components/TitleBar.vue'
import ToastList from './components/ToastList.vue'
import TransfersDrawer from './components/TransfersDrawer.vue'
import { api } from './api.js'
import { useConnections } from './stores/connections.js'
import { useSettings } from './stores/settings.js'
import { useSites } from './stores/sites.js'
import { useTransfers } from './stores/transfers.js'
import { useUi } from './stores/ui.js'
import { useUpdates } from './stores/updates.js'

const DOUBLE_PRESS_TIME = 400

const ui = useUi()
const sites = useSites()
const settings = useSettings()
const connections = useConnections()
const transfers = useTransfers()
const updates = useUpdates()
const ready = ref(false)
const failure = ref(null)
const selectedEnvironment = computed(() => settings.environmentOf(sites.byId(ui.selected)))
let lastShift = 0
let stopOpenSite = () => {}

function openGoto() {
    if (ui.dialogs.length === 0) {
        ui.gotoOpen = true
    }
}

function onKeydown(event) {
    if (event.key === 'Shift' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (event.repeat) {
            return
        }

        if (event.timeStamp - lastShift < DOUBLE_PRESS_TIME) {
            lastShift = 0
            openGoto()
        } else {
            lastShift = event.timeStamp
        }

        return
    }

    lastShift = 0

    const command = settings.isMac ? event.metaKey : event.ctrlKey

    if (command && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k' && event.target.closest('.xterm') === null) {
        event.preventDefault()
        event.stopPropagation()
        openGoto()
    }
}

function onSidebarKey(event) {
    const command = settings.isMac ? event.metaKey : event.ctrlKey

    if (command && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b' && ui.dialogs.length === 0) {
        event.preventDefault()
        ui.run(() => settings.patch({ sidebarCollapsed: !settings.data.sidebarCollapsed }))
    }
}

watch(() => transfers.counts.failed, (count, before) => {
    if (count > before) {
        ui.drawerOpen = true
    }
})

onMounted(async () => {
    window.addEventListener('keydown', onKeydown, true)
    window.addEventListener('keydown', onSidebarKey)

    try {
        await settings.load()
        await sites.load()
        await connections.init()
        await transfers.init()
        await updates.init()
        ready.value = true
        stopOpenSite = api.on('app:openSite', ({ siteId }) => {
            if (sites.byId(siteId) !== null) {
                connections.open(siteId)
            }
        })
    } catch (error) {
        failure.value = error.message
    }
})

onBeforeUnmount(() => {
    stopOpenSite()
    window.removeEventListener('keydown', onKeydown, true)
    window.removeEventListener('keydown', onSidebarKey)
})
</script>

<template>
    <div v-if="ready" class="flex h-full flex-col">
        <TitleBar />
        <div class="flex min-h-0 flex-1">
            <AppSidebar />
            <main class="flex min-w-0 flex-1 flex-col">
                <DashboardView v-show="ui.selected === 'dashboard'" />
                <SiteView v-for="id in ui.openSites" v-show="ui.selected === id" :key="id" :site-id="id" :active="ui.selected === id" />
            </main>
        </div>
        <TransfersDrawer />
        <div v-if="selectedEnvironment !== null" class="pointer-events-none fixed inset-0 border-2" :style="{ borderColor: selectedEnvironment.color }"></div>
        <GotoAnything />
        <DialogHost />
        <ToastList />
    </div>
    <div v-else-if="failure" class="flex h-full flex-col items-center justify-center gap-2 p-8">
        <h1>Siteline cannot start</h1>
        <p class="select-text">{{ failure }}</p>
    </div>
</template>
