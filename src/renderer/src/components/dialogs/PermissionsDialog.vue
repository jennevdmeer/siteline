<script setup>
import { computed, ref } from 'vue'
import { formatAccess, formatMode } from '../../lib/format.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const WHO = [
    { label: 'Owner', shift: 6 },
    { label: 'Group', shift: 3 },
    { label: 'Everyone else', shift: 0 },
]

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const mode = ref(options.mode)
const dirty = computed(() => mode.value !== options.mode)

const WHAT = [
    { label: 'Read', bit: 4 },
    { label: 'Write', bit: 2 },
    { label: options.folder ? 'Open' : 'Run', bit: 1 },
]

function has(who, what) {
    return (mode.value & (what.bit << who.shift)) !== 0
}

function toggle(who, what) {
    mode.value ^= what.bit << who.shift
}
</script>

<template>
    <BaseDialog :title="`Permissions of ${options.name}`" size="modal-sm" :dirty="dirty" @close="ui.close(dialog.id, null)" @submit="ui.close(dialog.id, mode)">
        <div class="grid grid-cols-[minmax(0,1fr)_repeat(3,3.5rem)] items-center gap-x-2 gap-y-3">
            <span></span>
            <span v-for="what in WHAT" :key="what.bit" class="text-center font-display font-semibold">{{ what.label }}</span>
            <template v-for="who in WHO" :key="who.shift">
                <span>{{ who.label }}</span>
                <span v-for="what in WHAT" :key="what.bit" class="flex justify-center">
                    <input type="checkbox" :checked="has(who, what)" :aria-label="`${who.label}: ${what.label}`" @change="toggle(who, what)">
                </span>
            </template>
        </div>
        <span class="form-text font-mono">{{ formatAccess(mode) }} ({{ formatMode(mode) }})</span>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn btn-primary">Apply</button>
        </template>
    </BaseDialog>
</template>
