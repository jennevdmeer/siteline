<script setup>
import { computed } from 'vue'
import { formatSize } from '../lib/format.js'
import { useSites } from '../stores/sites.js'
import { useTransfers } from '../stores/transfers.js'
import { useUi } from '../stores/ui.js'

const ROW_LIMIT = 300
const ORDER = { failed: 0, running: 1, waiting: 2, done: 3 }

const ui = useUi()
const sites = useSites()
const transfers = useTransfers()

const sorted = computed(() => [...transfers.items].sort((a, b) => ORDER[a.state] - ORDER[b.state]))
const rows = computed(() => sorted.value.slice(0, ROW_LIMIT))
const counts = computed(() => transfers.counts)
const idle = computed(() => transfers.items.length === 0)

function percent(item) {
    if (item.state === 'done') {
        return 100
    }

    return item.size === 0 ? 0 : Math.min(100, Math.round((item.transferred / item.size) * 100))
}

function siteName(item) {
    return sites.byId(item.siteId)?.name ?? 'Removed site'
}
</script>

<template>
    <footer class="flex shrink-0 flex-col border-t border-line bg-surface" :class="{ 'h-72': ui.drawerOpen }">
        <div class="flex items-center gap-4 px-3 py-1">
            <button type="button" class="btn btn-sm btn-link" @click="ui.drawerOpen = !ui.drawerOpen">
                <i class="fa-light" :class="ui.drawerOpen ? 'fa-chevron-down' : 'fa-chevron-up'"></i>
                Transfers
            </button>
            <span v-if="idle" class="text-muted">Nothing queued</span>
            <template v-else>
                <span><i class="fa-light fa-arrow-right-arrow-left" :class="{ 'text-accent': counts.running > 0 }"></i> {{ counts.running }} running</span>
                <span class="text-muted">{{ counts.waiting }} waiting</span>
                <span v-if="counts.failed > 0" class="font-bold text-danger"><i class="fa-solid fa-circle-exclamation"></i> {{ counts.failed }} failed</span>
                <span class="text-muted">{{ counts.done }} done</span>
            </template>
            <div v-if="ui.drawerOpen" class="ml-auto flex gap-1">
                <button type="button" class="btn btn-sm btn-link" :disabled="counts.failed === 0" @click="transfers.requeue()"><i class="fa-light fa-rotate-right"></i> Requeue failed</button>
                <button type="button" class="btn btn-sm btn-link" :disabled="counts.failed + counts.waiting === 0" @click="transfers.remove()"><i class="fa-light fa-trash"></i> Remove failed and waiting</button>
                <button type="button" class="btn btn-sm btn-link" :disabled="counts.done === 0" @click="transfers.clearDone()"><i class="fa-light fa-broom"></i> Clear done</button>
            </div>
        </div>
        <div v-if="ui.drawerOpen" class="min-h-0 flex-1 overflow-y-auto border-t border-line">
            <div v-for="item in rows" :key="item.id" class="grid grid-cols-[1.25rem_10rem_minmax(0,1fr)_8rem_minmax(0,1fr)_4rem] items-center gap-3 px-3 py-1 hover:bg-raised">
                <i class="fa-light" :class="item.direction === 'upload' ? 'fa-upload' : 'fa-download'"></i>
                <span class="truncate-x text-muted">{{ siteName(item) }}</span>
                <span class="truncate-x select-text" :title="item.source">{{ item.name }}</span>
                <span class="flex items-center gap-2">
                    <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                        <span class="block h-full" :class="item.state === 'failed' ? 'bg-live' : 'bg-primary'" :style="{ width: `${percent(item)}%` }"></span>
                    </span>
                    <span class="w-16 text-right text-muted">{{ formatSize(item.size) }}</span>
                </span>
                <span v-if="item.state === 'failed'" class="truncate-x text-danger select-text" :title="item.error">{{ item.error }}</span>
                <span v-else class="truncate-x text-muted" :title="item.target">{{ item.state === 'done' ? 'Done' : item.state === 'running' ? `${percent(item)}%` : 'Waiting' }}</span>
                <span class="flex justify-end gap-1">
                    <button v-if="item.state === 'failed'" type="button" class="btn btn-sm btn-icon btn-link" title="Requeue" @click="transfers.requeue([item.id])"><i class="fa-light fa-rotate-right"></i></button>
                    <button v-if="item.state === 'failed' || item.state === 'waiting'" type="button" class="btn btn-sm btn-icon btn-link" title="Remove" @click="transfers.remove([item.id])"><i class="fa-light fa-xmark"></i></button>
                </span>
            </div>
            <p v-if="sorted.length > rows.length" class="px-3 py-2 text-muted">And {{ sorted.length - rows.length }} more.</p>
            <p v-if="idle" class="px-3 py-2 text-muted">Transfers show up here.</p>
        </div>
    </footer>
</template>
