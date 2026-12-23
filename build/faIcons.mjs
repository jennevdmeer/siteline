import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const MODULE_ID = 'virtual:fa-icons'
const METADATA = 'node_modules/@fortawesome/fontawesome-pro/metadata/icons.yml'
const STYLE = 'regular'

function unquote(value) {
    return value.replace(/^['"]|['"]$/g, '')
}

export function parseIcons(text) {
    const icons = []
    let current = null
    let section = null

    for (const line of text.split(/\r?\n/)) {
        const top = /^(\S.*):\s*$/.exec(line)

        if (top !== null) {
            current = { name: unquote(top[1]), label: '', terms: [], styles: [] }
            icons.push(current)
            section = null

            continue
        }

        if (current === null) {
            continue
        }

        const label = /^ {2}label: (.*)$/.exec(line)

        if (label !== null) {
            current.label = unquote(label[1])
            section = null

            continue
        }

        if (/^ {2}styles:\s*$/.test(line)) {
            section = 'styles'

            continue
        }

        if (/^ {4}terms:\s*$/.test(line)) {
            section = 'terms'

            continue
        }

        const item = /^\s+- (.*)$/.exec(line)

        if (item !== null) {
            if (section !== null) {
                current[section].push(unquote(item[1]))
            }

            continue
        }

        if (/^ {2}\S/.test(line)) {
            section = null
        }
    }

    return icons
        .filter((icon) => icon.styles.includes(STYLE))
        .map((icon) => [icon.name, [icon.label, ...icon.terms].join(' ').toLowerCase()])
}

export function faIcons(root) {
    return {
        name: 'fa-icons',
        resolveId(id) {
            return id === MODULE_ID ? `\0${MODULE_ID}` : null
        },
        load(id) {
            if (id !== `\0${MODULE_ID}`) {
                return null
            }

            return `export default ${JSON.stringify(parseIcons(readFileSync(resolve(root, METADATA), 'utf8')))}`
        },
    }
}
