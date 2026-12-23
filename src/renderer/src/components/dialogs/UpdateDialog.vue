<script setup>
import { computed } from 'vue'
import { useUi } from '../../stores/ui.js'
import { useUpdates } from '../../stores/updates.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const updates = useUpdates()
const state = computed(() => updates.state)
const title = computed(() => (state.value.version === null ? 'Update' : `Siteline ${state.value.version}`))

function close() {
    ui.close(props.dialog.id)
}

function submit() {
    if (state.value.status === 'available') {
        ui.run(() => updates.download())
    } else if (state.value.status === 'ready') {
        ui.run(() => updates.install())
    } else {
        close()
    }
}

async function skip() {
    await ui.run(() => updates.skip())
    close()
}
</script>

<template>
    <BaseDialog :title="title" @close="close" @submit="submit">
        <p v-if="state.status === 'available'">A new version of Siteline is available.</p>
        <template v-else-if="state.status === 'downloading'">
            <p>Downloading the update: {{ state.progress ?? 0 }}%</p>
            <span class="h-1.5 shrink-0 overflow-hidden rounded-full bg-raised">
                <span class="block h-full bg-primary" :style="{ width: `${state.progress ?? 0}%` }"></span>
            </span>
        </template>
        <p v-else-if="state.status === 'ready'">The update is downloaded. Siteline closes, installs it and opens again.</p>
        <p v-else class="select-text" :class="state.status === 'error' ? 'text-danger' : 'text-muted'">{{ updates.text }}</p>
        <div v-if="state.notes" class="max-h-64 shrink-0 overflow-y-auto rounded-xs bg-page p-3 whitespace-pre-wrap select-text">{{ state.notes }}</div>
        <template #actions>
            <template v-if="state.status === 'available'">
                <button type="button" class="btn btn-white" @click="skip">Skip this version</button>
                <button type="submit" class="btn btn-primary" autofocus><i class="fa-light fa-download"></i> Download</button>
            </template>
            <button v-else-if="state.status === 'downloading'" type="button" class="btn btn-white" @click="close">Hide</button>
            <template v-else-if="state.status === 'ready'">
                <button type="button" class="btn btn-white" @click="close">Later</button>
                <button type="submit" class="btn btn-primary"><i class="fa-light fa-rotate"></i> Restart and install</button>
            </template>
            <button v-else type="button" class="btn btn-white" @click="close">Close</button>
        </template>
    </BaseDialog>
</template>
