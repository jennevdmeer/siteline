import * as v from 'valibot'

export const Id = v.pipe(v.string(), v.uuid())
export const Ids = v.pipe(v.array(Id), v.maxLength(100000))
export const Path = v.pipe(v.string(), v.maxLength(4096))
export const Paths = v.pipe(v.array(Path), v.minLength(1), v.maxLength(10000))
export const Name = v.pipe(v.string(), v.minLength(1), v.maxLength(255))
export const Side = v.picklist(['local', 'remote'])
export const Secret = v.pipe(v.string(), v.minLength(1), v.maxLength(1024))
export const Host = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(255), v.regex(/^[^\s/@]+$/))
export const Port = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535))
export const Username = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100))
export const None = v.undefined()

export function createRouter({ ipcMain, trusted }) {
    function handle(channel, schema, handler) {
        ipcMain.handle(channel, async (event, payload) => {
            if (!trusted(event)) {
                return { ok: false, message: 'This request is refused' }
            }

            const parsed = v.safeParse(schema, payload)

            if (!parsed.success) {
                return { ok: false, message: 'This request is not valid' }
            }

            try {
                return { ok: true, value: await handler(parsed.output) }
            } catch (error) {
                return { ok: false, message: error instanceof Error ? error.message : 'Something went wrong' }
            }
        })
    }

    function listen(channel, schema, handler) {
        ipcMain.on(channel, (event, payload) => {
            if (!trusted(event)) {
                return
            }

            const parsed = v.safeParse(schema, payload)

            if (parsed.success) {
                handler(parsed.output)
            }
        })
    }

    return { handle, listen }
}
