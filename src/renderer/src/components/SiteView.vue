<script setup>
import { computed, ref, watch } from 'vue'
import { useConnections } from '../stores/connections.js'
import { useSettings } from '../stores/settings.js'
import { useSites } from '../stores/sites.js'
import { useUi } from '../stores/ui.js'
import FilesView from './FilesView.vue'
import TerminalView from './TerminalView.vue'

const MIN_RATIO = 0.15
const MAX_RATIO = 0.85

const props = defineProps({
    siteId: { type: String, required: true },
    active: { type: Boolean, required: true },
})

const ui = useUi()
const sites = useSites()
const settings = useSettings()
const connections = useConnections()
const opened = ref(false)
const body = ref(null)
const resizing = ref(false)

const site = computed(() => sites.byId(props.siteId))
const environment = computed(() => settings.environmentOf(site.value))
const state = computed(() => connections.stateOf(props.siteId))
const address = computed(() => `${site.value.username}@${site.value.host}${site.value.port === 22 ? '' : `:${site.value.port}`}`)
const connected = computed(() => state.value.state === 'connected')
const connecting = computed(() => state.value.state === 'connecting')
const view = computed(() => ui.viewOf(props.siteId))
const split = computed(() => view.value === 'split')
const ratio = computed(() => ui.ratioOf(props.siteId))
const showTerminal = computed(() => view.value !== 'files')
const showFiles = computed(() => view.value !== 'terminal')

const views = [
    { id: 'terminal', label: 'Terminal', icon: 'fa-terminal' },
    { id: 'files', label: 'Files', icon: 'fa-folder-tree' },
    { id: 'split', label: 'Split', icon: 'fa-table-rows' },
]

watch(connected, (value) => {
    if (value) {
        opened.value = true
    }
}, { immediate: true })

function connect() {
    ui.run(() => connections.connect(props.siteId))
}

function share(part) {
    return split.value ? `${part} 1 0` : '1 1 0'
}

function startResize(event) {
    resizing.value = true
    event.currentTarget.setPointerCapture(event.pointerId)
}

function resize(event) {
    if (!resizing.value) {
        return
    }

    const bounds = body.value.getBoundingClientRect()
    const next = (event.clientY - bounds.top) / bounds.height

    ui.setRatio(props.siteId, Math.min(MAX_RATIO, Math.max(MIN_RATIO, next)))
}

function stopResize(event) {
    resizing.value = false
    event.currentTarget.releasePointerCapture(event.pointerId)
    ui.saveView(props.siteId)
}
</script>

<template>
    <section v-if="site !== null" class="flex min-h-0 flex-1 flex-col bg-surface text-fg" :style="settings.environmentStyle(site)">
        <header class="flex items-center gap-3 border-b border-line bg-surface px-3 py-2">
            <span v-if="environment !== null" class="flex items-center gap-1 rounded-xs bg-env px-2 py-1 font-display font-bold text-on-env">
                <i class="fa-regular" :class="`fa-${environment.icon}`"></i>
                {{ environment.name }}
            </span>
            <div class="flex min-w-0 items-center gap-2">
                <button v-if="connected" type="button" class="btn btn-sm btn-icon text-test hover:bg-live hover:text-white" title="Connected. Click to disconnect" @click="connections.disconnect(siteId)"><i class="fa-solid fa-plug"></i></button>
                <button v-else type="button" class="btn btn-sm btn-icon btn-link" :title="connecting ? 'Connecting' : 'Not connected. Click to connect'" :disabled="connecting" @click="connect"><i class="fa-light" :class="connecting ? 'fa-spinner fa-spin' : 'fa-plug-circle-xmark'"></i></button>
                <span class="truncate-x font-mono select-text">{{ address }}</span>
                <i v-if="connected && state.idle" class="fa-solid fa-clock text-live" title="Idle"></i>
            </div>
            <div class="ml-auto flex gap-1">
                <button v-for="option in views" :key="option.id" type="button" class="btn btn-sm btn-link" :class="{ 'btn-active': view === option.id }" @click="ui.setView(siteId, option.id)"><i class="fa-light text-env" :class="option.icon"></i> {{ option.label }}</button>
            </div>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Edit the site" @click="ui.open('site', { site })"><i class="fa-light fa-pen"></i></button>
        </header>
        <div v-if="opened && !connected && !connecting" class="flex items-center gap-3 border-b border-line bg-raised px-3 py-2">
            <i class="fa-solid fa-plug-circle-xmark text-live"></i>
            <span class="select-text">{{ state.message ?? 'The site is disconnected.' }}</span>
            <button type="button" class="btn btn-sm btn-primary" @click="connect">Reconnect</button>
        </div>
        <div v-if="!opened" class="flex flex-1 flex-col items-center justify-center gap-4">
            <i class="fa-light fa-plug text-4xl text-muted"></i>
            <p v-if="state.message" class="max-w-md text-center text-danger select-text">{{ state.message }}</p>
            <button type="button" class="btn btn-primary" :disabled="connecting" @click="connect">{{ connecting ? 'Connecting' : `Connect to ${site.name}` }}</button>
        </div>
        <div v-else ref="body" class="flex min-h-0 flex-1 flex-col" :class="{ 'select-none': resizing }">
            <FilesView v-show="showFiles" class="min-h-0" :style="{ flex: share(ratio) }" :site="site" :connected="connected" />
            <div v-if="split" class="h-1.5 shrink-0 cursor-row-resize touch-none border-y border-line bg-raised hover:bg-soft" :class="{ 'bg-soft': resizing }" title="Drag to resize" @pointerdown="startResize" @pointermove="resize" @pointerup="stopResize" @pointercancel="stopResize"></div>
            <TerminalView v-show="showTerminal" class="min-h-0" :style="{ flex: share(1 - ratio) }" :site="site" :connected="connected" :visible="active && showTerminal" />
        </div>
    </section>
</template>
