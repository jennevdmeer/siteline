import { describe, expect, it } from 'vitest'
import { resolveNames, safeName } from '../../src/main/files/names.js'

function resolved(names, platform) {
    return Object.fromEntries([...resolveNames(names, platform)].map(([name, result]) => [name, result.name]))
}

describe('file names on Windows', () => {
    it('leaves a normal name alone', () => {
        expect(safeName('index.php', 'win32')).toBe('index.php')
    })

    it.each([
        ['aux.php', '_aux.php'],
        ['CON', '_CON'],
        ['com1.txt', '_com1.txt'],
        ['a:b.txt', 'a_b.txt'],
        ['what?.txt', 'what_.txt'],
        ['trailing.', 'trailing'],
        ['trailing ', 'trailing'],
        ['...', '_'],
        ['tab\tname', 'tab_name'],
    ])('renames %s to %s', (name, expected) => {
        expect(safeName(name, 'win32')).toBe(expected)
    })

    it('does not treat a name that only starts like a reserved one as reserved', () => {
        expect(safeName('console.log', 'win32')).toBe('console.log')
        expect(safeName('auxiliary.php', 'win32')).toBe('auxiliary.php')
    })

    it('numbers a name that differs only in case', () => {
        expect(resolved(['Readme.md', 'readme.md', 'README.md'], 'win32')).toEqual({
            'README.md': 'README.md',
            'Readme.md': 'Readme (2).md',
            'readme.md': 'readme (3).md',
        })
    })

    it('does not rename a valid name to make room for a fixed one', () => {
        expect(resolved(['a:b', 'a_b'], 'win32')).toEqual({ 'a:b': 'a_b (2)', a_b: 'a_b' })
    })

    it('gives the reason for each rename', () => {
        const result = resolveNames(['Readme', 'readme', 'a:b'], 'win32')

        expect(result.get('Readme').reason).toBeNull()
        expect(result.get('readme').reason).toBe('case')
        expect(result.get('a:b').reason).toBe('invalid')
    })
})

describe('file names on macOS', () => {
    it('allows the characters Windows refuses', () => {
        expect(resolved(['aux.php', 'a:b', 'what?'], 'darwin')).toEqual({ 'aux.php': 'aux.php', 'a:b': 'a:b', 'what?': 'what?' })
    })

    it('numbers names that differ only in case or in Unicode form', () => {
        expect(resolved(['Readme', 'readme'], 'darwin')).toEqual({ Readme: 'Readme', readme: 'readme (2)' })
        expect(resolved(['café', 'café'], 'darwin')).toEqual({ 'café': 'café', 'café': 'café (2)' })
    })
})

describe('file names on Linux', () => {
    it('changes nothing', () => {
        expect(resolved(['Readme', 'readme', 'aux', 'a:b'], 'linux')).toEqual({ Readme: 'Readme', readme: 'readme', aux: 'aux', 'a:b': 'a:b' })
    })
})
