import * as v from 'valibot'
import { Id, Ids, None, Path, Paths } from '../ipc.js'

const Plan = v.strictObject({
    siteId: Id,
    direction: v.picklist(['upload', 'download']),
    sources: Paths,
    targetDir: Path,
    skipHidden: v.boolean(),
    useIgnoreList: v.boolean(),
})

const Selection = v.strictObject({ ids: v.optional(Ids) })

export function registerTransfers({ router, transfers }) {
    router.handle('transfers:list', None, () => transfers.list())
    router.handle('transfers:plan', Plan, (input) => transfers.plan(input))
    router.handle('transfers:check', v.strictObject({ id: Id, names: v.picklist(['rename', 'skip']) }), (input) => transfers.check(input))
    router.handle('transfers:commit', v.strictObject({ id: Id, existing: v.picklist(['overwrite', 'skip']) }), (input) => transfers.commit(input))
    router.handle('transfers:cancel', v.strictObject({ id: Id }), (input) => transfers.cancel(input))
    router.handle('transfers:requeue', Selection, (input) => transfers.requeue(input))
    router.handle('transfers:remove', Selection, (input) => transfers.remove(input))
    router.handle('transfers:clearDone', None, () => transfers.clearDone())
}
