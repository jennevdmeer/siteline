<script setup>
import { computed } from 'vue'
import { plural } from '../lib/format.js'
import { useConnections } from '../stores/connections.js'
import { useSettings } from '../stores/settings.js'
import { useSites } from '../stores/sites.js'
import { useTransfers } from '../stores/transfers.js'
import { useUi } from '../stores/ui.js'

const ui = useUi()
const sites = useSites()
const settings = useSettings()
const connections = useConnections()
const transfers = useTransfers()

const connected = computed(() => sites.list.filter((site) => connections.isConnected(site.id)))
const recent = computed(() => settings.data.recent.map((id) => sites.byId(id)).filter((site) => site !== null && !connections.isConnected(site.id)))
</script>

<template>
    <section class="min-h-0 flex-1 overflow-y-auto bg-surface p-6">
        <div class="flex max-w-4xl flex-col gap-6">
            <h1>Dashboard</h1>
            <div v-if="sites.list.length === 0" class="flex flex-col items-start gap-3 rounded-xs bg-page p-6">
                <p>There are no sites yet.</p>
                <button type="button" class="btn btn-primary" @click="ui.open('site')"><i class="fa-light fa-plus"></i> Add a site</button>
            </div>
            <template v-else>
                <div class="flex flex-col gap-2">
                    <h2>Recently used</h2>
                    <p v-if="recent.length === 0" class="text-muted">{{ plural(sites.list.length, 'site') }} in the list. Double-click one to connect.</p>
                    <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
                        <button v-for="site in recent" :key="site.id" type="button" class="flex items-center gap-3 rounded-xs border-l-4 border-env bg-page p-3 text-left hover:bg-raised" :style="settings.environmentStyle(site)" @click="connections.open(site.id)">
                            <span class="w-9 shrink-0 rounded-xs bg-raised py-1 text-center font-mono text-xs font-bold">{{ site.code }}</span>
                            <span class="min-w-0 flex-1">
                                <span class="truncate-x block font-display font-bold">{{ site.name }}</span>
                                <span class="truncate-x block text-muted">{{ site.host }}</span>
                            </span>
                        </button>
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <h2>Connected</h2>
                    <p v-if="connected.length === 0" class="text-muted">No site is connected.</p>
                    <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
                        <div v-for="site in connected" :key="site.id" class="flex overflow-hidden rounded-xs border-l-4 border-env bg-page" :style="settings.environmentStyle(site)">
                            <button type="button" class="flex min-w-0 flex-1 items-center gap-3 p-3 text-left hover:bg-raised" @click="ui.selectSite(site.id)">
                                <span class="w-9 shrink-0 rounded-xs bg-raised py-1 text-center font-mono text-xs font-bold">{{ site.code }}</span>
                                <span class="min-w-0 flex-1">
                                    <span class="truncate-x block font-display font-bold">{{ site.name }}</span>
                                    <span class="truncate-x block text-muted">{{ site.host }}</span>
                                </span>
                                <i v-if="connections.stateOf(site.id).idle" class="fa-solid fa-clock text-live" title="Idle"></i>
                            </button>
                            <button type="button" class="flex shrink-0 items-center px-4 text-test hover:bg-live hover:text-white" title="Connected. Click to disconnect" @click="connections.disconnect(site.id)"><i class="fa-solid fa-plug"></i></button>
                        </div>
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <h2>Transfers</h2>
                    <p v-if="transfers.counts.running + transfers.counts.waiting + transfers.counts.failed === 0" class="text-muted">Nothing is running.</p>
                    <button v-else type="button" class="flex items-center gap-4 rounded-xs bg-page p-3 text-left hover:bg-raised" @click="ui.drawerOpen = true">
                        <span><i class="fa-light fa-arrow-right-arrow-left text-accent"></i> {{ transfers.counts.running }} running</span>
                        <span class="text-muted">{{ transfers.counts.waiting }} waiting</span>
                        <span v-if="transfers.counts.failed > 0" class="font-bold text-danger"><i class="fa-solid fa-circle-exclamation"></i> {{ transfers.counts.failed }} failed</span>
                    </button>
                </div>
            </template>
        </div>
    </section>
</template>
