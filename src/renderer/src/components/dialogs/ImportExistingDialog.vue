<script setup>
import { plural } from '../../lib/format.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const names = props.dialog.props.names
</script>

<template>
    <BaseDialog :title="`${plural(names.length, 'site')} already exist${names.length === 1 ? 's' : ''}`" locked @close="ui.close(dialog.id, null)" @submit="ui.close(dialog.id, 'skip')">
        <p>Overwriting replaces their settings and stored passwords with the ones in the file.</p>
        <div class="max-h-60 overflow-y-auto rounded-xs border border-line px-3 py-2 select-text">
            <div v-for="name in names" :key="name">{{ name }}</div>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel the import</button>
            <button type="button" class="btn btn-danger" @click="ui.close(dialog.id, 'overwrite')">Overwrite them</button>
            <button type="submit" class="btn btn-primary" autofocus>Keep mine</button>
        </template>
    </BaseDialog>
</template>
