<script setup>
import { useSidebar } from '../lib/sidebar.js'
import { useConnections } from '../stores/connections.js'
import { useSettings } from '../stores/settings.js'
import { useSites } from '../stores/sites.js'
import { useUi } from '../stores/ui.js'

const ui = useUi()
const sites = useSites()
const settings = useSettings()
const connections = useConnections()
const { collapsed, style, resizing, startResize, resize, stopResize, toggle } = useSidebar()

function open(site) {
    if (settings.data.autoConnect && !ui.openSites.includes(site.id)) {
        connections.open(site.id)
    } else {
        ui.selectSite(site.id)
    }
}
</script>

<template>
    <aside class="relative flex shrink-0 flex-col border-r border-line bg-page" :class="{ 'w-16': collapsed, 'select-none': resizing }" :style="style">
        <div class="flex items-center justify-center border-b border-line bg-surface py-2" :class="{ 'px-3': !collapsed }">
            <button v-if="!collapsed" type="button" class="flex h-8 w-full items-center gap-2 rounded-xs border border-field-line bg-surface px-2 text-left text-muted hover:border-accent" @click="ui.gotoOpen = true">
                <i class="fa-light fa-magnifying-glass"></i>
                <span class="truncate-x flex-1">Go to anything</span>
                <span class="font-mono text-xs">Shift Shift</span>
            </button>
            <button v-else v-tooltip="'Go to anything'" type="button" class="flex h-8 w-full items-center justify-center hover:bg-raised" @click="ui.gotoOpen = true"><i class="fa-light fa-magnifying-glass"></i></button>
        </div>
        <div class="flex flex-col py-2">
            <button v-tooltip="collapsed ? 'Dashboard' : null" type="button" class="flex items-center py-1 text-left" :class="[collapsed ? 'justify-center' : 'gap-2 px-3', ui.selected === 'dashboard' ? 'bg-soft text-on-soft' : 'hover:bg-raised']" @click="ui.showDashboard()">
                <span class="flex h-6 w-9 shrink-0 items-center justify-center"><i class="fa-light fa-gauge"></i></span>
                <span v-if="!collapsed" class="truncate-x">Dashboard</span>
            </button>
        </div>
        <nav class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto pb-2">
            <p v-if="sites.list.length === 0 && !collapsed" class="px-3 py-2 text-muted">No sites yet.</p>
            <div v-for="group in sites.groups" :key="group.name">
                <div v-if="!collapsed" class="truncate-x px-3 pt-3 pb-1 font-display text-xs font-bold tracking-wide text-muted uppercase">{{ group.name || 'No group' }}</div>
                <div v-else class="mx-3 my-2 border-t border-line"></div>
                <div v-for="site in group.sites" :key="site.id" class="flex" :class="ui.selected === site.id ? 'bg-soft text-on-soft' : 'hover:bg-raised'" :style="settings.environmentStyle(site)">
                    <button v-tooltip="collapsed ? `${site.name} (${site.host})` : null" type="button" class="flex min-w-0 flex-1 items-center py-1 text-left" :class="collapsed ? 'justify-center' : 'gap-2 px-3'" :title="collapsed ? undefined : site.host" @click="open(site)" @dblclick="connections.open(site.id)">
                        <span class="relative flex w-9 shrink-0 items-center justify-center rounded-xs py-1 font-mono text-xs font-bold" :class="settings.environmentOf(site) === null ? 'bg-raised text-fg' : 'bg-env text-on-env'">
                            {{ site.code }}
                            <span v-if="collapsed && connections.stateOf(site.id).state === 'connected'" class="absolute top-0 right-0 size-2 translate-x-1/2 -translate-y-1/2 rounded-full" :class="connections.stateOf(site.id).idle ? 'bg-live' : 'bg-test'"></span>
                        </span>
                        <template v-if="!collapsed">
                            <span class="truncate-x flex-1">{{ site.name }}</span>
                            <i v-if="settings.environmentOf(site) !== null" class="fa-regular text-env" :class="`fa-${settings.environmentOf(site).icon}`" :title="settings.environmentOf(site).name"></i>
                            <i v-if="connections.stateOf(site.id).idle" class="fa-solid fa-clock text-live" title="Idle"></i>
                            <i v-if="connections.stateOf(site.id).state === 'connecting'" class="fa-light fa-spinner fa-spin"></i>
                        </template>
                    </button>
                    <button v-if="!collapsed && connections.stateOf(site.id).state === 'connected'" type="button" class="flex shrink-0 items-center px-3 text-test hover:bg-live hover:text-white" title="Connected. Click to disconnect" @click="connections.disconnect(site.id)"><i class="fa-solid fa-plug"></i></button>
                </div>
            </div>
        </nav>
        <div class="flex flex-col border-t border-line py-2">
            <button v-tooltip="collapsed ? 'Add a site' : null" type="button" class="flex items-center py-1 text-left hover:bg-raised" :class="collapsed ? 'justify-center' : 'gap-2 px-3'" @click="ui.open('site')">
                <span class="flex h-6 w-9 shrink-0 items-center justify-center"><i class="fa-light fa-plus"></i></span>
                <span v-if="!collapsed" class="truncate-x">Add a site</span>
            </button>
            <button v-tooltip="collapsed ? 'Settings' : null" type="button" class="flex items-center py-1 text-left hover:bg-raised" :class="collapsed ? 'justify-center' : 'gap-2 px-3'" @click="ui.open('settings')">
                <span class="flex h-6 w-9 shrink-0 items-center justify-center"><i class="fa-light fa-gear"></i></span>
                <span v-if="!collapsed" class="truncate-x">Settings</span>
            </button>
        </div>
        <div class="absolute inset-y-0 right-0 w-1.5 cursor-col-resize touch-none hover:bg-soft" :class="{ 'bg-soft': resizing }" title="Drag to resize. Double-click to collapse or expand" @pointerdown="startResize" @pointermove="resize" @pointerup="stopResize" @pointercancel="stopResize" @dblclick="toggle"></div>
    </aside>
</template>
