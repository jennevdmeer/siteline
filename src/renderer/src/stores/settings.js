import { defineStore } from 'pinia'
import { computed, ref, watchEffect } from 'vue'
import { api } from '../api.js'
import { applyThemeFiles, builtinThemes } from '../themes.js'

export const useSettings = defineStore('settings', () => {
    const data = ref(null)
    const info = ref({ platform: '', home: '' })
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const systemDark = ref(darkQuery.matches)

    darkQuery.addEventListener('change', (event) => {
        systemDark.value = event.matches
    })

    const themeFiles = ref([])
    const themeErrors = ref([])
    const themes = computed(() => [
        ...builtinThemes,
        ...themeFiles.value.map((theme) => ({ id: theme.id, name: theme.name, base: theme.extends, file: true })),
    ])

    function resolveTheme(chosen) {
        if (themes.value.some((theme) => theme.id === chosen)) {
            return chosen
        }

        return systemDark.value ? 'dark' : 'light'
    }

    const preview = ref(null)
    const themeId = computed(() => resolveTheme(preview.value?.theme ?? data.value?.theme ?? 'system'))
    const terminalTheme = computed(() => preview.value?.terminalTheme ?? data.value?.terminalTheme ?? '')

    function themeAttrs(id) {
        const theme = themes.value.find((candidate) => candidate.id === id)

        if (theme === undefined) {
            return {}
        }

        return { 'data-theme': theme.base, 'data-theme-file': theme.file ? theme.id : undefined }
    }

    async function loadThemes() {
        const result = await api.themes.list()

        applyThemeFiles(result.themes)
        themeFiles.value = result.themes
        themeErrors.value = result.errors
    }

    const isMac = computed(() => info.value.platform === 'darwin')
    const environments = computed(() => (data.value?.environments ?? []).map(complete))

    function complete(environment) {
        const all = environment.confirm === true
        const confirm = { remove: all, overwrite: all, upload: all, paste: all }

        if (typeof environment.confirm === 'object' && environment.confirm !== null) {
            Object.assign(confirm, environment.confirm)
        }

        return { text: '#ffffff', ...environment, confirm }
    }

    function environmentOf(site) {
        return environments.value.find((environment) => environment.id === site?.environment) ?? null
    }

    function environmentStyle(site) {
        const environment = environmentOf(site)

        return environment === null ? undefined : { '--sb-env': environment.color, '--sb-env-text': environment.text }
    }

    function guardOf(site, action) {
        const environment = environmentOf(site)

        return environment !== null && environment.confirm[action] ? { site: site.name, environment } : null
    }

    watchEffect(() => {
        const attrs = themeAttrs(themeId.value)

        document.documentElement.dataset.theme = attrs['data-theme']

        if (attrs['data-theme-file'] === undefined) {
            delete document.documentElement.dataset.themeFile
        } else {
            document.documentElement.dataset.themeFile = attrs['data-theme-file']
        }
    })

    async function load() {
        const [settings, details] = await Promise.all([api.settings.get(), api.app.info()])

        data.value = settings
        info.value = details
        await loadThemes()
    }

    async function patch(values) {
        data.value = await api.settings.patch(values)
    }

    async function refresh() {
        data.value = await api.settings.get()
    }

    return { data, info, preview, themeId, terminalTheme, themes, themeFiles, themeErrors, themeAttrs, resolveTheme, loadThemes, isMac, environments, environmentOf, environmentStyle, guardOf, load, patch, refresh }
})
