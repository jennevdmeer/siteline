import { describe, expect, it } from 'vitest'
import { fromHome } from '../../src/main/files/remote.js'

describe('remote paths', () => {
    it.each([
        [null, '.'],
        ['', '.'],
        ['~', '.'],
        ['~/', '.'],
        ['~/public_html', 'public_html'],
        ['~/sites/example/public_html', 'sites/example/public_html'],
        ['/var/www', '/var/www'],
        ['public_html', 'public_html'],
        ['~backup', '~backup'],
    ])('reads %s as %s from the login directory', (dir, expected) => {
        expect(fromHome(dir)).toBe(expected)
    })
})
