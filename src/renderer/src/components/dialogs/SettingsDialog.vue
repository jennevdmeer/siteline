<script setup>
import { computed, onBeforeUnmount, reactive, ref, watchEffect } from 'vue'
import { api } from '../../api.js'
import { exportSites, importSites } from '../../lib/portability.js'
import { useSidebar } from '../../lib/sidebar.js'
import { useSettings } from '../../stores/settings.js'
import { useSites } from '../../stores/sites.js'
import { useUi } from '../../stores/ui.js'
import { useUpdates } from '../../stores/updates.js'
import BaseDialog from '../BaseDialog.vue'
import ColorField from '../ColorField.vue'
import IconField from '../IconField.vue'
import ThemePreview from '../ThemePreview.vue'

const HEX = /^#[0-9a-f]{6}$/i
const MEGABYTE = 1048576
const LIMIT_MAX = 200

const tabs = [
    { id: 'general', label: 'General', icon: 'fa-sliders' },
    { id: 'notifications', label: 'Notifications', icon: 'fa-bell' },
    { id: 'transfers', label: 'Transfers', icon: 'fa-arrow-right-arrow-left' },
    { id: 'files', label: 'Files', icon: 'fa-file-lines' },
    { id: 'environments', label: 'Environments', icon: 'fa-tags' },
    { id: 'sites', label: 'Sites', icon: 'fa-server' },
]

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const updates = useUpdates()
const settings = useSettings()
const sites = useSites()
const { collapsed, style: sidebarStyle, resizing, startResize, resize, stopResize, toggle } = useSidebar()
const prefix = `settings-${props.dialog.id}`
const tab = ref(props.dialog.props.tab ?? 'general')

function initial() {
    return {
        theme: settings.data.theme,
        terminalTheme: settings.data.terminalTheme,
        autoConnect: settings.data.autoConnect,
        autoUpdate: settings.data.autoUpdate,
        defaultView: settings.data.defaultView,
        rememberViews: settings.data.rememberViews,
        minimizeToTray: settings.data.minimizeToTray,
        closeToTray: settings.data.closeToTray,
        idleMinutes: settings.data.idleMinutes,
        flash: { ...settings.data.flash },
        skipHidden: settings.data.skipHidden,
        useIgnoreList: settings.data.useIgnoreList,
        ignoreList: settings.data.ignoreList.join('\n'),
        wholeFileLimit: settings.data.wholeFileLimit / MEGABYTE,
        editLimit: settings.data.editLimit / MEGABYTE,
        environments: settings.environments.map((environment) => ({ ...environment })),
    }
}

const form = reactive(initial())
const original = JSON.stringify(initial())
const dirty = computed(() => JSON.stringify(form) !== original)
const busy = ref(false)

watchEffect(() => {
    settings.preview = { theme: form.theme, terminalTheme: form.terminalTheme }
})

onBeforeUnmount(() => {
    settings.preview = null
})

function addEnvironment() {
    form.environments.push({
        id: crypto.randomUUID().slice(0, 8),
        name: '',
        icon: 'circle',
        color: '#0284c7',
        text: '#ffffff',
        confirm: { remove: false, overwrite: false, upload: false, paste: false },
    })
}

function asked(environment) {
    return Object.values(environment.confirm).filter(Boolean).length
}

async function editConfirm(environment) {
    const confirm = await ui.open('environment-confirm', { name: environment.name, confirm: { ...environment.confirm } })

    if (confirm !== null) {
        environment.confirm = confirm
    }
}

function removeEnvironment(id) {
    form.environments = form.environments.filter((environment) => environment.id !== id)
}

function problem() {
    const minutes = Number(form.idleMinutes)

    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
        return { tab: 'notifications', message: 'The idle time is a whole number of minutes from 0 to 1440' }
    }

    const whole = Number(form.wholeFileLimit)
    const edit = Number(form.editLimit)

    if (!Number.isInteger(whole) || !Number.isInteger(edit) || whole < 1 || edit > LIMIT_MAX || whole > edit) {
        return { tab: 'files', message: `The file limits are whole numbers from 1 to ${LIMIT_MAX} MB, the first no larger than the second` }
    }

    if (form.environments.some((environment) => environment.name.trim() === '')) {
        return { tab: 'environments', message: 'Every environment needs a name' }
    }

    if (form.environments.some((environment) => !HEX.test(environment.color) || !HEX.test(environment.text))) {
        return { tab: 'environments', message: 'A colour is written as # and six characters, such as #dc2626' }
    }

    return null
}

