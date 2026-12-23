import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { api } from '../api.js'
import { useSettings } from './settings.js'

const TOAST_TIME = 6000

export const useUi = defineStore('ui', () => {
    const selected = ref('dashboard')
    const openSites = ref([])
    const views = reactive({})
    const ratios = reactive({})
    const dialogs = ref([])
    const toasts = ref([])
    const drawerOpen = ref(false)
    const gotoOpen = ref(false)
    let sequence = 0

    function showDashboard() {
        selected.value = 'dashboard'
    }

    function selectSite(id) {
        if (!openSites.value.includes(id)) {
            openSites.value.push(id)
        }

        selected.value = id
    }

    function closeSite(id) {
        openSites.value = openSites.value.filter((candidate) => candidate !== id)

        if (selected.value === id) {
            selected.value = 'dashboard'
        }
    }

    function remembered(id) {
        const settings = useSettings()

        return settings.data.rememberViews ? settings.data.views[id] : undefined
    }

    function viewOf(id) {
        return views[id] ?? remembered(id)?.view ?? useSettings().data.defaultView
    }

    function ratioOf(id) {
        return ratios[id] ?? remembered(id)?.ratio ?? 0.5
    }

    function saveView(id) {
        if (!useSettings().data.rememberViews) {
            return Promise.resolve()
        }

        return api.settings.rememberView({ siteId: id, view: viewOf(id), ratio: ratioOf(id) }).catch(() => {})
    }

    function setView(id, name) {
        views[id] = name
        saveView(id)
    }

    function setRatio(id, ratio) {
        ratios[id] = ratio
    }

    function open(type, props = {}) {
        return new Promise((resolve) => {
            sequence += 1
            dialogs.value.push({ id: sequence, type, props, resolve })
        })
    }

    function close(id, result = null) {
        const dialog = dialogs.value.find((candidate) => candidate.id === id)

        if (dialog === undefined) {
            return
        }

        dialogs.value = dialogs.value.filter((candidate) => candidate.id !== id)
        dialog.resolve(result)
    }

    function confirm(props) {
        return open('confirm', props)
    }

    function toast(message, kind = 'info') {
        sequence += 1

        const id = sequence

        toasts.value.push({ id, message, kind })
        setTimeout(() => dismiss(id), TOAST_TIME)
    }

    function dismiss(id) {
        toasts.value = toasts.value.filter((candidate) => candidate.id !== id)
    }

    async function run(task) {
        try {
            return await task()
        } catch (error) {
            toast(error.message, 'error')

            return undefined
        }
    }

    return {
        selected,
        openSites,
        dialogs,
        toasts,
        drawerOpen,
        gotoOpen,
        showDashboard,
        selectSite,
        closeSite,
        viewOf,
        setView,
        ratioOf,
        setRatio,
        saveView,
        open,
        close,
        confirm,
        toast,
        dismiss,
        run,
    }
})
