import { describe, expect, it } from 'vitest'
import { decodeStrict, isText, lineStart } from '../../src/main/files/text.js'

describe('text check', () => {
    it('accepts UTF-8 text', () => {
        expect(isText(Buffer.from('<?php echo "café";\n'), true)).toBe(true)
        expect(isText(Buffer.alloc(0), true)).toBe(true)
    })

    it('refuses a NUL byte and invalid UTF-8', () => {
        expect(isText(Buffer.from([0x50, 0x4b, 0x00, 0x03]), true)).toBe(false)
        expect(isText(Buffer.from([0x61, 0xff, 0x62]), true)).toBe(false)
    })

    it('accepts a character cut off at the end of a sample only', () => {
        const cut = Buffer.from('café').subarray(0, 4)

        expect(isText(cut, false)).toBe(true)
        expect(isText(cut, true)).toBe(false)
    })
})

describe('strict decoding', () => {
    it('keeps a byte order mark', () => {
        expect(decodeStrict(Buffer.from('﻿a'))).toBe('﻿a')
    })

    it('returns null for invalid UTF-8', () => {
        expect(decodeStrict(Buffer.from([0x61, 0xff]))).toBeNull()
    })
})

describe('line start', () => {
    it('is the byte after the first line break', () => {
        expect(lineStart(Buffer.from('ree\nfour\n'))).toBe(4)
    })

    it('is the first whole character when there is no later line', () => {
        expect(lineStart(Buffer.from('éa').subarray(1))).toBe(1)
        expect(lineStart(Buffer.from('abc'))).toBe(0)
        expect(lineStart(Buffer.from('abc\n'))).toBe(0)
    })
})
