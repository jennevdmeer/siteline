import { describe, expect, it } from 'vitest'
import { parseLogin } from '../../src/renderer/src/lib/login.js'

describe('pasted login', () => {
    it.each([
        ['tester@example.test', { host: 'example.test', username: 'tester' }],
        ['tester@example.test:2222', { host: 'example.test', username: 'tester', port: 2222 }],
        ['example.test:2222', { host: 'example.test', port: 2222 }],
        ['sftp://tester@example.test/home/tester/public_html', { host: 'example.test', username: 'tester', remoteDir: '/home/tester/public_html' }],
        ['ssh://tester:s3cret@example.test:22/', { host: 'example.test', username: 'tester', password: 's3cret', port: 22 }],
        ['sftp://example.test', { host: 'example.test' }],
        ['  tester@example.test  ', { host: 'example.test', username: 'tester' }],
        ['sftp://tester:p%40ss@example.test', { host: 'example.test', username: 'tester', password: 'p@ss' }],
        ['tester@[2001:db8::1]:2222', { host: '2001:db8::1', username: 'tester', port: 2222 }],
    ])('reads %s', (text, expected) => {
        expect(parseLogin(text)).toEqual(expected)
    })

    it.each(['example.test', '192.168.1.10', 'two words', 'https://example.test/page', ''])('leaves %s alone', (text) => {
        expect(parseLogin(text)).toBeNull()
    })
})
