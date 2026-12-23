<script setup>
import { computed, ref } from 'vue'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const value = ref(options.value ?? '')
const valid = computed(() => value.value !== '' && (options.pattern === undefined || options.pattern.test(value.value)))

function submit() {
    if (valid.value) {
        ui.close(props.dialog.id, value.value)
    }
}
</script>

<template>
    <BaseDialog :title="options.title" size="modal-sm" :dirty="value !== (options.value ?? '')" @close="ui.close(dialog.id, null)" @submit="submit">
        <div class="form-group">
            <label :for="`prompt-${dialog.id}`">{{ options.label }}</label>
            <input :id="`prompt-${dialog.id}`" v-model="value" type="text" autofocus spellcheck="false">
            <span v-if="options.hint" class="form-text">{{ options.hint }}</span>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="!valid">{{ options.confirmLabel ?? 'Save' }}</button>
        </template>
    </BaseDialog>
</template>
