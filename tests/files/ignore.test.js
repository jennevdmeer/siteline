import { describe, expect, it } from 'vitest'
import { createSkipFilter } from '../../src/main/files/ignore.js'

const ignoreList = ['Thumbs.db', 'desktop.ini', '.DS_Store', '._*']

describe('skip filter', () => {
    it('skips the names on the ignore list, whatever their case', () => {
        const skip = createSkipFilter({ skipHidden: false, ignoreList })

        expect(skip('Thumbs.db')).toBe(true)
        expect(skip('thumbs.DB')).toBe(true)
        expect(skip('.DS_Store')).toBe(true)
        expect(skip('._photo.jpg')).toBe(true)
    })

    it('keeps everything else, hidden files included', () => {
        const skip = createSkipFilter({ skipHidden: false, ignoreList })

        expect(skip('index.php')).toBe(false)
        expect(skip('.env')).toBe(false)
        expect(skip('Thumbs.db.bak')).toBe(false)
        expect(skip('my._file')).toBe(false)
    })

    it('skips hidden files when asked', () => {
        const skip = createSkipFilter({ skipHidden: true, ignoreList: [] })

        expect(skip('.env')).toBe(true)
        expect(skip('.git')).toBe(true)
        expect(skip('index.php')).toBe(false)
    })

    it('treats a dot in a pattern as a dot', () => {
        const skip = createSkipFilter({ skipHidden: false, ignoreList: ['a.b'] })

        expect(skip('a.b')).toBe(true)
        expect(skip('axb')).toBe(false)
    })

    it('skips nothing with an empty list', () => {
        const skip = createSkipFilter({ skipHidden: false, ignoreList: [] })

        expect(skip('Thumbs.db')).toBe(false)
    })
})
