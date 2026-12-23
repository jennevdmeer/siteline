<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../api.js'
import { clearDrag, drag } from '../lib/drag.js'
import { formatMode, formatSize, formatTime, plural } from '../lib/format.js'
import { useSettings } from '../stores/settings.js'
import { useUi } from '../stores/ui.js'

const props = defineProps({
    site: { type: Object, required: true },
    side: { type: String, required: true },
    ready: { type: Boolean, required: true },
})

const emit = defineEmits(['send', 'receive'])
const ui = useUi()
const settings = useSettings()
const remote = props.side === 'remote'
const path = ref(null)
const parent = ref(null)
const entries = ref([])
const loading = ref(false)
const error = ref(null)
const address = ref('')
const selected = ref(new Set())
const anchor = ref(null)
const showHidden = ref(false)
const sortKey = ref('name')
const ascending = ref(true)
const dropTarget = ref(null)

const visible = computed(() => {
    const direction = ascending.value ? 1 : -1
    const list = entries.value.filter((entry) => showHidden.value || !entry.name.startsWith('.'))

    return list.sort((a, b) => {
        const folders = isFolder(b) - isFolder(a)

        if (folders !== 0) {
            return folders
        }

        if (sortKey.value === 'name') {
            return direction * a.name.localeCompare(b.name, undefined, { numeric: true })
        }

        return direction * (a[sortKey.value] - b[sortKey.value]) || a.name.localeCompare(b.name)
    })
})

const chosen = computed(() => visible.value.filter((entry) => selected.value.has(entry.path)))
const single = computed(() => (chosen.value.length === 1 ? chosen.value[0] : null))

function isFolder(entry) {
    return entry.type === 'dir' || entry.linkTo === 'dir'
}

function icon(entry) {
    if (entry.type === 'link') {
        return 'fa-light fa-link text-muted'
    }

    return isFolder(entry) ? 'fa-solid fa-folder text-accent' : 'fa-light fa-file text-muted'
}

function target() {
    return { siteId: props.site.id, side: props.side }
}

async function load(next) {
    if (!props.ready) {
        return false
    }

    loading.value = true
    error.value = null

    try {
        const listing = await api.files.list({ ...target(), path: next })
        const kept = listing.path === path.value
            ? listing.entries.filter((entry) => selected.value.has(entry.path)).map((entry) => entry.path)
            : []

        path.value = listing.path
        parent.value = listing.parent
        entries.value = listing.entries
        address.value = listing.path
        selected.value = new Set(kept)
        anchor.value = kept.includes(anchor.value) ? anchor.value : null

        return true
    } catch (failure) {
        error.value = failure.message

        return false
    } finally {
        loading.value = false
    }
}

async function loadInitial() {
    const candidates = [
        settings.data.lastDirs[props.site.id]?.[props.side],
        remote ? props.site.remoteDir : props.site.localDir,
    ].filter((candidate) => typeof candidate === 'string' && candidate !== '')

    for (const candidate of candidates) {
        if (await load(candidate)) {
            return
        }
    }

    await load(null)
}

function refresh() {
    return path.value === null ? loadInitial() : load(path.value)
}

function open(entry) {
    if (isFolder(entry)) {
        load(entry.path)
    } else if (entry.type === 'file') {
        emit('send', { entries: [plain(entry)] })
    }
}

function plain(entry) {
    return { path: entry.path, name: entry.name, folder: isFolder(entry) && entry.type === 'dir', type: entry.type }
}

function select(entry, event) {
    const next = new Set(event.ctrlKey || event.metaKey ? selected.value : [])

    if (event.shiftKey && anchor.value !== null) {
        const paths = visible.value.map((candidate) => candidate.path)
        const from = paths.indexOf(anchor.value)
        const to = paths.indexOf(entry.path)

        for (const candidate of paths.slice(Math.min(from, to), Math.max(from, to) + 1)) {
            next.add(candidate)
        }
    } else if ((event.ctrlKey || event.metaKey) && next.has(entry.path)) {
        next.delete(entry.path)
    } else {
        next.add(entry.path)
        anchor.value = entry.path
    }

    selected.value = next
}

function sortBy(key) {
    if (sortKey.value === key) {
        ascending.value = !ascending.value
    } else {
        sortKey.value = key
        ascending.value = true
    }
}

async function act(task) {
    const done = await ui.run(async () => {
        await task()

        return true
    })

    if (done) {
        await refresh()
    }
}

