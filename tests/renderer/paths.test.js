import { describe, expect, it } from 'vitest'
import { mirrorStep } from '../../src/renderer/src/lib/paths.js'

function fromLocal(from, to, other) {
    return mirrorStep({ from, to, fromWindows: true, other, otherWindows: false })
}

function fromRemote(from, to, other) {
    return mirrorStep({ from, to, fromWindows: false, other, otherWindows: true })
}

describe('mirroring a step to the other pane', () => {
    it('goes into the same folder', () => {
        expect(fromLocal('D:\\site', 'D:\\site\\css\\deep', '/home/public_html')).toBe('/home/public_html/css/deep')
        expect(fromRemote('/home/public_html', '/home/public_html/css', 'D:\\site')).toBe('D:\\site\\css')
    })

    it('goes up and sideways', () => {
        expect(fromLocal('D:\\site\\css', 'D:\\site', '/home/public_html/css')).toBe('/home/public_html')
        expect(fromLocal('D:\\site\\css', 'D:\\site\\img', '/home/public_html/css')).toBe('/home/public_html/img')
        expect(fromRemote('/home/a', '/home', 'D:\\site')).toBe('D:\\')
        expect(fromLocal('D:\\a', 'D:\\', '/home')).toBe('/')
    })

    it('has no answer above the root or from the list of drives', () => {
        expect(fromLocal('D:\\a', 'D:\\', '/')).toBeNull()
        expect(fromRemote('/home/a/b', '/home', 'D:\\site')).toBeNull()
        expect(fromLocal('', 'D:\\', '/home')).toBeNull()
        expect(fromLocal('D:\\', '', '/home')).toBeNull()
    })
})
