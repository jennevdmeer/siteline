<script setup>
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const changed = props.dialog.type === 'hostkey-changed'
</script>

<template>
    <BaseDialog :title="changed ? 'The host key has changed' : 'Unknown host key'" :locked="changed" @close="ui.close(dialog.id, false)" @submit="ui.close(dialog.id, changed ? false : true)">
        <div v-if="changed" class="alert alert-live">
            <i class="fa-solid fa-triangle-exclamation text-live mt-0.5"></i>
            <span>{{ options.result.host }}:{{ options.result.port }} presents a different key than the one stored. Someone may be intercepting the connection, or the server was reinstalled. The connection is blocked.</span>
        </div>
        <p v-else>This is the first connection to {{ options.result.host }}:{{ options.result.port }}. Check the fingerprint against the server before trusting it.</p>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 select-text">
            <template v-if="changed">
                <dt class="text-muted">Stored</dt>
                <dd class="font-mono break-all">{{ options.result.stored.algorithm }} {{ options.result.stored.fingerprint }}</dd>
            </template>
            <dt class="text-muted">{{ changed ? 'Received' : 'Fingerprint' }}</dt>
            <dd class="font-mono break-all">{{ options.result.received.algorithm }} {{ options.result.received.fingerprint }}</dd>
        </dl>
        <template #actions>
            <template v-if="changed">
                <button type="button" class="btn btn-white" @click="ui.close(dialog.id, true)">Remove the stored key</button>
                <button type="submit" class="btn btn-primary" autofocus>Stay disconnected</button>
            </template>
            <template v-else>
                <button type="button" class="btn btn-white" @click="ui.close(dialog.id, false)">Cancel</button>
                <button type="submit" class="btn btn-primary">Trust and connect</button>
            </template>
        </template>
    </BaseDialog>
</template>