async function rename() {
    const entry = single.value

    if (entry === null) {
        return
    }

    const name = await ui.open('prompt', { title: `Rename ${entry.name}`, label: 'Name', value: entry.name, confirmLabel: 'Rename' })

    if (name !== null && name !== entry.name) {
        await act(() => api.files.rename({ ...target(), path: entry.path, name }))
    }
}

async function create(kind) {
    const folder = kind === 'folder'
    const name = await ui.open('prompt', { title: folder ? 'New folder' : 'New file', label: 'Name', confirmLabel: 'Create' })

    if (name !== null) {
        await act(() => (folder ? api.files.makeDir : api.files.makeFile)({ ...target(), dir: path.value, name }))
    }
}

async function remove() {
    const items = chosen.value

    if (items.length === 0) {
        return
    }

    const what = items.length === 1 ? items[0].name : plural(items.length, 'item')
    const confirmed = await ui.confirm({
        title: remote ? `Delete ${what} from ${props.site.name}?` : `Move ${what} to the bin?`,
        message: items.some(isFolder) ? 'Folders are deleted with everything in them.' : undefined,
        guard: remote ? settings.guardOf(props.site, 'remove') : null,
        confirmLabel: 'Delete',
        danger: true,
    })

    if (confirmed) {
        await act(() => api.files.remove({ ...target(), paths: items.map((entry) => entry.path) }))
    }
}

async function permissions() {
    const entry = single.value

    if (entry === null) {
        return
    }

    const mode = await ui.open('prompt', {
        title: `Permissions of ${entry.name}`,
        label: 'Mode',
        value: formatMode(entry.mode),
        pattern: /^[0-7]{3,4}$/,
        hint: 'Octal, such as 644 for a file or 755 for a folder.',
        confirmLabel: 'Apply',
    })

    if (mode !== null) {
        await act(() => api.files.chmod({ siteId: props.site.id, path: entry.path, mode: Number.parseInt(mode, 8) }))
    }
}

function send() {
    if (chosen.value.length > 0) {
        emit('send', { entries: chosen.value.map(plain) })
    }
}

function onKeydown(event) {
    if (event.target.tagName === 'INPUT') {
        return
    }

    if (event.key === 'Delete') {
        remove()
    } else if (event.key === 'F2') {
        rename()
    } else if (event.key === 'F5') {
        refresh()
    } else if (event.key === 'Backspace' && parent.value !== null) {
        load(parent.value)
    } else if (event.key === 'Enter' && single.value !== null) {
        open(single.value)
    } else if (event.key === 'a' && (event.ctrlKey || event.metaKey)) {
        selected.value = new Set(visible.value.map((entry) => entry.path))
    } else {
        return
    }

    event.preventDefault()
}

function onDragStart(entry, event) {
    if (!selected.value.has(entry.path)) {
        selected.value = new Set([entry.path])
        anchor.value = entry.path
    }

    drag.siteId = props.site.id
    drag.side = props.side
    drag.entries = chosen.value.map(plain)
    event.dataTransfer.effectAllowed = 'copyMove'
    event.dataTransfer.setData('application/x-switchboard', props.site.id)
}

function accepts(event, folder) {
    if (path.value === null || path.value === '') {
        return false
    }

    if (drag.siteId === props.site.id) {
        return drag.side !== props.side || (folder !== null && !drag.entries.some((entry) => entry.path === folder.path))
    }

    return remote && drag.siteId === null && event.dataTransfer.types.includes('Files')
}

function onDragOver(event, folder = null) {
    if (!accepts(event, folder)) {
        return
    }

    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = drag.side === props.side ? 'move' : 'copy'
    dropTarget.value = folder === null ? '' : folder.path
}

async function onDrop(event, folder = null) {
    if (!accepts(event, folder)) {
        return
    }

    event.preventDefault()
    event.stopPropagation()
    dropTarget.value = null

    const targetDir = folder === null ? path.value : folder.path

    if (drag.siteId === null) {
        const paths = [...event.dataTransfer.files].map((file) => api.files.pathForFile(file)).filter((item) => item !== '')

        if (paths.length === 0) {
            return
        }

        const kinds = await ui.run(() => api.files.kinds({ paths }))

        if (kinds !== undefined) {
            emit('receive', { entries: paths.map((item, index) => ({ path: item, folder: kinds[index] === 'dir' })), targetDir })
        }

        return
    }

    const dragged = drag.entries
    const sameSide = drag.side === props.side

    clearDrag()

    if (!sameSide) {
        emit('receive', { entries: dragged, targetDir })

        return
    }

    await act(() => api.files.move({ ...target(), paths: dragged.map((entry) => entry.path), dir: targetDir }))
}

