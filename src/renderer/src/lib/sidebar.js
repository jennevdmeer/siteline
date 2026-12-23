import { computed, ref } from 'vue'
import { useSettings } from '../stores/settings.js'
import { useUi } from '../stores/ui.js'

const MIN_WIDTH = 160
const MAX_WIDTH = 480
const COLLAPSE_BELOW = 120

const drag = ref(null)

export function useSidebar() {
    const ui = useUi()
    const settings = useSettings()

    const collapsed = computed(() => drag.value?.collapsed ?? settings.data.sidebarCollapsed)
    const style = computed(() => (collapsed.value ? undefined : { width: `${drag.value?.width ?? settings.data.sidebarWidth}px` }))

    function save(values) {
        return ui.run(() => settings.patch(values))
    }

    function startResize(event) {
        drag.value = { collapsed: collapsed.value, width: settings.data.sidebarWidth }
        event.currentTarget.setPointerCapture(event.pointerId)
    }

    function resize(event) {
        if (drag.value === null) {
            return
        }

        const offset = event.clientX - event.currentTarget.parentElement.getBoundingClientRect().left

        if (offset < COLLAPSE_BELOW) {
            drag.value = { collapsed: true, width: drag.value.width }
        } else {
            drag.value = { collapsed: false, width: Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, offset))) }
        }
    }

    async function stopResize(event) {
        if (drag.value === null) {
            return
        }

        event.currentTarget.releasePointerCapture(event.pointerId)
        await save({ sidebarCollapsed: drag.value.collapsed, sidebarWidth: drag.value.width })
        drag.value = null
    }

    function toggle() {
        return save({ sidebarCollapsed: !settings.data.sidebarCollapsed })
    }

    return { collapsed, style, resizing: computed(() => drag.value !== null), startResize, resize, stopResize, toggle }
}
