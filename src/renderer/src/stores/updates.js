import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api.js'
import { useUi } from './ui.js'

export const useUpdates = defineStore('updates', () => {
    const state = ref({ status: 'off', version: null, message: null })

    const text = computed(() => {
        switch (state.value.status) {
            case 'off':
                return 'Updates are checked in the installed app.'
            case 'checking':
                return 'Checking for updates'
            case 'current':
                return 'This is the latest version.'
            case 'downloading':
                return `Downloading version ${state.value.version}`
            case 'ready':
                return `Version ${state.value.version} is ready to install.`
            case 'error':
                return state.value.message
            default:
                return ''
        }
    })

    function apply(next) {
        if (next.status === 'ready' && state.value.status !== 'ready') {
            useUi().toast(`Version ${next.version} is ready to install. Open the settings to restart into it.`)
        }

        state.value = next
    }

    async function init() {
        api.on('updates:state', apply)
        apply(await api.updates.state())
    }

    async function check() {
        apply(await api.updates.check())
    }

    function install() {
        return api.updates.install()
    }

    return { state, text, init, check, install }
})
