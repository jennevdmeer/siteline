function segments(path, windows) {
    return path.split(windows ? /[\\/]+/ : /\/+/).filter((part) => part !== '')
}

function join(parts, windows) {
    if (!windows) {
        return `/${parts.join('/')}`
    }

    return parts.length === 1 ? `${parts[0]}\\` : parts.join('\\')
}

export function mirrorStep({ from, to, fromWindows, other, otherWindows }) {
    const before = segments(from, fromWindows)
    const after = segments(to, fromWindows)
    const target = segments(other, otherWindows)
    let common = 0

    while (common < before.length && common < after.length && before[common] === after[common]) {
        common += 1
    }

    const up = before.length - common
    const floor = otherWindows ? 1 : 0

    if (from === '' || to === '' || other === '' || target.length - up < floor) {
        return null
    }

    return join([...target.slice(0, target.length - up), ...after.slice(common)], otherWindows)
}
