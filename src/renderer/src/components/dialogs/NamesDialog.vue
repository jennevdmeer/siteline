<script setup>
import { plural } from '../../lib/format.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const plan = props.dialog.props.plan
const hidden = plan.problemCount - plan.problems.length
</script>

<template>
    <BaseDialog :title="`${plural(plan.problemCount, 'name')} cannot be used on this computer`" size="modal-lg" locked @close="ui.close(dialog.id, null)" @submit="ui.close(dialog.id, 'rename')">
        <p>These names are not allowed here, or differ from another name only in upper and lower case.</p>
        <div class="max-h-72 overflow-y-auto rounded-xs border border-line select-text">
            <div v-for="problem in plan.problems" :key="problem.path" class="grid grid-cols-2 gap-4 border-b border-line px-3 py-1 font-mono last:border-b-0">
                <span class="break-all">{{ problem.path }}</span>
                <span class="break-all text-accent">{{ problem.proposed }}</span>
            </div>
        </div>
        <p v-if="hidden > 0" class="form-text">And {{ hidden }} more.</p>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel the transfer</button>
            <button type="button" class="btn btn-secondary" @click="ui.close(dialog.id, 'skip')">Skip all</button>
            <button type="submit" class="btn btn-primary" autofocus>Rename all</button>
        </template>
    </BaseDialog>
</template>