async function close() {
    if (!dirty.value) {
        ui.close(props.dialog.id, null)

        return
    }

    const discard = await ui.confirm({
        title: 'Discard the changes?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
        danger: true,
    })

    if (discard) {
        ui.close(props.dialog.id, null)
    }
}

async function submit() {
    const invalid = problem()

    if (invalid !== null) {
        tab.value = invalid.tab
        ui.toast(invalid.message, 'error')

        return
    }

    busy.value = true

    const saved = await ui.run(async () => {
        await settings.patch({
            theme: form.theme,
            terminalTheme: form.terminalTheme,
            autoConnect: form.autoConnect,
            autoUpdate: form.autoUpdate,
            defaultView: form.defaultView,
            rememberViews: form.rememberViews,
            minimizeToTray: form.minimizeToTray,
            closeToTray: form.closeToTray,
            idleMinutes: Number(form.idleMinutes),
            flash: { ...form.flash },
            skipHidden: form.skipHidden,
            useIgnoreList: form.useIgnoreList,
            ignoreList: form.ignoreList.split('\n').map((line) => line.trim()).filter((line) => line !== ''),
            wholeFileLimit: Number(form.wholeFileLimit) * MEGABYTE,
            editLimit: Number(form.editLimit) * MEGABYTE,
            environments: form.environments.map((environment) => ({ ...environment, confirm: { ...environment.confirm } })),
        })

        return true
    })

    busy.value = false

    if (saved) {
        ui.close(props.dialog.id, null)
    }
}
</script>

