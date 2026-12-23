import { promises as fs } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { COLOR_KEYS, createThemeService, parseTheme } from '../../src/main/themes/service.js'
import { tempDir } from '../support/temp.js'

function theme(overrides = {}) {
    return JSON.stringify({ name: 'Mine', extends: 'dark', colors: { page: '#101418', backdrop: '#10141880' }, ...overrides })
}

describe('theme files', () => {
    it('reads a theme and names it after its file', () => {
        expect(parseTheme('Lens Dark.json', theme())).toEqual({
            id: 'lens-dark',
            name: 'Mine',
            extends: 'dark',
            colors: { page: '#101418', backdrop: '#10141880' },
        })
    })

    it.each([
        ['text that is not JSON', '{ nope', 'not valid JSON'],
        ['a missing name', theme({ name: '' }), '"name"'],
        ['a base that is not light or dark', theme({ extends: 'nord' }), '"extends"'],
        ['an unknown colour name', theme({ colors: { banana: '#ffffff' } }), 'unknown colour "banana"'],
        ['a value that is not a hex colour', theme({ colors: { page: 'red' } }), 'not a colour'],
        ['a value that carries CSS', theme({ colors: { page: '#fff; } body { display: none' } }), 'not a colour'],
        ['a missing colours object', theme({ colors: null }), '"colors"'],
    ])('refuses %s', (label, text, message) => {
        expect(() => parseTheme('mine.json', text)).toThrow(message)
    })

    it('refuses a file named after a built-in theme', () => {
        expect(() => parseTheme('dark.json', theme())).toThrow('file name of its own')
        expect(() => parseTheme('System.json', theme())).toThrow('file name of its own')
    })

    it('creates the folder with the shipped themes on first use', async () => {
        const dir = path.join(await tempDir(), 'themes')
        const { themes, errors } = await createThemeService({ dir }).list()

        expect(errors).toEqual([])
        expect(themes.map((item) => [item.id, item.name, item.extends])).toEqual([
            ['ayu-dark', 'Ayu Dark', 'dark'],
            ['ayu-light', 'Ayu Light', 'light'],
            ['ayu-mirage', 'Ayu Mirage', 'dark'],
            ['catppuccin-latte', 'Catppuccin Latte', 'light'],
            ['catppuccin-mocha', 'Catppuccin Mocha', 'dark'],
            ['dracula', 'Dracula', 'dark'],
            ['github-dark', 'GitHub Dark', 'dark'],
            ['github-light', 'GitHub Light', 'light'],
            ['gruvbox-dark', 'Gruvbox Dark', 'dark'],
            ['gruvbox-light', 'Gruvbox Light', 'light'],
            ['monokai', 'Monokai', 'dark'],
            ['night-owl', 'Night Owl', 'dark'],
            ['nord', 'Nord', 'dark'],
            ['one-dark', 'One Dark', 'dark'],
            ['one-light', 'One Light', 'light'],
            ['rose-pine-dawn', 'Rosé Pine Dawn', 'light'],
            ['rose-pine', 'Rosé Pine', 'dark'],
            ['solarized-dark', 'Solarized Dark', 'dark'],
            ['solarized-light', 'Solarized Light', 'light'],
            ['tokyo-night', 'Tokyo Night', 'dark'],
        ])
    })

    it('ships themes that set every colour', async () => {
        const dir = path.join(await tempDir(), 'themes')
        const { themes } = await createThemeService({ dir }).list()

        for (const item of themes) {
            expect(Object.keys(item.colors).sort(), item.id).toEqual([...COLOR_KEYS].sort())
        }
    })

    it('does not put the shipped themes back once the folder exists', async () => {
        const dir = path.join(await tempDir(), 'themes')
        const service = createThemeService({ dir })

        await service.list()
        await fs.rm(path.join(dir, 'nord.json'))

        expect((await service.list()).themes.map((item) => item.id)).not.toContain('nord')
    })

    it('loads the good files and reports the broken ones by name', async () => {
        const dir = path.join(await tempDir(), 'themes')
        const service = createThemeService({ dir })

        await service.list()
        await fs.writeFile(path.join(dir, 'mine.json'), theme())
        await fs.writeFile(path.join(dir, 'broken.json'), theme({ colors: { page: 'red' } }))
        await fs.writeFile(path.join(dir, 'notes.txt'), 'not a theme')

        const { themes, errors } = await service.list()

        expect(themes.map((item) => item.id)).toContain('mine')
        expect(themes.map((item) => item.id)).not.toContain('broken')
        expect(errors).toEqual(['broken.json has a value for "page" that is not a colour like #1e293b or #1e293b80'])
    })
})
