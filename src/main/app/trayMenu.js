function label(text) {
    return text.replace(/&/g, '&&')
}

export function siteMenu(sites, open) {
    const byGroup = new Map()

    for (const site of [...sites].sort((a, b) => a.name.localeCompare(b.name))) {
        if (!byGroup.has(site.group)) {
            byGroup.set(site.group, [])
        }

        byGroup.get(site.group).push({ label: label(site.name), click: () => open(site.id) })
    }

    const groups = [...byGroup.entries()].sort(([a], [b]) => (a === '') - (b === '') || a.localeCompare(b))

    if (groups.length === 1 && groups[0][0] === '') {
        return groups[0][1]
    }

    return groups.map(([name, items]) => ({ label: name === '' ? 'No group' : label(name), submenu: items }))
}