<template>
    <BaseDialog title="Settings" size="modal-full" :dirty="dirty" novalidate sidebar @close="close" @submit="submit">
        <div class="flex min-h-0 flex-1">
            <nav class="relative flex shrink-0 flex-col border-r border-line bg-page py-2" :class="{ 'w-16': collapsed, 'select-none': resizing }" :style="sidebarStyle">
                <h2 v-if="!collapsed" class="truncate-x px-3 pt-2 pb-3">Settings</h2>
                <button v-for="option in tabs" :key="option.id" v-tooltip="collapsed ? option.label : null" type="button" class="flex items-center py-1 text-left" :class="[collapsed ? 'justify-center' : 'gap-2 px-3', tab === option.id ? 'bg-soft text-on-soft' : 'hover:bg-raised']" @click="tab = option.id">
                    <span class="flex h-6 w-9 shrink-0 items-center justify-center"><i class="fa-light" :class="option.icon"></i></span>
                    <span v-if="!collapsed" class="truncate-x">{{ option.label }}</span>
                </button>
                <div class="absolute inset-y-0 right-0 w-1.5 cursor-col-resize touch-none hover:bg-soft" :class="{ 'bg-soft': resizing }" title="Drag to resize. Double-click to collapse or expand" @pointerdown="startResize" @pointermove="resize" @pointerup="stopResize" @pointercancel="stopResize" @dblclick="toggle"></div>
            </nav>
            <div class="min-h-0 min-w-0 flex-1 overflow-y-auto p-6 *:max-w-3xl">
                <div v-show="tab === 'general'" class="flex flex-col gap-4">
                    <h3>General</h3>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-theme`">Theme</label>
                        <select :id="`${prefix}-theme`" v-model="form.theme">
                            <option value="system">Follow the system</option>
                            <option v-for="theme in settings.themes" :key="theme.id" :value="theme.id">{{ theme.name }}</option>
                        </select>
                    </div>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-terminal-theme`">Terminal theme</label>
                        <select :id="`${prefix}-terminal-theme`" v-model="form.terminalTheme">
                            <option value="">Same as the theme</option>
                            <option v-for="theme in settings.themes" :key="theme.id" :value="theme.id">{{ theme.name }}</option>
                        </select>
                    </div>
                    <ThemePreview class="max-w-xl" :theme="settings.resolveTheme(form.theme)" :terminal-theme="form.terminalTheme" />
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" class="btn btn-secondary" @click="ui.run(() => api.themes.openFolder())"><i class="fa-light fa-folder-open"></i> Open the themes folder</button>
                        <button type="button" class="btn btn-secondary" @click="ui.run(() => settings.loadThemes())"><i class="fa-light fa-rotate"></i> Reload the themes</button>
                    </div>
                    <span class="form-text">Light and Dark are built in. Every other theme is a JSON file in the themes folder; copy one to make your own.</span>
                    <div v-if="settings.themeErrors.length > 0" class="alert alert-live flex-col">
                        <span v-for="message in settings.themeErrors" :key="message">{{ message }}</span>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-auto`" v-model="form.autoConnect" type="checkbox">
                        <label :for="`${prefix}-auto`">Connect a site the first time it is opened</label>
                    </div>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-view`">Default view</label>
                        <select :id="`${prefix}-view`" v-model="form.defaultView">
                            <option value="terminal">Terminal</option>
                            <option value="files">Files</option>
                            <option value="split">Split</option>
                        </select>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-remember-views`" v-model="form.rememberViews" type="checkbox">
                        <label :for="`${prefix}-remember-views`">Remember the view of each site</label>
                    </div>
                    <span class="font-display font-semibold">Tray</span>
                    <div class="form-check">
                        <input :id="`${prefix}-tray-minimize`" v-model="form.minimizeToTray" type="checkbox">
                        <label :for="`${prefix}-tray-minimize`">Minimise to the tray</label>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-tray-close`" v-model="form.closeToTray" type="checkbox">
                        <label :for="`${prefix}-tray-close`">Keep running in the tray when the window is closed</label>
                    </div>
                    <span class="form-text">Connections and transfers carry on while the window is in the tray. Quit from the menu behind the app icon or by right-clicking the tray icon.</span>
                    <span class="font-display font-semibold">Updates</span>
                    <span>Siteline {{ settings.info.version }}</span>
                    <div class="form-check">
                        <input :id="`${prefix}-auto-update`" v-model="form.autoUpdate" type="checkbox">
                        <label :for="`${prefix}-auto-update`">Check for updates when the app starts</label>
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                        <button type="button" class="btn btn-secondary" :disabled="['off', 'checking', 'downloading'].includes(updates.state.status)" @click="ui.run(() => updates.check())"><i class="fa-light fa-rotate"></i> Check for updates</button>
                        <button v-if="updates.state.status === 'available'" type="button" class="btn btn-primary" @click="ui.open('update')"><i class="fa-light fa-download"></i> Show version {{ updates.state.version }}</button>
                        <button v-if="updates.state.status === 'ready'" type="button" class="btn btn-primary" @click="ui.run(() => updates.install())"><i class="fa-light fa-download"></i> Restart and install</button>
                        <span class="select-text" :class="updates.state.status === 'error' ? 'text-danger' : 'text-muted'">{{ updates.text }}</span>
                    </div>
                </div>
                <div v-show="tab === 'notifications'" class="flex flex-col gap-4">
                    <h3>Notifications</h3>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-idle`">Idle warning after</label>
                        <input :id="`${prefix}-idle`" v-model="form.idleMinutes" type="number" min="0" max="1440">
                        <span class="form-text">Minutes without activity on a connected site. 0 switches the warning off.</span>
                    </div>
                    <span class="font-display font-semibold">Flash the taskbar button when the window is not in front</span>
                    <div class="form-check">
                        <input :id="`${prefix}-flash-idle`" v-model="form.flash.idle" type="checkbox">
                        <label :for="`${prefix}-flash-idle`">For an idle warning</label>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-flash-transfer`" v-model="form.flash.transfer" type="checkbox">
                        <label :for="`${prefix}-flash-transfer`">When a transfer fails</label>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-flash-connection`" v-model="form.flash.connection" type="checkbox">
                        <label :for="`${prefix}-flash-connection`">When a connection is lost</label>
                    </div>
                </div>
                <div v-show="tab === 'transfers'" class="flex flex-col gap-4">
                    <h3>Folder transfers</h3>
                    <div class="form-check">
                        <input :id="`${prefix}-hidden`" v-model="form.skipHidden" type="checkbox">
                        <label :for="`${prefix}-hidden`">Skip hidden files</label>
                    </div>
                    <div class="form-check">
                        <input :id="`${prefix}-ignore`" v-model="form.useIgnoreList" type="checkbox">
                        <label :for="`${prefix}-ignore`">Skip the names on the ignore list</label>
                    </div>
                    <div class="form-group max-w-md">
                        <label :for="`${prefix}-list`">Ignore list</label>
                        <textarea :id="`${prefix}-list`" v-model="form.ignoreList" spellcheck="false"></textarea>
                        <span class="form-text">One name per line. * matches any text.</span>
                    </div>
                </div>
                <div v-show="tab === 'files'" class="flex flex-col gap-4">
                    <h3>Viewing and editing</h3>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-whole`">Load a file whole up to (MB)</label>
                        <input :id="`${prefix}-whole`" v-model="form.wholeFileLimit" type="number" min="1" :max="LIMIT_MAX">
                        <span class="form-text">A larger file shows its end when viewed, and asks before it is edited.</span>
                    </div>
                    <div class="form-group max-w-xs">
                        <label :for="`${prefix}-edit`">Edit a file up to (MB)</label>
                        <input :id="`${prefix}-edit`" v-model="form.editLimit" type="number" min="1" :max="LIMIT_MAX">
                        <span class="form-text">A larger file can only be viewed.</span>
                    </div>
                </div>
                <div v-show="tab === 'environments'" class="flex flex-col gap-4">
                    <h3>Environments</h3>
                    <p class="form-text">A site marked with an environment shows its colour and icon. "Ask first" sets for which actions that site warns before going ahead.</p>
                    <div v-for="environment in form.environments" :key="environment.id" class="grid grid-cols-[7rem_minmax(0,1fr)_auto_auto_auto_auto_auto] items-stretch gap-2">
                        <span class="flex items-center justify-center gap-1 rounded-xs px-2 font-display font-bold" :style="{ background: environment.color, color: environment.text }">
                            <i class="fa-regular" :class="`fa-${environment.icon}`"></i>
                            <span class="truncate-x">{{ environment.name || 'Name' }}</span>
                        </span>
                        <input v-model="environment.name" type="text" maxlength="30" placeholder="Name" aria-label="Name">
                        <IconField v-model="environment.icon" />
                        <ColorField v-model="environment.color" label="Background" />
                        <ColorField v-model="environment.text" label="Text" />
                        <button type="button" class="flex min-h-9 items-center gap-2 rounded-xs border border-field-line bg-surface px-2 hover:border-accent" @click="editConfirm(environment)">
                            <i class="fa-light fa-shield-check"></i>
                            <span class="text-muted">Ask first: {{ asked(environment) }} of 4</span>
                        </button>
                        <button type="button" class="btn btn-icon btn-link h-auto" title="Remove" @click="removeEnvironment(environment.id)"><i class="fa-light fa-trash"></i></button>
                    </div>
                    <p v-if="form.environments.length === 0" class="text-muted">No environments.</p>
                    <div>
                        <button type="button" class="btn btn-secondary" :disabled="form.environments.length >= 20" @click="addEnvironment"><i class="fa-light fa-plus"></i> Add an environment</button>
                    </div>
                    <span class="form-text">A site keeps working when its environment is removed; it shows as not marked.</span>
                </div>
                <div v-show="tab === 'sites'" class="flex flex-col gap-4">
                    <h3>Sites</h3>
                    <p v-if="sites.list.length === 0" class="text-muted">No sites yet.</p>
                    <div v-for="group in sites.groups" :key="group.name" class="flex flex-col gap-1">
                        <span class="font-display text-xs font-bold tracking-wide text-muted uppercase">{{ group.name || 'No group' }}</span>
                        <button v-for="site in group.sites" :key="site.id" type="button" class="flex items-center gap-3 rounded-xs border-l-4 border-env bg-page py-2 pr-3 pl-2 text-left hover:bg-raised" :style="settings.environmentStyle(site)" @click="ui.open('site', { site })">
                            <span class="w-9 shrink-0 rounded-xs bg-raised py-1 text-center font-mono text-xs font-bold">{{ site.code }}</span>
                            <span class="truncate-x flex-1">{{ site.name }}</span>
                            <span class="truncate-x font-mono text-xs text-muted">{{ site.username }}@{{ site.host }}</span>
                            <i v-if="settings.environmentOf(site) !== null" class="fa-regular text-env" :class="`fa-${settings.environmentOf(site).icon}`" :title="settings.environmentOf(site).name"></i>
                            <i class="fa-light fa-pen text-muted"></i>
                        </button>
                    </div>
                    <div>
                        <button type="button" class="btn btn-secondary" @click="ui.open('site')"><i class="fa-light fa-plus"></i> Add a site</button>
                    </div>
                    <h3>Export and import</h3>
                    <p class="form-text">An export holds every site with its password and the known host keys, in one file encrypted with a passphrase.</p>
                    <div class="flex gap-2">
                        <button type="button" class="btn btn-secondary" @click="ui.run(exportSites)"><i class="fa-light fa-file-export"></i> Export</button>
                        <button type="button" class="btn btn-secondary" @click="ui.run(importSites)"><i class="fa-light fa-file-import"></i> Import</button>
                    </div>
                </div>
            </div>
        </div>
        <template #actions>
            <button type="button" class="btn btn-white" @click="close">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Save</button>
        </template>
    </BaseDialog>
</template>
