import * as v from 'valibot'
import { Host, Id, None, Port, Secret, Username } from '../ipc.js'

const Test = v.strictObject({
    siteId: v.optional(Id),
    host: Host,
    port: Port,
    username: Username,
    password: v.optional(Secret),
})

const Connect = v.strictObject({
    siteId: Id,
    password: v.optional(Secret),
    save: v.optional(v.boolean()),
})

export function registerConnections({ router, connections, emit }) {
    connections.events.on('state', (state) => emit('connections:state', state))
    connections.events.on('idle', (notice) => emit('connections:idle', notice))

    router.handle('connections:states', None, () => connections.states())
    router.handle('connections:connect', Connect, ({ siteId, password, save }) => connections.connect(siteId, { password, save }))
    router.handle('connections:disconnect', v.strictObject({ siteId: Id }), ({ siteId }) => connections.disconnect(siteId))
    router.handle(
        'connections:trustHostKey',
        v.strictObject({ siteId: Id, fingerprint: v.pipe(v.string(), v.maxLength(100)) }),
        ({ siteId, fingerprint }) => connections.trustHostKey(siteId, fingerprint),
    )
    router.handle('connections:test', Test, (input) => connections.test(input))
    router.handle(
        'connections:trustTestedKey',
        v.strictObject({ host: Host, port: Port, fingerprint: v.pipe(v.string(), v.maxLength(100)) }),
        ({ host, port, fingerprint }) => connections.trustTestedKey(host, port, fingerprint),
    )
    router.handle('connections:forgetHostKey', v.strictObject({ siteId: Id }), ({ siteId }) => connections.forgetHostKey(siteId))
}
