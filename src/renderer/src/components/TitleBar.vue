<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import iconUrl from '../../../../build/icon.svg'
import { api } from '../api.js'
import { useSettings } from '../stores/settings.js'
import { useSites } from '../stores/sites.js'
import { useUi } from '../stores/ui.js'

const HEX = /^#[0-9a-f]{6}$/i

const ui = useUi()
const sites = useSites()
const settings = useSettings()

const menu = ref(null)
const site = computed(() => sites.byId(ui.selected))
const environment = computed(() => settings.environmentOf(site.value))
const colors = computed(() => (environment.value === null ? null : { color: environment.value.color, symbolColor: environment.value.text }))
const style = computed(() => (colors.value === null ? undefined : { background: colors.value.color, color: colors.value.symbolColor }))

function choose(action) {
    menu.value.hidePopover()
    action()
}

function themeColors() {
    const computedStyle = getComputedStyle(document.documentElement)

    return {
        color: computedStyle.getPropertyValue('--sb-page').trim(),
        symbolColor: computedStyle.getPropertyValue('--sb-text').trim(),
    }
}

watch(() => [colors.value, settings.themeId, settings.themeFiles], async () => {
    await nextTick()

    const next = colors.value ?? themeColors()

    if (HEX.test(next.color) && HEX.test(next.symbolColor)) {
        api.app.titleBar(next).catch(() => {})
    }
}, { immediate: true })
</script>

<template>
    <header class="title-bar flex shrink-0 items-center gap-2 border-b border-line bg-page text-fg" :class="settings.isMac ? 'pr-3 pl-20' : 'pr-36 pl-1'" :style="style">
        <button type="button" class="flex items-center gap-2 rounded-xs px-2 py-1 hover:bg-current/10" title="Menu" :style="{ anchorName: '--app-menu' }" @click="menu.togglePopover()">
            <img :src="iconUrl" alt="" class="size-4">
            <span class="font-display font-bold">Switchboard</span>
        </button>
        <div ref="menu" popover class="anchored w-48 flex-col rounded-xs border border-line bg-surface p-1 text-fg shadow-lg open:flex" :style="{ positionAnchor: '--app-menu' }">
            <button type="button" class="btn btn-link justify-start" @click="choose(() => ui.open('site'))"><i class="fa-light fa-plus fa-fw"></i> Add a site</button>
            <button type="button" class="btn btn-link justify-start" @click="choose(() => ui.open('settings'))"><i class="fa-light fa-gear fa-fw"></i> Settings</button>
            <div class="my-1 border-t border-line"></div>
            <button type="button" class="btn btn-link justify-start" @click="choose(() => ui.run(() => api.app.quit()))"><i class="fa-light fa-power-off fa-fw"></i> Quit</button>
        </div>
        <span v-if="site !== null" class="truncate-x flex items-center gap-2">
            <i v-if="environment !== null" class="fa-regular" :class="`fa-${environment.icon}`"></i>
            <span class="truncate-x">{{ site.name }}<template v-if="environment !== null"> ({{ environment.name }})</template></span>
        </span>
    </header>
</template>
