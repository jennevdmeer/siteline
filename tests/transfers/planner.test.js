import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyNames, countFiles, findExisting, flatten } from '../../src/main/transfers/planner.js'

function file(name, size = 10) {
    return { name, source: `/src/${name}`, type: 'file', size, mtime: 1700000000, children: [] }
}

function dir(name, children = []) {
    return { name, source: `/src/${name}`, type: 'dir', size: 0, mtime: 1700000000, children }
}

describe('transfer planner', () => {
    it('counts files and bytes through the tree', () => {
        expect(countFiles([file('a', 5), dir('d', [file('b', 7), dir('e', [file('c', 1)])])])).toEqual({ files: 3, bytes: 13 })
    })

    it('lists every name problem with its path and proposal', () => {
        const nodes = [dir('site', [file('aux.php'), file('Readme'), file('readme'), dir('a:b', [file('ok.txt')])])]

        expect(applyNames(nodes, 'win32')).toEqual([
            { path: 'site/aux.php', proposed: '_aux.php', reason: 'invalid' },
            { path: 'site/readme', proposed: 'readme (2)', reason: 'case' },
            { path: 'site/a:b', proposed: 'a_b', reason: 'invalid' },
        ])
    })

    it('finds no problems for an upload', () => {
        expect(applyNames([dir('site', [file('aux.php'), file('Readme'), file('readme')])], 'linux')).toEqual([])
    })

    it('flattens to target paths with the proposed names', () => {
        const nodes = [dir('site', [file('aux.php'), dir('a:b', [file('ok.txt')])])]

        applyNames(nodes, 'win32')

        expect(flatten(nodes, '/target', path.posix.join, { skipRenamed: false }).map((entry) => entry.target)).toEqual([
            '/target/site/_aux.php',
            '/target/site/a_b/ok.txt',
        ])
    })

    it('leaves out renamed entries and what is inside them when skipping', () => {
        const nodes = [dir('site', [file('aux.php'), file('index.php'), dir('a:b', [file('ok.txt')])])]

        applyNames(nodes, 'win32')

        expect(flatten(nodes, '/target', path.posix.join, { skipRenamed: true }).map((entry) => entry.target)).toEqual([
            '/target/site/index.php',
        ])
    })

    it('keeps an empty folder as an entry of its own', () => {
        const nodes = [dir('site', [dir('empty'), file('index.php')])]

        applyNames(nodes, 'linux')

        expect(flatten(nodes, '/target', path.posix.join, { skipRenamed: false })).toMatchObject([
            { kind: 'dir', target: '/target/site/empty' },
            { kind: 'file', target: '/target/site/index.php' },
        ])
    })

    it('finds the files that already exist, listing each folder once', async () => {
        const nodes = [dir('site', [file('index.php'), file('new.php'), dir('css', [file('app.css')])])]
        const listed = []
        const present = { '/target/site': ['index.php', 'css'], '/target/site/css': ['APP.CSS'] }

        applyNames(nodes, 'linux')

        const entries = flatten(nodes, '/target', path.posix.join, { skipRenamed: false })
        const names = async (target) => {
            listed.push(target)

            return present[target] ?? []
        }

        const exact = await findExisting(entries, { names, dirname: path.posix.dirname, foldCase: false })
        const folded = await findExisting(entries, { names, dirname: path.posix.dirname, foldCase: true })

        expect(exact.map((entry) => entry.name)).toEqual(['index.php'])
        expect(folded.map((entry) => entry.name)).toEqual(['index.php', 'app.css'])
        expect(listed.slice(0, 2)).toEqual(['/target/site', '/target/site/css'])
        expect(listed).toHaveLength(4)
    })
})
