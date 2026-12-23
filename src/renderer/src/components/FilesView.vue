<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../api.js'
import { mirrorStep } from '../lib/paths.js'
import { useSettings } from '../stores/settings.js'
import { useTransfers } from '../stores/transfers.js'
import { useUi } from '../stores/ui.js'
import FilePane from './FilePane.vue'

const REFRESH_DELAY = 600

const props = defineProps({
    site: { type: Object, required: true },
    connected: { type: Boolean, required: true },
})

const ui = useUi()
const settings = useSettings()
const transfers = useTransfers()
const synced = ref(settings.data.syncBrowsing[props.site.id] === true)
const localPane = ref(null)
const remotePane = ref(null)
let timer = null

function start(direction, entries, targetDir) {
    if (!props.connected) {
        ui.toast('Connect the site before transferring files', 'warning')

        return
    }

    if (typeof targetDir !== 'string' || targetDir === '') {
        ui.toast('Open a folder to transfer to first', 'warning')

        return
    }

    ui.run(() => transfers.start({
        site: props.site,
        direction,
        sources: entries.map((entry) => entry.path),
        hasFolder: entries.some((entry) => entry.folder),
        targetDir,
    }))
}

function setSynced(on) {
    synced.value = on

    ui.run(async () => {
        settings.data = await api.settings.rememberSync({ siteId: props.site.id, on })
    })
}

async function onNavigate(side, { from, to }) {
    if (!synced.value || !props.connected) {
        return
    }

    const windows = settings.info.platform === 'win32'
    const other = side === 'local' ? remotePane.value : localPane.value
    const target = mirrorStep({
        from,
        to,
        fromWindows: windows && side === 'local',
        other: other.path ?? '',
        otherWindows: windows && side === 'remote',
    })

    if (target !== null && await other.follow(target)) {
        return
    }

    setSynced(false)
    other.refresh()
    ui.toast('The other side has no matching folder. Synchronized browsing is off', 'warning')
}

watch(() => transfers.doneFor(props.site.id), (count, before) => {
    if (count <= before) {
        return
    }

    clearTimeout(timer)
    timer = setTimeout(() => {
        localPane.value?.refresh()

        if (props.connected) {
            remotePane.value?.refresh()
        }
    }, REFRESH_DELAY)
})

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
    <div class="@container flex min-h-0 min-w-0 flex-col">
        <div class="flex items-center gap-1 border-b border-line bg-surface px-2 py-1">
            <button type="button" class="btn btn-sm btn-link" :class="{ 'btn-active': synced }" :aria-pressed="synced" :disabled="!connected" @click="setSynced(!synced)"><i class="fa-light fa-link"></i> Synchronized browsing</button>
        </div>
        <div class="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-2 gap-px bg-line @5xl:grid-cols-2 @5xl:grid-rows-1">
            <FilePane ref="localPane" :site="site" side="local" :ready="true" @send="start('upload', $event.entries, remotePane.path)" @receive="start('download', $event.entries, $event.targetDir)" @navigate="onNavigate('local', $event)" />
            <FilePane ref="remotePane" :site="site" side="remote" :ready="connected" @send="start('download', $event.entries, localPane.path)" @receive="start('upload', $event.entries, $event.targetDir)" @navigate="onNavigate('remote', $event)" />
        </div>
    </div>
</template>
