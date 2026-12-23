<script setup>
import { nextTick, ref, watch } from 'vue'
import { useUi } from '../stores/ui.js'

const ui = useUi()
const element = ref(null)

const icons = {
    info: 'fa-circle-info text-accent',
    warning: 'fa-clock text-live',
    error: 'fa-circle-exclamation text-live',
}

watch(() => [ui.toasts.length, ui.dialogs.length], async () => {
    await nextTick()

    if (element.value.matches(':popover-open')) {
        element.value.hidePopover()
    }

    if (ui.toasts.length > 0) {
        element.value.showPopover()
    }
})
</script>

<template>
    <div ref="element" popover="manual" class="inset-auto right-4 bottom-12 m-0 w-80 flex-col gap-2 overflow-visible bg-transparent p-0 open:flex">
        <button v-for="toast in ui.toasts" :key="toast.id" type="button" class="flex items-start gap-2 rounded-xs border border-line bg-surface p-3 text-left text-fg shadow-lg" @click="ui.dismiss(toast.id)">
            <i class="fa-solid mt-0.5" :class="icons[toast.kind]"></i>
            <span class="min-w-0 break-words">{{ toast.message }}</span>
        </button>
    </div>
</template>
