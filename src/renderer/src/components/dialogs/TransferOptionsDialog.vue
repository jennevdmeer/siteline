<script setup>
import { ref } from 'vue'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'
import EnvironmentAlert from '../EnvironmentAlert.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const uploading = options.direction === 'upload'
const skipHidden = ref(options.options.skipHidden)
const useIgnoreList = ref(options.options.useIgnoreList)

function submit() {
    ui.close(props.dialog.id, { skipHidden: skipHidden.value, useIgnoreList: useIgnoreList.value })
}
</script>

<template>
    <BaseDialog :title="uploading ? `Upload a folder to ${options.site.name}` : `Download a folder from ${options.site.name}`" size="modal-sm" @close="ui.close(dialog.id, null)" @submit="submit">
        <EnvironmentAlert v-if="options.guard" :guard="options.guard" />
        <div class="form-check">
            <input :id="`hidden-${dialog.id}`" v-model="skipHidden" type="checkbox">
            <label :for="`hidden-${dialog.id}`">Skip hidden files</label>
        </div>
        <div class="form-check">
            <input :id="`ignore-${dialog.id}`" v-model="useIgnoreList" type="checkbox">
            <label :for="`ignore-${dialog.id}`">Skip the names on the ignore list</label>
        </div>
        <p class="form-text font-mono select-text">{{ options.ignoreList.join(', ') }}</p>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn" :class="options.guard ? 'btn-danger' : 'btn-primary'" autofocus>{{ uploading ? 'Upload' : 'Download' }}</button>
        </template>
    </BaseDialog>
</template>
