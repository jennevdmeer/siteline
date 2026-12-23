import { None } from '../ipc.js'

export function registerThemes({ router, themes, shell }) {
    router.handle('themes:list', None, () => themes.list())
    router.handle('themes:openFolder', None, async () => {
        await themes.list()

        const failure = await shell.openPath(themes.dir)

        if (failure !== '') {
            throw new Error(failure)
        }
    })
}