onMounted(loadInitial)

watch(() => props.ready, (ready) => {
    if (ready) {
        refresh()
    } else {
        entries.value = []
        selected.value = new Set()
    }
})

defineExpose({ path, refresh })
</script>

<template>
    <section class="flex min-h-0 min-w-0 flex-col bg-surface outline-none" tabindex="0" @keydown="onKeydown" @dragover="onDragOver($event)" @dragleave="dropTarget = null" @drop="onDrop($event)">
        <div class="flex items-center gap-1 border-b border-line px-2 py-1">
            <span class="w-14 px-1 font-display font-bold text-muted">{{ remote ? 'Remote' : 'Local' }}</span>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Up" :disabled="parent === null" @click="load(parent)"><i class="fa-light fa-arrow-up"></i></button>
            <input v-model="address" type="text" class="h-8 min-w-0 flex-1 px-2 py-0 font-mono" spellcheck="false" :disabled="!ready" @keydown.enter.prevent="load(address)">
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Refresh" :disabled="!ready" @click="refresh"><i class="fa-light fa-rotate" :class="{ 'fa-spin': loading }"></i></button>
        </div>
        <div class="flex items-center gap-1 border-b border-line px-2 py-1">
            <button type="button" class="btn btn-sm btn-secondary" :disabled="chosen.length === 0" @click="send"><i class="fa-light" :class="remote ? 'fa-download' : 'fa-upload'"></i> {{ remote ? 'Download' : 'Upload' }}</button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="New folder" :disabled="!path" @click="create('folder')"><i class="fa-light fa-folder-plus"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="New file" :disabled="!path" @click="create('file')"><i class="fa-light fa-file-plus"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Rename" :disabled="single === null" @click="rename"><i class="fa-light fa-pen"></i></button>
            <button v-if="remote" type="button" class="btn btn-sm btn-icon btn-link" title="Permissions" :disabled="single === null" @click="permissions"><i class="fa-light fa-lock"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Delete" :disabled="chosen.length === 0" @click="remove"><i class="fa-light fa-trash"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link ml-auto" :class="{ 'btn-active': showHidden }" title="Show hidden files" @click="showHidden = !showHidden"><i class="fa-light fa-eye"></i></button>
        </div>
        <div class="file-row border-b border-line font-display font-bold text-muted">
            <span></span>
            <button type="button" class="text-left" @click="sortBy('name')">Name</button>
            <button type="button" class="text-right" @click="sortBy('size')">Size</button>
            <button type="button" class="text-left" @click="sortBy('mtime')">Modified</button>
            <span>{{ remote ? 'Mode' : '' }}</span>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto" :class="{ 'bg-soft': dropTarget === '' }" @click.self="selected = new Set()">
            <p v-if="!ready" class="p-4 text-muted">Connect the site to see its files.</p>
            <p v-else-if="error" class="p-4 text-danger select-text">{{ error }}</p>
            <p v-else-if="!loading && visible.length === 0" class="p-4 text-muted">This folder is empty.</p>
            <template v-else>
                <div v-for="entry in visible" :key="entry.path" class="file-row" :class="selected.has(entry.path) || dropTarget === entry.path ? 'bg-soft text-on-soft' : 'hover:bg-raised'" draggable="true" @click="select(entry, $event)" @dblclick="open(entry)" @dragstart="onDragStart(entry, $event)" @dragend="clearDrag" @dragover="isFolder(entry) && onDragOver($event, entry)" @drop="isFolder(entry) && onDrop($event, entry)">
                    <i :class="icon(entry)"></i>
                    <span class="truncate-x" :title="entry.name">{{ entry.name }}</span>
                    <span class="text-right text-muted">{{ isFolder(entry) ? '' : formatSize(entry.size) }}</span>
                    <span class="truncate-x text-muted">{{ formatTime(entry.mtime) }}</span>
                    <span class="font-mono text-muted">{{ remote ? formatMode(entry.mode) : '' }}</span>
                </div>
            </template>
        </div>
        <div class="border-t border-line px-3 py-1 text-muted">{{ plural(visible.length, 'item') }}<template v-if="chosen.length > 0">, {{ chosen.length }} selected</template></div>
    </section>
</template>
