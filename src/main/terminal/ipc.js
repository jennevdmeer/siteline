import * as v from 'valibot'
import { Id } from '../ipc.js'

const Size = {
    cols: v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(1000)),
    rows: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000)),
}

export function registerTerminal({ router, terminal }) {
    router.handle('terminal:open', v.strictObject({ siteId: Id, ...Size }), ({ siteId, cols, rows }) => terminal.open(siteId, { cols, rows }))
    router.listen('terminal:write', v.strictObject({ siteId: Id, data: v.pipe(v.string(), v.maxLength(1048576)) }), ({ siteId, data }) => terminal.write(siteId, data))
    router.listen('terminal:resize', v.strictObject({ siteId: Id, ...Size }), ({ siteId, cols, rows }) => terminal.resize(siteId, { cols, rows }))
}
