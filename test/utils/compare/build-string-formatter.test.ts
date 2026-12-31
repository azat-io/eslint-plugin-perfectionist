import { describe, expect, it } from 'vitest'

import { buildStringFormatter } from '../../../utils/compare/build-string-formatter'

const EM_SPACE = '\u{2003}'
const FOUR_PER_EM_SPACE = '\u{2005}'
const SIX_PER_EM_SPACE = '\u{2006}'
const THIN_SPACE = '\u{2009}'
const HAIR_SPACE = '\u{200A}'

describe('buildStringFormatter', () => {
  it("should ignore case when 'ignoreCase' is true", () => {
    let formatString = buildStringFormatter({
      specialCharacters: 'keep',
      ignoreCase: true,
    })
    expect(formatString('FooBar')).toBe('foobar')
  })

  it('should remove space characters', () => {
    let formatString = buildStringFormatter({
      specialCharacters: 'keep',
      ignoreCase: false,
    })
    expect(
      formatString(
        `a b${FOUR_PER_EM_SPACE}c${HAIR_SPACE}d${SIX_PER_EM_SPACE}e${THIN_SPACE}fg${EM_SPACE}h`,
      ),
    ).toBe('abcdefgh')
  })

  describe('special characters', () => {
    let stringWithSpecialCharacters = '!@#Foo,Bar!$%^'

    it("should remove special characters when option is 'remove'", () => {
      let formatString = buildStringFormatter({
        specialCharacters: 'remove',
        ignoreCase: false,
      })
      expect(formatString(stringWithSpecialCharacters)).toBe('FooBar')
    })

    it("should keep special characters when option is 'keep'", () => {
      let formatString = buildStringFormatter({
        specialCharacters: 'keep',
        ignoreCase: false,
      })
      expect(formatString(stringWithSpecialCharacters)).toBe('!@#Foo,Bar!$%^')
    })

    it("should trim left leading special characters when option is 'trim'", () => {
      let formatString = buildStringFormatter({
        specialCharacters: 'trim',
        ignoreCase: false,
      })
      expect(formatString(stringWithSpecialCharacters)).toBe('Foo,Bar!$%^')
    })

    it("should keep non-Latin letters when option is 'remove'", () => {
      let formatString = buildStringFormatter({
        specialCharacters: 'remove',
        ignoreCase: false,
      })
      expect(formatString('_你好, 世界/हिंदी')).toBe('你好世界हिंदी')
    })

    it("should keep leading non-Latin letters when option is 'trim'", () => {
      let formatString = buildStringFormatter({
        specialCharacters: 'trim',
        ignoreCase: false,
      })
      expect(formatString('_你好')).toBe('你好')
      expect(formatString('हिंदी')).toBe('हिंदी')
    })
  })
})
