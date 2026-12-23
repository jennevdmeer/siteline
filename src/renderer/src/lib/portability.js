import { api } from '../api.js'
import { useSites } from '../stores/sites.js'
import { useUi } from '../stores/ui.js'
import { plural } from './format.js'

export async function exportSites() {
    const ui = useUi()
    const answer = await ui.open('passphrase', {
        title: 'Export sites',
        message: 'Sites, passwords and host keys go into one file, encrypted with this passphrase.',
        create: true,
        confirmLabel: 'Export',
        submit: (passphrase) => api.sites.exportFile({ passphrase }),
    })

    if (answer !== null && answer.result !== null) {
        ui.toast(`${plural(answer.result.count, 'site')} exported to ${answer.result.name}`)
    }
}

export async function importSites() {
    const ui = useUi()
    const sites = useSites()
    const chosen = await api.sites.importChoose()

    if (chosen === null) {
        return
    }

    const answer = await ui.open('passphrase', {
        title: `Import ${chosen.name}`,
        create: false,
        confirmLabel: 'Open',
        submit: (passphrase) => api.sites.importOpen({ token: chosen.token, passphrase }),
    })

    if (answer === null) {
        await api.sites.importCancel()

        return
    }

    let overwrite = false

    if (answer.result.existing.length > 0) {
        const choice = await ui.open('import-existing', { names: answer.result.existing })

        if (choice === null) {
            await api.sites.importCancel()

            return
        }

        overwrite = choice === 'overwrite'
    }

    const { count } = await api.sites.importApply({ token: chosen.token, overwrite })

    await sites.load()
    ui.toast(`${plural(count, 'site')} imported`)
}
