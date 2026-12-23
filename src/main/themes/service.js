import { promises as fs } from 'node:fs'
import path from 'node:path'
import { seeds } from './seeds.js'

const ANSI = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const MAX_FILE_SIZE = 65536
const MAX_THEMES = 100

export const COLOR_KEYS = [
    'page',
    'surface',
    'raised',
    'line',
    'field-line',
    'text',
    'muted',
    'heading',
    'accent',
    'primary',
    'primary-hover',
    'on-primary',
    'soft',
    'soft-hover',
    'on-soft',
    'danger',
    'backdrop',
    'term-bg',
    'term-fg',
    'term-cursor',
    'term-selection',
    ...ANSI.map((name) => `ansi-${name}`),
    ...ANSI.map((name) => `ansi-bright-${name}`),
]

const COLOR = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i
const BASES = ['light', 'dark']
const RESERVED = [...BASES, 'system']

export function parseTheme(fileName, text) {
    let data

    try {
        data = JSON.parse(text)
    } catch (error) {
        throw new Error(`is not valid JSON: ${error.message}`, { cause: error })
    }

    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('holds no theme')
    }

    if (typeof data.name !== 'string' || data.name.trim() === '' || data.name.length > 40) {
        throw new Error('needs a "name" of at most 40 characters')
    }

    if (!BASES.includes(data.extends)) {
        throw new Error('needs "extends" set to "light" or "dark"')
    }

    if (data.colors === null || typeof data.colors !== 'object' || Array.isArray(data.colors)) {
        throw new Error('needs a "colors" object')
    }

    const colors = {}

    for (const [key, value] of Object.entries(data.colors)) {
        if (!COLOR_KEYS.includes(key)) {
            throw new Error(`has an unknown colour "${key}"`)
        }

        if (typeof value !== 'string' || !COLOR.test(value)) {
            throw new Error(`has a value for "${key}" that is not a colour like #1e293b or #1e293b80`)
        }

        colors[key] = value.toLowerCase()
    }

    const slug = path.basename(fileName, '.json').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)

    if (slug === '' || RESERVED.includes(slug)) {
        throw new Error('needs a file name of its own, with letters or digits')
    }

    return { id: slug, name: data.name.trim(), extends: data.extends, colors }
}

export function createThemeService({ dir, io = fs }) {
    async function seed() {
        try {
            await io.access(dir)

            return
        } catch {
            await io.mkdir(dir, { recursive: true })
        }

        for (const [fileName, theme] of Object.entries(seeds)) {
            await io.writeFile(path.join(dir, fileName), JSON.stringify(theme, null, 4), 'utf8')
        }
    }

    async function list() {
        await seed()

        const themes = []
        const errors = []
        const files = (await io.readdir(dir)).filter((name) => name.toLowerCase().endsWith('.json')).sort().slice(0, MAX_THEMES)

        for (const fileName of files) {
            try {
                const target = path.join(dir, fileName)

                if ((await io.stat(target)).size > MAX_FILE_SIZE) {
                    throw new Error('is too large for a theme')
                }

                const theme = parseTheme(fileName, await io.readFile(target, 'utf8'))

                if (themes.some((existing) => existing.id === theme.id)) {
                    throw new Error('has the same name as another theme file')
                }

                themes.push(theme)
            } catch (error) {
                errors.push(`${fileName} ${error.message}`)
            }
        }

        return { themes, errors }
    }

    return { list, dir }
}
