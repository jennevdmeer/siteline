import { None } from '../ipc.js'

export function registerUpdates({ router, updates }) {
    router.handle('updates:state', None, () => updates.state())
    router.handle('updates:check', None, () => updates.check({ manual: true }))
    router.handle('updates:download', None, () => updates.download())
    router.handle('updates:skip', None, () => updates.skip())
    router.handle('updates:install', None, () => updates.install())
}
