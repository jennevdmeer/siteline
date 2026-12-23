import * as v from 'valibot'
import { Id, Name, Path, Paths, Side } from '../ipc.js'
import { EDIT_LIMIT_MAX } from '../storage/settings.js'
import { openDocument, readEarlier, saveDocument } from './document.js'
import { validName as validLocalName } from './local.js'
import { createRemoteFiles, validName as validRemoteName } from './remote.js'

const Target = { siteId: Id, side: Side }
const Offset = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

const Saved = {
    content: v.pipe(v.string(), v.maxLength(EDIT_LIMIT_MAX)),
    eol: v.picklist(['lf', 'crlf']),
    mtime: v.pipe(v.number(), v.minValue(0)),
    size: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    overwrite: v.boolean(),
}

export function registerFiles({ router, connections, settings, local }) {
    async function filesFor({ siteId, side }) {
        if (side === 'local') {
            return local
        }

        connections.touch(siteId)

        return createRemoteFiles(await connections.sftp(siteId))
    }

    function checkName(side, name) {
        const valid = side === 'local' ? validLocalName(name) : validRemoteName(name)

        if (!valid) {
            throw new Error('This name is not allowed')
        }
    }

    router.handle('files:list', v.strictObject({ ...Target, path: v.nullable(Path) }), async (input) => {
        const listing = await (await filesFor(input)).list(input.path)

        await settings.rememberDir(input.siteId, input.side, listing.path)

        return listing
    })

    router.handle('files:rename', v.strictObject({ ...Target, path: Path, name: Name }), async (input) => {
        checkName(input.side, input.name)
        await (await filesFor(input)).rename(input.path, input.name)
    })

    router.handle('files:move', v.strictObject({ ...Target, paths: Paths, dir: Path }), async (input) => {
        await (await filesFor(input)).move(input.paths, input.dir)
    })

    router.handle('files:remove', v.strictObject({ ...Target, paths: Paths }), async (input) => {
        await (await filesFor(input)).remove(input.paths)
    })

    router.handle('files:makeDir', v.strictObject({ ...Target, dir: Path, name: Name }), async (input) => {
        checkName(input.side, input.name)
        await (await filesFor(input)).makeDir(input.dir, input.name)
    })

    router.handle('files:makeFile', v.strictObject({ ...Target, dir: Path, name: Name }), async (input) => {
        checkName(input.side, input.name)
        await (await filesFor(input)).makeFile(input.dir, input.name)
    })

    router.handle(
        'files:chmod',
        v.strictObject({ siteId: Id, path: Path, mode: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(0o7777)) }),
        async (input) => {
            await (await filesFor({ siteId: input.siteId, side: 'remote' })).chmod(input.path, input.mode)
        },
    )

    router.handle('files:kinds', v.strictObject({ paths: Paths }), ({ paths }) => local.kinds(paths))

    router.handle('files:open', v.strictObject({ ...Target, path: Path, mode: v.picklist(['view', 'edit']) }), async (input) => {
        return openDocument(await filesFor(input), input.path, input.mode, await settings.get())
    })

    router.handle('files:readEarlier', v.strictObject({ ...Target, path: Path, before: Offset }), async (input) => {
        return readEarlier(await filesFor(input), input.path, input.before, await settings.get())
    })

    router.handle('files:save', v.strictObject({ ...Target, path: Path, ...Saved }), async ({ siteId, side, path, ...saved }) => {
        return saveDocument(await filesFor({ siteId, side }), path, saved, await settings.get())
    })
}
