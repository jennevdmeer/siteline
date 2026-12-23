<script setup>
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal } from '@xterm/xterm'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '../api.js'
import { useSettings } from '../stores/settings.js'
import { useUi } from '../stores/ui.js'
import { terminalFont, terminalTheme } from '../themes.js'

const FONT_SIZE = 13
const LINE_HEIGHT = 1.3

const props = defineProps({
    site: { type: Object, required: true },
    connected: { type: Boolean, required: true },
    visible: { type: Boolean, required: true },
})

const ui = useUi()
const settings = useSettings()
const element = ref(null)
const searchInput = ref(null)
const shellOpen = ref(false)
const exited = ref(false)
const searching = ref(false)
const query = ref('')
const fit = new FitAddon()
const search = new SearchAddon()
const subscriptions = []
let terminal = null
let observer = null
let frame = null

function refit() {
    if (terminal === null || !props.visible || element.value.clientWidth === 0) {
        return
    }

    fit.fit()
}

function scheduleFit() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(refit)
}

async function openShell() {
    if (terminal === null || !props.connected || shellOpen.value) {
        return
    }

    refit()

    const opened = await ui.run(() => api.terminal.open({ siteId: props.site.id, cols: terminal.cols, rows: terminal.rows }))

    if (opened !== undefined) {
        shellOpen.value = true
        exited.value = false
        api.terminal.resize({ siteId: props.site.id, cols: terminal.cols, rows: terminal.rows })

        if (props.visible) {
            terminal.focus()
        }
    }
}

async function paste(text) {
    if (text === '') {
        return
    }

    const guard = settings.guardOf(props.site, 'paste')

    if (guard !== null && /[\r\n]/.test(text.replace(/[\r\n]+$/, ''))) {
        const lines = text.split(/\r\n|\r|\n/).length
        const confirmed = await ui.confirm({
            title: `Paste ${lines} lines into ${props.site.name}?`,
            guard,
            confirmLabel: 'Paste',
            danger: true,
        })

        if (!confirmed) {
            terminal.focus()

            return
        }
    }

    terminal.paste(text)
    terminal.focus()
}

function copySelection() {
    const text = terminal.getSelection()

    if (text !== '') {
        ui.run(() => api.app.clipboardWrite({ text }))
    }
}

function onPaste(event) {
    event.preventDefault()
    event.stopPropagation()
    paste(event.clipboardData.getData('text/plain'))
}

async function onContextMenu(event) {
    event.preventDefault()

    if (terminal.hasSelection()) {
        copySelection()
        terminal.clearSelection()

        return
    }

    paste(await ui.run(() => api.app.clipboardRead()) ?? '')
}

function onKey(event) {
    if (event.type !== 'keydown') {
        return true
    }

    const command = settings.isMac ? event.metaKey : event.ctrlKey
    const key = event.key.toLowerCase()

    if (command && key === 'c' && (event.shiftKey || settings.isMac || terminal.hasSelection())) {
        event.preventDefault()
        copySelection()

        return false
    }

    if (command && key === 'v') {
        return false
    }

    if (command && event.shiftKey && key === 'f') {
        event.preventDefault()
        openSearch()

        return false
    }

    return true
}

async function openSearch() {
    searching.value = true
    await nextTick()
    searchInput.value.focus()
    searchInput.value.select()
}

function closeSearch() {
    searching.value = false
    search.clearDecorations()
    terminal.focus()
}

function find(forward) {
    if (query.value === '') {
        return
    }

    if (forward) {
        search.findNext(query.value)
    } else {
        search.findPrevious(query.value)
    }
}

function applyTheme() {
    if (terminal !== null) {
        terminal.options.theme = terminalTheme(element.value)
    }
}

onMounted(async () => {
    const fontFamily = terminalFont(element.value)

    await document.fonts.load(`${FONT_SIZE}px ${fontFamily.split(',')[0]}`).catch(() => {})

    terminal = new Terminal({
        fontFamily,
        fontSize: FONT_SIZE,
        lineHeight: LINE_HEIGHT,
        cursorBlink: true,
        scrollback: 10000,
        allowProposedApi: true,
        theme: terminalTheme(element.value),
    })

    terminal.loadAddon(fit)
    terminal.loadAddon(search)
    terminal.loadAddon(new WebLinksAddon((event, url) => {
        ui.run(() => api.app.openExternal({ url }))
    }))
    terminal.open(element.value)

    try {
        const webgl = new WebglAddon()

        webgl.onContextLoss(() => webgl.dispose())
        terminal.loadAddon(webgl)
    } catch {
        ui.toast('The terminal runs without hardware acceleration', 'warning')
    }

    terminal.attachCustomKeyEventHandler(onKey)
    terminal.onData((data) => api.terminal.write({ siteId: props.site.id, data }))
    terminal.onResize(({ cols, rows }) => api.terminal.resize({ siteId: props.site.id, cols, rows }))

    subscriptions.push(api.on('terminal:data', ({ siteId, data }) => {
        if (siteId === props.site.id) {
            terminal.write(data)
        }
    }))
    subscriptions.push(api.on('terminal:exit', ({ siteId }) => {
        if (siteId === props.site.id) {
            shellOpen.value = false
            exited.value = true
            terminal.write('\r\n\x1b[2m[The shell is closed]\x1b[0m\r\n')
        }
    }))

    observer = new ResizeObserver(scheduleFit)
    observer.observe(element.value)

    await nextTick()
    await openShell()
})

onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    observer?.disconnect()

    for (const unsubscribe of subscriptions) {
        unsubscribe()
    }

    terminal?.dispose()
})

watch(() => props.connected, (connected) => {
    if (connected) {
        openShell()
    } else {
        shellOpen.value = false
    }
})

watch(() => props.visible, async (visible) => {
    if (visible) {
        await nextTick()
        refit()
        terminal?.focus()
    }
})

watch(() => [settings.themeId, settings.terminalTheme, settings.themeFiles], async () => {
    await nextTick()
    applyTheme()
})

defineExpose({ focus: () => terminal?.focus() })
</script>

<template>
    <div class="relative flex min-h-0 min-w-0 flex-col bg-term text-fg" v-bind="settings.themeAttrs(settings.terminalTheme)">
        <div v-if="searching" class="flex items-center gap-2 border-b border-line bg-surface px-3 py-1">
            <input ref="searchInput" v-model="query" type="text" class="max-w-64" placeholder="Find in the terminal" spellcheck="false" @keydown.enter.prevent="find(!$event.shiftKey)" @keydown.esc.prevent="closeSearch">
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Previous" @click="find(false)"><i class="fa-light fa-chevron-up"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Next" @click="find(true)"><i class="fa-light fa-chevron-down"></i></button>
            <button type="button" class="btn btn-sm btn-icon btn-link" title="Close" @click="closeSearch"><i class="fa-light fa-xmark"></i></button>
        </div>
        <div ref="element" class="min-h-0 flex-1 select-text" @paste.capture="onPaste" @contextmenu="onContextMenu"></div>
        <div v-if="connected && exited" class="flex items-center gap-3 border-t border-line bg-surface px-3 py-2">
            <span class="text-muted">The shell is closed.</span>
            <button type="button" class="btn btn-sm btn-secondary" @click="openShell">Open a new shell</button>
        </div>
    </div>
</template>
