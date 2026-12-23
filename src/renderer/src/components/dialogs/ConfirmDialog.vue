<script setup>
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'
import EnvironmentAlert from '../EnvironmentAlert.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
</script>

<template>
    <BaseDialog :title="options.title" size="modal-sm" @close="ui.close(dialog.id, false)" @submit="ui.close(dialog.id, true)">
        <EnvironmentAlert v-if="options.guard" :guard="options.guard" />
        <p v-if="options.message" class="select-text">{{ options.message }}</p>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, false)">{{ options.cancelLabel ?? 'Cancel' }}</button>
            <button type="submit" class="btn" :class="options.danger ? 'btn-danger' : 'btn-primary'" autofocus>{{ options.confirmLabel ?? 'OK' }}</button>
        </template>
    </BaseDialog>
</template>
