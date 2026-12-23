import * as v from 'valibot'
import { Id, None } from '../ipc.js'
import { EDIT_LIMIT_MAX, MEGABYTE } from '../storage/settings.js'

const Limit = v.pipe(v.number(), v.integer(), v.minValue(MEGABYTE), v.maxValue(EDIT_LIMIT_MAX))

const Environment = v.strictObject({
    id: v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,40}$/)),
    name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(30)),
    icon: v.pipe(v.string(), v.regex(/^[a-z0-9-]{1,40}$/)),
    color: v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i)),
    text: v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i)),
    confirm: v.strictObject({
        remove: v.boolean(),
        overwrite: v.boolean(),
        upload: v.boolean(),
        paste: v.boolean(),
    }),
})

const Patch = v.strictObject({
    theme: v.optional(v.pipe(v.string(), v.maxLength(40))),
    terminalTheme: v.optional(v.pipe(v.string(), v.maxLength(40))),
    sidebarCollapsed: v.optional(v.boolean()),
    sidebarWidth: v.optional(v.pipe(v.number(), v.integer(), v.minValue(160), v.maxValue(480))),
    autoConnect: v.optional(v.boolean()),
    autoUpdate: v.optional(v.boolean()),
    defaultView: v.optional(v.picklist(['terminal', 'files', 'split'])),
    rememberViews: v.optional(v.boolean()),
    minimizeToTray: v.optional(v.boolean()),
    closeToTray: v.optional(v.boolean()),
    idleMinutes: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1440))),
    flash: v.optional(v.strictObject({ idle: v.boolean(), transfer: v.boolean(), connection: v.boolean() })),
    skipHidden: v.optional(v.boolean()),
    useIgnoreList: v.optional(v.boolean()),
    ignoreList: v.optional(v.pipe(v.array(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(255))), v.maxLength(200))),
    wholeFileLimit: v.optional(Limit),
    editLimit: v.optional(Limit),
    environments: v.optional(v.pipe(v.array(Environment), v.maxLength(20))),
})

const View = v.strictObject({
    siteId: Id,
    view: v.picklist(['terminal', 'files', 'split']),
    ratio: v.pipe(v.number(), v.minValue(0.1), v.maxValue(0.9)),
})

export function registerSettings({ router, settings, changed = () => {} }) {
    router.handle('settings:get', None, () => settings.get())
    router.handle('settings:patch', Patch, async (values) => {
        const next = await settings.patch(values)

        changed(next)

        return next
    })
    router.handle('settings:rememberView', View, ({ siteId, view, ratio }) => settings.rememberView(siteId, { view, ratio }))
    router.handle('settings:rememberSync', v.strictObject({ siteId: Id, on: v.boolean() }), ({ siteId, on }) => settings.rememberSync(siteId, on))
}
