import { useSettings } from '../stores/settings.js'
import { useUi } from '../stores/ui.js'
import { formatSize } from './format.js'

export function chooseMode({ entry, side, mode, viewing = false }) {
    const ui = useUi()
    const { wholeFileLimit, editLimit } = useSettings().data

    if (mode === 'view' || entry.size <= wholeFileLimit) {
        return Promise.resolve(mode)
    }

    const allowed = entry.size <= editLimit
    const better = side === 'remote' ? 'the terminal' : 'an editor on this computer'
    const choices = []

    if (!viewing) {
        choices.push({ value: 'view', label: 'View instead', kind: 'secondary' })
    }

    if (allowed) {
        choices.push({ value: 'edit', label: 'Edit anyway', kind: 'danger' })
    }

    return ui.open('choice', {
        title: `${entry.name} is ${formatSize(entry.size)}`,
        message: allowed
            ? `Editing loads all of it into memory and writes all of it back on save. For a file this size, ${better} is the better tool.`
            : `A file over ${formatSize(editLimit)} is not opened for editing. Use ${better} for a file this size.`,
        choices,
    })
}

export async function openDocument({ site, side, entry, mode }) {
    const chosen = await chooseMode({ entry, side, mode })

    if (chosen === null) {
        return false
    }

    return useUi().open('file', { site, side, entry, mode: chosen })
}
