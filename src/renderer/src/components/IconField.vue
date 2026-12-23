<script setup>
import { computed, nextTick, ref, useId } from 'vue'

const RESULT_LIMIT = 240

const model = defineModel({ type: String, required: true })

const id = useId()
const anchor = `--icon-${id.replace(/[^a-z0-9]/gi, '')}`
const panel = ref(null)
const input = ref(null)
const query = ref('')
const icons = ref([])

const matches = computed(() => {
    const words = query.value.toLowerCase().split(/\s+/).filter((word) => word !== '')
    const found = []

    for (const [name, text] of icons.value) {
        if (words.every((word) => name.includes(word) || text.includes(word))) {
            found.push(name)

            if (found.length === RESULT_LIMIT) {
                break
            }
        }
    }

    return found
})

async function onToggle(event) {
    if (event.newState !== 'open') {
        return
    }

    if (icons.value.length === 0) {
        icons.value = (await import('virtual:fa-icons')).default
    }

    query.value = ''
    await nextTick()
    input.value.focus()
}

function choose(name) {
    model.value = name
    panel.value.hidePopover()
}
</script>

<template>
    <button type="button" class="flex min-h-9 w-11 items-center justify-center rounded-xs border border-field-line bg-surface hover:border-accent" :style="{ anchorName: anchor }" :title="`Icon: ${model}. Click to choose another`" @click="panel.togglePopover()">
        <i class="fa-regular fa-fw" :class="`fa-${model}`"></i>
    </button>
    <div ref="panel" popover class="anchored h-80 w-96 flex-col gap-2 rounded-xs border border-line bg-surface p-3 text-fg shadow-lg open:flex" :style="{ positionAnchor: anchor }" @toggle="onToggle">
        <input ref="input" v-model="query" type="text" placeholder="Search the icons" spellcheck="false" aria-label="Search the icons" @keydown.enter.prevent="matches.length > 0 && choose(matches[0])">
        <div class="grid min-h-0 flex-1 grid-cols-8 content-start gap-1 overflow-y-auto">
            <button v-for="name in matches" :key="name" type="button" class="flex aspect-square items-center justify-center rounded-xs text-lg hover:bg-soft hover:text-on-soft" :class="{ 'bg-soft text-on-soft': name === model }" :title="name" @click="choose(name)"><i class="fa-regular" :class="`fa-${name}`"></i></button>
        </div>
        <span class="text-muted">{{ matches.length === RESULT_LIMIT ? `The first ${RESULT_LIMIT} matches. Type to narrow down.` : `${matches.length} icons` }}</span>
    </div>
</template>
