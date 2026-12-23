import { describe, expect, it } from 'vitest'
import { siteMenu } from '../../src/main/app/trayMenu.js'

function site(id, name, group) {
    return { id, name, group }
}

function shape(items) {
    return items.map((item) => (item.submenu === undefined ? item.label : [item.label, shape(item.submenu)]))
}

describe('tray site menu', () => {
    it('lists the groups by name with their sites, and the sites without a group last', () => {
        const menu = siteMenu([
            site('1', 'Zeta', 'Clients'),
            site('2', 'Loose', ''),
            site('3', 'Alpha', 'Clients'),
            site('4', 'Intranet', 'Agency'),
        ], () => {})

        expect(shape(menu)).toEqual([
            ['Agency', ['Intranet']],
            ['Clients', ['Alpha', 'Zeta']],
            ['No group', ['Loose']],
        ])
    })

    it('lists the sites directly when none has a group', () => {
        expect(shape(siteMenu([site('1', 'Beta', ''), site('2', 'Alpha', '')], () => {}))).toEqual(['Alpha', 'Beta'])
    })

    it('opens the site that is clicked', () => {
        const opened = []
        const menu = siteMenu([site('1', 'Alpha', 'Clients'), site('2', 'Beta', 'Clients')], (id) => opened.push(id))

        menu[0].submenu[1].click()

        expect(opened).toEqual(['2'])
    })

    it('keeps an ampersand in a name as text', () => {
        expect(shape(siteMenu([site('1', 'Bed & Bath', 'R&D')], () => {}))).toEqual([['R&&D', ['Bed && Bath']]])
    })
})
