import { describe, expect, it } from 'vitest'
import { parseIcons } from '../../build/faIcons.mjs'

const metadata = `'0':
  changes:
    - 6.0.0-beta1
    - 6.2.0
  label: '0'
  search:
    terms:
      - digit zero
      - 'null'
  styles:
    - solid
    - regular
  unicode: '30'
  voted: false
flask:
  changes:
    - 1.0.0
  label: Flask
  search:
    terms:
      - beaker
      - chemistry
  styles:
    - solid
    - regular
    - light
  unicode: f0c3
github:
  changes:
    - 2.0.0
  label: GitHub
  search:
    terms: []
  styles:
    - brands
  unicode: f09b
`

describe('icon metadata', () => {
    it('lists the icons of the regular style with their search words', () => {
        expect(parseIcons(metadata)).toEqual([
            ['0', '0 digit zero null'],
            ['flask', 'flask beaker chemistry'],
        ])
    })

    it('reads the installed package', async () => {
        const { readFileSync } = await import('node:fs')
        const icons = parseIcons(readFileSync(new URL('../../node_modules/@fortawesome/fontawesome-pro/metadata/icons.yml', import.meta.url), 'utf8'))
        const names = icons.map(([name]) => name)

        expect(icons.length).toBeGreaterThan(2000)
        expect(names).toContain('triangle-exclamation')
        expect(names).toContain('flask')
        expect(names).not.toContain('github')
    })
})
