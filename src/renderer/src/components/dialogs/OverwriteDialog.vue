<script setup>
import { plural } from '../../lib/format.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'
import EnvironmentAlert from '../EnvironmentAlert.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const checked = options.checked
const where = options.direction === 'upload' ? `on ${options.site.name}` : 'on this computer'
const hidden = checked.existingCount - checked.existing.length
</script>

<template>
    <BaseDialog :title="`Overwrite ${plural(checked.existingCount, 'file')} ${where}?`" locked @close="ui.close(dialog.id, null)" @submit="ui.close(dialog.id, 'overwrite')">
        <EnvironmentAlert v-if="options.guard" :guard="options.guard" />
        <div class="max-h-60 overflow-y-auto rounded-xs border border-line px-3 py-2 font-mono select-text">
            <div v-for="name in checked.existing" :key="name" class="break-all">{{ name }}</div>
            <div v-if="hidden > 0" class="text-muted">And {{ hidden }} more.</div>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel the transfer</button>
            <button type="button" class="btn btn-secondary" @click="ui.close(dialog.id, 'skip')">Skip existing</button>
            <button type="submit" class="btn" :class="options.guard ? 'btn-danger' : 'btn-primary'">Overwrite</button>
        </template>
    </BaseDialog>
</template>
