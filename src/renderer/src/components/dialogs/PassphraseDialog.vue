<script setup>
import { computed, ref } from 'vue'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const MIN_LENGTH = 10

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const options = props.dialog.props
const passphrase = ref('')
const repeat = ref('')
const error = ref(null)
const busy = ref(false)

const valid = computed(() => {
    if (!options.create) {
        return passphrase.value !== ''
    }

    return passphrase.value.length >= MIN_LENGTH && passphrase.value === repeat.value
})

async function submit() {
    if (!valid.value || busy.value) {
        return
    }

    busy.value = true
    error.value = null

    try {
        ui.close(props.dialog.id, { result: await options.submit(passphrase.value) })
    } catch (failure) {
        error.value = failure.message
    } finally {
        busy.value = false
    }
}
</script>

<template>
    <BaseDialog :title="options.title" size="modal-sm" :dirty="passphrase !== ''" @close="ui.close(dialog.id, null)" @submit="submit">
        <p v-if="options.message">{{ options.message }}</p>
        <div v-if="error" class="alert alert-live">
            <i class="fa-solid fa-circle-exclamation text-live mt-0.5"></i>
            <span>{{ error }}</span>
        </div>
        <div class="form-group">
            <label :for="`passphrase-${dialog.id}`">Passphrase</label>
            <input :id="`passphrase-${dialog.id}`" v-model="passphrase" type="password" autofocus autocomplete="off">
            <span v-if="options.create" class="form-text">At least {{ MIN_LENGTH }} characters. The file is only as safe as this passphrase.</span>
        </div>
        <div v-if="options.create" class="form-group">
            <label :for="`repeat-${dialog.id}`">Repeat the passphrase</label>
            <input :id="`repeat-${dialog.id}`" v-model="repeat" type="password" autocomplete="off">
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="ui.close(dialog.id, null)">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="!valid || busy">{{ options.confirmLabel }}</button>
        </template>
    </BaseDialog>
</template>
