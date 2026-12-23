<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { api } from '../../api.js'
import { chooseMode } from '../../lib/documents.js'
import { formatSize } from '../../lib/format.js'
import { useSettings } from '../../stores/settings.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const settings = useSettings()
const { site, side, entry } = props.dialog.props
const target = { siteId: site.id, side, path: entry.path }
const where = side === 'remote' ? `on ${site.name}` : 'on this computer'
const area = ref(null)
const mode = ref(props.dialog.props.mode)
const loading = ref(true)
const busy = ref(false)
const dirty = ref(false)
const saved = ref(false)
const offset = ref(0)
const size = ref(0)
const title = computed(() => `${mode.value === 'edit' ? 'Edit' : 'View'} ${entry.name}`)
let stamp = null

async function load(next) {
    loading.value = true

    const opened = await ui.run(() => api.files.open({ ...target, mode: next }))

    loading.value = false

    if (opened === undefined) {
        return false
    }

    mode.value = next
    stamp = { eol: opened.eol, mtime: opened.mtime, size: opened.size }
    offset.value = opened.offset
    size.value = opened.size
    dirty.value = false

    await nextTick()

    area.value.value = opened.content
    area.value.scrollTop = opened.offset > 0 ? area.value.scrollHeight : 0
    area.value.focus()

    return true
}

async function loadEarlier() {
    busy.value = true

    const earlier = await ui.run(() => api.files.readEarlier({ ...target, before: offset.value }))

    busy.value = false

    if (earlier === undefined) {
        return
    }

    const height = area.value.scrollHeight

    area.value.value = earlier.content + area.value.value
    area.value.scrollTop += area.value.scrollHeight - height
    offset.value = earlier.offset
}

async function edit() {
    const chosen = await chooseMode({ entry: { ...entry, size: size.value }, side, mode: 'edit', viewing: true })

    if (chosen === 'edit') {
        await load('edit')
    }
}

async function write(overwrite) {
    busy.value = true

    const result = await ui.run(() => api.files.save({
        ...target,
        content: area.value.value,
        eol: stamp.eol,
        mtime: stamp.mtime,
        size: stamp.size,
        overwrite,
    }))

    busy.value = false

    if (result === undefined) {
        return
    }

    if (result.saved) {
        stamp = { ...stamp, mtime: result.mtime, size: result.size }
        size.value = result.size
        dirty.value = false
        saved.value = true
        ui.toast(`${entry.name} is saved`)

        return
    }

    const choice = await ui.open('choice', {
        title: `${entry.name} changed ${where}`,
        message: 'It is not the file that was opened here any more. Overwrite it with this text, or reload it and lose the changes made here.',
        cancelLabel: 'Keep editing',
        choices: [
            { value: 'reload', label: 'Reload', kind: 'secondary' },
            { value: 'overwrite', label: 'Overwrite', kind: 'danger' },
        ],
    })

    if (choice === 'overwrite') {
        await write(true)
    } else if (choice === 'reload') {
        await load('edit')
    }
}

async function save() {
    if (mode.value !== 'edit' || !dirty.value || busy.value || loading.value) {
        return
    }

    const guard = side === 'remote' ? settings.guardOf(site, 'overwrite') : null

    if (guard !== null && !(await ui.confirm({ title: `Save ${entry.name} ${where}?`, guard, confirmLabel: 'Save', danger: true }))) {
        return
    }

    await write(false)
}

async function close() {
    if (dirty.value) {
        const discard = await ui.confirm({
            title: 'Discard the changes?',
            confirmLabel: 'Discard',
            cancelLabel: 'Keep editing',
            danger: true,
        })

        if (!discard) {
            return
        }
    }

    ui.close(props.dialog.id, saved.value)
}

async function remove() {
    const confirmed = await ui.confirm({
        title: side === 'remote' ? `Delete ${entry.name} from ${site.name}?` : `Move ${entry.name} to the bin?`,
        message: dirty.value ? 'The changes made here are lost.' : undefined,
        guard: side === 'remote' ? settings.guardOf(site, 'remove') : null,
        confirmLabel: 'Delete',
        danger: true,
    })

    if (!confirmed) {
        return
    }

    busy.value = true

    const removed = await ui.run(async () => {
        await api.files.remove({ siteId: site.id, side, paths: [entry.path] })

        return true
    })

    busy.value = false

    if (removed) {
        ui.close(props.dialog.id, true)
    }
}

function onKeydown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault()
        save()
    } else if (event.key === 'Tab' && mode.value === 'edit' && event.target === area.value && !event.ctrlKey && !event.altKey && !event.shiftKey) {
        event.preventDefault()
        document.execCommand('insertText', false, '\t')
    }
}

onMounted(async () => {
    if (!(await load(mode.value))) {
        ui.close(props.dialog.id, false)
    }
})
</script>

<template>
    <BaseDialog :title="title" size="modal-full" :dirty="dirty" @close="close" @submit="save">
        <div class="flex min-h-0 flex-1 flex-col gap-2" @keydown="onKeydown">
            <div class="flex flex-wrap items-center gap-3">
                <span class="truncate-x font-mono text-muted select-text" :title="entry.path">{{ entry.path }}</span>
                <span v-if="loading" class="text-muted">Loading...</span>
                <template v-else-if="mode === 'view' && offset > 0">
                    <span class="text-muted">Showing the last {{ formatSize(size - offset) }} of {{ formatSize(size) }}.</span>
                    <button type="button" class="btn btn-sm btn-secondary" :disabled="busy" @click="loadEarlier"><i class="fa-light fa-arrow-up"></i> Load earlier</button>
                </template>
            </div>
            <textarea ref="area" class="min-h-0 flex-1 field-sizing-fixed" wrap="off" spellcheck="false" :readonly="mode === 'view' || busy || loading" :aria-label="entry.name" @input="dirty = true"></textarea>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white mr-auto" :disabled="busy || loading" @click="remove"><i class="fa-light fa-trash"></i> Delete</button>
            <button type="button" class="btn btn-white" @click="close">Close</button>
            <template v-if="mode === 'view'">
                <button type="button" class="btn btn-secondary" :disabled="busy || loading" @click="load('view')"><i class="fa-light fa-rotate"></i> Reload</button>
                <button type="button" class="btn btn-primary" :disabled="busy || loading" @click="edit"><i class="fa-light fa-pen"></i> Edit</button>
            </template>
            <button v-else type="submit" class="btn btn-primary" :disabled="!dirty || busy || loading">Save</button>
        </template>
    </BaseDialog>
</template>
