<script setup>
import { nextTick, ref } from 'vue'

const EDGE = 8

const element = ref(null)
const items = ref([])
const position = ref({ left: '0px', top: '0px' })

async function open(event, next) {
    items.value = next
    position.value = { left: `${event.clientX}px`, top: `${event.clientY}px` }
    element.value.hidePopover()

    await nextTick()

    element.value.showPopover()

    const box = element.value.getBoundingClientRect()

    position.value = {
        left: `${Math.max(EDGE, Math.min(event.clientX, window.innerWidth - box.width - EDGE))}px`,
        top: `${Math.max(EDGE, Math.min(event.clientY, window.innerHeight - box.height - EDGE))}px`,
    }
}

function choose(item) {
    element.value.hidePopover()
    item.action()
}

defineExpose({ open })
</script>

<template>
    <div ref="element" popover class="inset-auto m-0 w-48 flex-col rounded-xs border border-line bg-surface p-1 text-fg shadow-lg open:flex" :style="position" @contextmenu.prevent>
        <template v-for="(item, index) in items" :key="index">
            <div v-if="item === null" class="my-1 border-t border-line"></div>
            <button v-else type="button" class="btn btn-link justify-start" :disabled="item.disabled" @click="choose(item)"><i class="fa-light fa-fw" :class="item.icon"></i> {{ item.label }}</button>
        </template>
    </div>
</template>
