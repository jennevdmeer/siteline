<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useTransfers } from '../stores/transfers.js'
import { useUi } from '../stores/ui.js'
import FilePane from './FilePane.vue'

const REFRESH_DELAY = 600

const props = defineProps({
    site: { type: Object, required: true },
    connected: { type: Boolean, required: true },
})

const ui = useUi()
const transfers = useTransfers()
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
    <div class="@container flex min-h-0 min-w-0">
        <div class="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-2 gap-px bg-line @5xl:grid-cols-2 @5xl:grid-rows-1">
            <FilePane ref="localPane" :site="site" side="local" :ready="true" @send="start('upload', $event.entries, remotePane.path)" @receive="start('download', $event.entries, $event.targetDir)" />
            <FilePane ref="remotePane" :site="site" side="remote" :ready="connected" @send="start('download', $event.entries, localPane.path)" @receive="start('upload', $event.entries, $event.targetDir)" />
        </div>
    </div>
</template>
