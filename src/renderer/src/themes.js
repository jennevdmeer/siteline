export const builtinThemes = [
    { id: 'light', name: 'Light', base: 'light' },
    { id: 'dark', name: 'Dark', base: 'dark' },
]

const ANSI = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const sheet = new CSSStyleSheet()

document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]

function camel(prefix, name) {
    return prefix === '' ? name : `${prefix}${name[0].toUpperCase()}${name.slice(1)}`
}

export function applyThemeFiles(themes) {
    const rules = themes.map((theme) => {
        const colors = Object.entries(theme.colors).map(([key, value]) => `--sb-${key}: ${value};`).join(' ')

        return `[data-theme-file="${theme.id}"] { ${colors} }`
    })

    sheet.replaceSync(rules.join('\n'))
}

export function terminalTheme(element) {
    const style = getComputedStyle(element)
    const read = (name) => style.getPropertyValue(name).trim()
    const theme = {
        background: read('--sb-term-bg'),
        foreground: read('--sb-term-fg'),
        cursor: read('--sb-term-cursor'),
        cursorAccent: read('--sb-term-bg'),
        selectionBackground: read('--sb-term-selection'),
    }

    for (const name of ANSI) {
        theme[name] = read(`--sb-ansi-${name}`)
        theme[camel('bright', name)] = read(`--sb-ansi-bright-${name}`)
    }

    return theme
}

export function terminalFont(element) {
    return getComputedStyle(element).getPropertyValue('--font-mono').trim()
}
