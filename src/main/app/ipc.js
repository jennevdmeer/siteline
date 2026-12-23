import os from 'node:os'
import * as v from 'valibot'
import { None, Path } from '../ipc.js'

const Url = v.pipe(v.string(), v.maxLength(2048), v.url(), v.regex(/^https?:\/\//i))

const Color = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i))

export function registerApp({ router, shell, clipboard, dialogs, settings, setTitleBar, quit, version, platform = process.platform }) {
    router.handle('app:quit', None, () => quit())
    router.handle('app:titleBar', v.strictObject({ color: Color, symbolColor: Color }), (colors) => setTitleBar(colors))
    router.handle('app:info', None, () => ({ platform, home: os.homedir(), version }))
    router.handle('app:openExternal', v.strictObject({ url: Url }), ({ url }) => shell.openExternal(url))
    router.handle('app:clipboardRead', None, () => clipboard.readText())
    router.handle('app:clipboardWrite', v.strictObject({ text: v.pipe(v.string(), v.maxLength(10485760)) }), ({ text }) => clipboard.writeText(text))
    router.handle('app:chooseDirectory', v.strictObject({ current: v.optional(Path) }), async ({ current }) => {
        const last = (await settings.get()).lastBrowseDir
        const chosen = await dialogs.openDirectory({ defaultPath: current ?? (last === '' ? undefined : last) })

        if (chosen !== null) {
            await settings.patch({ lastBrowseDir: chosen })
        }

        return chosen
    })
}
