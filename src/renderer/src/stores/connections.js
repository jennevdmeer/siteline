import { defineStore } from 'pinia'
import { reactive } from 'vue'
import { api } from '../api.js'
import { useSettings } from './settings.js'
import { useSites } from './sites.js'
import { useUi } from './ui.js'

export const useConnections = defineStore('connections', () => {
    const states = reactive({})

    function apply(state) {
        states[state.siteId] = state
    }

    function stateOf(siteId) {
        return states[siteId] ?? { siteId, state: 'disconnected', message: null, idle: false }
    }

    function isConnected(siteId) {
        return stateOf(siteId).state === 'connected'
    }

    async function init() {
        const ui = useUi()
        const sites = useSites()

        api.on('connections:state', apply)
        api.on('connections:idle', ({ siteId, minutes }) => {
            const site = sites.byId(siteId)

            if (site !== null) {
                ui.toast(`${site.name} has been idle for ${minutes} minutes`, 'warning')
            }
        })

        for (const state of await api.connections.states()) {
            apply(state)
        }
    }

    async function connect(siteId) {
        const ui = useUi()
        const site = useSites().byId(siteId)
        let input = { siteId }

        for (;;) {
            const result = await api.connections.connect(input)

            if (result.ok) {
                await useSites().load()
                await useSettings().refresh()

                return true
            }

            if (result.reason === 'password') {
                const answer = await ui.open('password', { site, message: result.message, save: result.hasPassword })

                if (answer === null) {
                    return false
                }

                input = { siteId, password: answer.password, save: answer.save }

                continue
            }

            if (result.reason === 'hostkey-unknown') {
                const trusted = await ui.open('hostkey', { site, result })

                if (trusted !== true) {
                    return false
                }

                await api.connections.trustHostKey({ siteId, fingerprint: result.received.fingerprint })

                continue
            }

            if (result.reason === 'hostkey-changed') {
                const forget = await ui.open('hostkey-changed', { site, result })

                if (forget === true) {
                    await api.connections.forgetHostKey({ siteId })
                    ui.toast(`The stored key for ${result.host} is removed. Connect again to check the new one.`, 'warning')
                }

                return false
            }

            ui.toast(result.message, 'error')

            return false
        }
    }

    function open(siteId) {
        const ui = useUi()

        ui.selectSite(siteId)

        if (stateOf(siteId).state === 'disconnected') {
            return ui.run(() => connect(siteId))
        }

        return Promise.resolve(true)
    }

    function disconnect(siteId) {
        return api.connections.disconnect({ siteId })
    }

    return { states, stateOf, isConnected, init, connect, open, disconnect }
})
