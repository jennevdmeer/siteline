<script setup>
import { ref } from 'vue'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const password = ref('')
const save = ref(options.save)

function submit() {
    if (password.value !== '') {
        ui.close(props.dialog.id, { password: password.value, save: save.value })
    }
}
</script>

<template>
    <BaseDialog :title="`Password for ${options.site.name}`" size="modal-sm" :dirty="password !== ''" @close="ui.close(dialog.id, null)" @submit="submit">
        <div class="alert">
            <i class="fa-solid fa-key mt-0.5"></i>
            <span>{{ options.message }}</span>
        </div>
        <div class="form-group">
            <label :for="`password-${dialog.id}`">Password for {{ options.site.username }}@{{ options.site.host }}</label>
            <input :id="`password-${dialog.id}`" v-model="password" type="password" autofocus autocomplete="off">
        </div>
        <div class="form-check">
            <input :id="`save-${dialog.id}`" v-model="save" type="checkbox">
            <label :for="`save-${dialog.id}`">Save password</label>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="password === ''">Connect</button>
        </template>
    </BaseDialog>
</template>
