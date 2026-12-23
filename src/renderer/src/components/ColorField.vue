<script setup>
import { computed, ref, useId, watch } from 'vue'

const PALETTE = [
    ['#ffffff', '#f1f5f9', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#000000'],
    ['#fecaca', '#fed7aa', '#fde68a', '#d9f99d', '#a7f3d0', '#99f6e4', '#bae6fd', '#c7d2fe', '#e9d5ff', '#fbcfe8'],
    ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899'],
    ['#dc2626', '#ea580c', '#d97706', '#65a30d', '#059669', '#0d9488', '#0284c7', '#4f46e5', '#9333ea', '#db2777'],
    ['#991b1b', '#9a3412', '#92400e', '#3f6212', '#065f46', '#115e59', '#075985', '#3730a3', '#6b21a8', '#9d174d'],
]
const HEX = /^#[0-9a-f]{6}$/i

const model = defineModel({ type: String, required: true })

defineProps({ label: { type: String, required: true } })

const id = useId()
const anchor = `--color-${id.replace(/[^a-z0-9]/gi, '')}`
const panel = ref(null)
const typed = ref(model.value)
const valid = computed(() => HEX.test(typed.value))

watch(model, (value) => {
    typed.value = value
})

function choose(color) {
    model.value = color
    panel.value.hidePopover()
}

function onInput() {
    if (valid.value) {
        model.value = typed.value.toLowerCase()
    }
}
</script>

<template>
    <button type="button" class="flex min-h-9 items-center gap-2 rounded-xs border border-field-line bg-surface px-2 hover:border-accent" :style="{ anchorName: anchor }" :title="label" @click="panel.togglePopover()">
        <span class="size-5 rounded-xs border border-field-line" :style="{ background: model }"></span>
        <span class="text-muted">{{ label }}</span>
    </button>
    <div ref="panel" popover class="anchored w-64 flex-col gap-3 rounded-xs border border-line bg-surface p-3 text-fg shadow-lg open:flex" :style="{ positionAnchor: anchor }">
        <div class="flex flex-col gap-1">
            <div v-for="(row, index) in PALETTE" :key="index" class="grid grid-cols-10 gap-1">
                <button v-for="color in row" :key="color" type="button" class="aspect-square rounded-xs border" :class="color === model ? 'border-accent ring-2 ring-accent' : 'border-field-line'" :style="{ background: color }" :title="color" @click="choose(color)"></button>
            </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
            <input v-model="typed" type="text" class="font-mono" maxlength="7" spellcheck="false" :aria-label="`${label} as a hex colour`" :class="{ 'border-danger': !valid }" @input="onInput" @keydown.enter.prevent="valid && panel.hidePopover()">
            <input v-model="model" type="color" class="h-full w-full" :aria-label="`${label}, any colour`" title="Any colour">
        </div>
    </div>
</template>
