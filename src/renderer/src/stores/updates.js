import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api.js'
import { useUi } from './ui.js'

export const useUpdates = defineStore('updates', () => {
    const state = ref({ status: 'off', version: null, message: null, notes: null, progress: null, skipped: false })

    const text = computed(() => {
        switch (state.value.status) {
            case 'off':
                return 'Updates are checked in the installed app.'
            case 'checking':
                return 'Checking for updates'
            case 'current':
                return 'This is the latest version.'
            case 'available':
                return `Version ${state.value.version} is available.`
            case 'downloading':
                return `Downloading version ${state.value.version}: ${state.value.progress ?? 0}%`
            case 'ready':
                return `Version ${state.value.version} is ready to install.`
            case 'error':
                return state.value.message
            default:
                return ''
        }
    })

    function apply(next) {
        const ui = useUi()
        const previous = state.value.status
        const shown = ui.dialogs.some((dialog) => dialog.type === 'update')

        state.value = next

        if (next.status === 'available' && !next.skipped && previous !== 'available' && !shown) {
            ui.open('update')
        }

        if (next.status === 'ready' && previous !== 'ready' && !shown) {
            ui.toast(`Version ${next.version} is ready to install. Open the settings to restart into it.`)
        }
    }

    async function init() {
        api.on('updates:state', apply)
        apply(await api.updates.state())
    }

    async function check() {
        apply(await api.updates.check())
    }

    async function download() {
        apply(await api.updates.download())
    }

    async function skip() {
        apply(await api.updates.skip())
    }

    function install() {
        return api.updates.install()
    }

    return { state, text, init, check, download, skip, install }
})
