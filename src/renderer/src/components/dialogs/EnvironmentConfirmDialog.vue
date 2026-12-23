<script setup>
import { computed, reactive } from 'vue'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const CASES = [
    { id: 'remove', label: 'Deleting', detail: 'Deleting files or folders on the site, and deleting the site itself. The question is always asked; this adds the warning to it.' },
    { id: 'overwrite', label: 'Overwriting', detail: 'An upload that replaces files on the site. The question is always asked; this adds the warning to it.' },
    { id: 'upload', label: 'Uploading a folder', detail: 'The folder options are always shown; this adds the warning to them.' },
    { id: 'paste', label: 'Pasting several lines', detail: 'Pasting more than one line into the terminal. Without this, a paste goes straight in.' },
]

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const form = reactive({ ...options.confirm })
const dirty = computed(() => CASES.some((item) => form[item.id] !== options.confirm[item.id]))
</script>

<template>
    <BaseDialog :title="`Ask first on ${options.name || 'this environment'}`" :dirty="dirty" @close="ui.close(dialog.id, null)" @submit="ui.close(dialog.id, { ...form })">
        <p class="form-text">A warning names the site and its environment in the question, and turns the confirm button red.</p>
        <div v-for="item in CASES" :key="item.id" class="flex items-start gap-3">
            <input :id="`ask-${dialog.id}-${item.id}`" v-model="form[item.id]" type="checkbox" class="mt-0.5">
            <span class="flex flex-col">
                <label :for="`ask-${dialog.id}-${item.id}`">{{ item.label }}</label>
                <span class="form-text">{{ item.detail }}</span>
            </span>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn btn-primary">Apply</button>
        </template>
    </BaseDialog>
</template>
