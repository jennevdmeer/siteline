function toPattern(entry) {
    const escaped = entry.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')

    return new RegExp(`^${escaped}$`, 'i')
}

export function createSkipFilter({ skipHidden, ignoreList }) {
    const patterns = ignoreList.map(toPattern)

    return (name) => {
        if (skipHidden && name.startsWith('.')) {
            return true
        }

        return patterns.some((pattern) => pattern.test(name))
    }
}
