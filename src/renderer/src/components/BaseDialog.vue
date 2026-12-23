<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const props = defineProps({
    title: { type: String, required: true },
    size: { type: String, default: '' },
    dirty: { type: Boolean, default: false },
    locked: { type: Boolean, default: false },
    novalidate: { type: Boolean, default: false },
    sidebar: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])
const element = ref(null)
const refused = ref(false)
let pressedOutside = false
let opener = null

function dismiss() {
    if (props.dirty || props.locked) {
        refused.value = true

        return
    }

    emit('close')
}

function onKeydown(event) {
    if (event.key === 'Escape' && element.value.querySelector(':popover-open') === null) {
        event.preventDefault()
        event.stopPropagation()
        dismiss()
    }
}

function onPointerDown(event) {
    pressedOutside = event.target === element.value
}

function onClick(event) {
    if (pressedOutside && event.target === element.value) {
        dismiss()
    }

    pressedOutside = false
}

onMounted(() => {
    opener = document.activeElement
    element.value.showModal()
})

onUnmounted(() => {
    if (opener !== null && opener.isConnected) {
        opener.focus()
    }
})
</script>

<template>
    <dialog ref="element" class="modal" :aria-label="title" :class="[size, { 'modal-refused': refused }]" closedby="none" @keydown="onKeydown" @pointerdown="onPointerDown" @click="onClick" @animationend="refused = false">
        <form class="flex min-h-0 flex-1 flex-col" :novalidate="novalidate" @submit.prevent="emit('submit')">
            <div v-if="sidebar" class="flex min-h-0 flex-1">
                <slot />
            </div>
            <template v-else>
                <div class="modal-header">
                    <h2>{{ title }}</h2>
                </div>
                <div class="modal-body">
                    <slot />
                </div>
            </template>
            <div class="modal-actions">
                <slot name="actions" />
            </div>
        </form>
    </dialog>
</template>
