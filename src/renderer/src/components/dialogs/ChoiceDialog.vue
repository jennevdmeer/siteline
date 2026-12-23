<script setup>
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'
import EnvironmentAlert from '../EnvironmentAlert.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
</script>

<template>
    <BaseDialog :title="options.title" @close="ui.close(dialog.id, null)">
        <EnvironmentAlert v-if="options.guard" :guard="options.guard" />
        <p v-if="options.message" class="select-text">{{ options.message }}</p>
        <template #actions>
            <button type="button" class="btn btn-white" autofocus @click="ui.close(dialog.id, null)">{{ options.cancelLabel ?? 'Cancel' }}</button>
            <button v-for="choice in options.choices" :key="choice.value" type="button" class="btn" :class="`btn-${choice.kind ?? 'secondary'}`" @click="ui.close(dialog.id, choice.value)">{{ choice.label }}</button>
        </template>
    </BaseDialog>
</template>
