import { None } from '../ipc.js'

export function registerUpdates({ router, updates }) {
    router.handle('updates:state', None, () => updates.state())
    router.handle('updates:check', None, () => updates.check())
    router.handle('updates:install', None, () => updates.install())
}
