import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import rule from '../../rules/sort-named-exports'
import { Alphabet } from '../../utils/alphabet'

describe('sort-named-exports', () => {
  let { invalid, valid } = createRuleTester({
    name: 'sort-named-exports',
    parser: typescriptParser,
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it(`sorts named exports`, async () => {
      await valid({
        code: 'export { a }',
        options: [options],
      })

      await valid({
        code: 'export { aaa, bb, c }',
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
        output: dedent`
          export {
            aaa,
            bb,
            c
          }
        `,
        code: dedent`
          export {
            aaa,
            c,
            bb
          }
        `,
        options: [options],
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          export {
            A,
            D,

            C,

            B,
            E,
          }
        `,
        code: dedent`
          export {
            D,
            A,

            C,

            E,
            B,
          }
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('preserves comments with their associated nodes', async () => {
      await invalid({
        output: dedent`
          export {
            // Ignore this comment

            // A4
            // A3
            /*
             * A2
             */
            // A1
            a,

            /**
             * Ignore this comment as well
             */

            // B1
            b
          }
        `,
        code: dedent`
          export {
            // Ignore this comment

            // B1
            b,

            /**
             * Ignore this comment as well
             */

            // A4
            // A3
            /*
             * A2
             */
            // A1
            a
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [options],
      })
    })

    it('moves comments before an element on the same line', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            /* a */ a,
            /* b */ b
          }
        `,
        code: dedent`
          export {
            /* b */ b,
            /* a */ a
          }
        `,
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'type-export',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          export {
            // Part: A
            type D,
            // Not partition comment
            BBB,
            CC,
            // Part: B
            AAAA,
            E,
            // Part: C
            // Not partition comment
            FFF,
            GG,
          }
        `,
        code: dedent`
          export {
            // Part: A
            CC,
            type D,
            // Not partition comment
            BBB,
            // Part: B
            AAAA,
            E,
            // Part: C
            GG,
            // Not partition comment
            FFF,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-export'],
          },
        ],
      })
    })

    it('keeps partition comments in place next to other comments', async () => {
      await invalid({
        output: dedent`
          export {
            c,
            // Comment A
            // Part: A
            a,
            /** Comment B */
            b
          }
        `,
        code: dedent`
          export {
            c,
            // Comment A
            // Part: A
            /** Comment B */
            b,
            a
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          export {
            // Comment
            BB,
            // Other comment
            A,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: true,
          },
        ],
      })
    })

    it('supports multiple partition comment patterns', async () => {
      await invalid({
        output: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          }
        `,
        code: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'BB', left: 'C' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: ['Partition Comment', 'Part:', 'Other'],
          },
        ],
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          export {
            E,
            F,
            // I am a partition comment because I don't have f o o
            A,
            B,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: ['^(?!.*foo).*$'],
          },
        ],
      })
    })

    it('ignores block comments when line comments are specified', async () => {
      await invalid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export {
            /* Comment */
            A,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            /* Comment */
            A,
          }
        `,
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            // Comment
            A,
          }
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            // B
            B,
            // A
            A,
          }
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            // I am a partition comment because I don't have f o o
            A,
          }
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export {
            // Comment
            A,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            // Comment
            A,
          }
        `,
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* Comment */
            A,
          }
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            /* B */
            B,
            /* A */
            A,
          }
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          }
        `,
      })
    })

    it('allows to trim special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          export { _a, b, _c }
        `,
      })
    })

    it('allows to remove special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          export { ab, a_c }
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          export { 你好, 世界, a, A, b, B }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        code: dedent`
          export { a as "A", b as "B" };
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export { a as "A", b as "B" };
        `,
        code: dedent`
          export { b as "B", a as "A" };
        `,
        options: [options],
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, b
          }
        `,
        code: dedent`
          export {
            b, a
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, b,
          }
        `,
        code: dedent`
          export {
            b, a,
          }
        `,
        options: [options],
      })
    })

    it('handles "ignoreAlias" option', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          export {
            a as b,
            b as a,
          }
        `,
        code: dedent`
          export {
            b as a,
            a as b,
          }
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            'a' as b,
            'b' as a,
          } from './module'
        `,
        code: dedent`
          export {
            'b' as a,
            'a' as b,
          } from './module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
      })
    })

    it('allows overriding options in groups', async () => {
      await invalid({
        options: [
          {
            groups: [
              {
                type: 'alphabetical',
                newlinesInside: 1,
                group: 'unknown',
                order: 'desc',
              },
            ],
            type: 'unsorted',
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          export {
            b,

            a,
          }
        `,
        code: dedent`
          export {
            a,
            b,
          }
        `,
      })
    })

    it('filters on modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'typeElements',
              leftGroup: 'unknown',
              right: 'b',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'typeElements',
                modifiers: ['type'],
              },
            ],
            groups: ['typeElements', 'unknown'],
          },
        ],
        output: dedent`
          export {
            type b,
            a,
          }
        `,
        code: dedent`
          export {
            a,
            type b,
          }
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array with string pattern', ['noMatch', 'hello']],
      ['object pattern with flags', { pattern: 'HELLO', flags: 'i' }],
      [
        'array with object pattern',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])(
      'filters on elementNamePattern with %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'typesStartingWithHello',
                  modifiers: ['type'],
                  elementNamePattern,
                },
              ],
              groups: ['typesStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'typesStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloType',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsGroupOrder',
            },
          ],
          output: dedent`
            export {
              type helloType,
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
              type helloType,
            }
          `,
        })
      },
    )

    it('sorts custom groups by overriding type and order', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedTypesByLineLength',
                modifiers: ['type'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedTypesByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          export {
            type dddd,
            type ccc,
            type eee,
            type bb,
            type ff,
            type a,
            type g,
            m,
            o,
            p,
          }
        `,
        code: dedent`
          export {
            type a,
            type bb,
            type ccc,
            type dddd,
            m,
            type eee,
            type ff,
            type g,
            o,
            p,
          }
        `,
      })
    })

    it('sorts custom groups by overriding fallbackSort', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                fallbackSort: {
                  type: 'alphabetical',
                  order: 'asc',
                },
                elementNamePattern: '^foo',
                type: 'line-length',
                groupName: 'foo',
                order: 'desc',
              },
            ],
            type: 'alphabetical',
            groups: ['foo'],
            order: 'asc',
          },
        ],
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedNamedExportsOrder',
          },
        ],
        output: dedent`
          export {
            fooBar,
            fooZar,
          }
        `,
        code: dedent`
          export {
            fooZar,
            fooBar,
          }
        `,
      })
    })

    it('does not sort custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedTypes',
                modifiers: ['type'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedTypes', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedTypes',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          }
        `,
        code: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          }
        `,
      })
    })

    it('sorts custom group blocks', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    elementNamePattern: 'foo|Foo',
                    modifiers: ['type'],
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'cFoo',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type cFoo,
            foo,
            type a,
          }
        `,
        code: dedent`
          export {
            type a,
            type cFoo,
            foo,
          }
        `,
      })
    })

    it('allows to use regex for element names in custom groups', async () => {
      await valid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
            type: 'alphabetical',
          },
        ],
        code: dedent`
          export {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          }
        `,
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'b', left: 'z' },
          },
        ],
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            newlinesBetween: 0,
          },
        ],
        code: dedent`
          export {
              a,


             y,
            z,

                b,
          }
        `,
        output: dedent`
          export {
              a,
             b,
            y,
                z,
          }
        `,
      })
    })

    it('removes newlines inside groups when newlinesInside is 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            newlinesInside: 0,
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'b', left: 'z' },
          },
        ],
        output: dedent`
          export {
              a,


             b,
            y,
                z,
          }
        `,
        code: dedent`
          export {
              a,


             y,
            z,

                b,
          }
        `,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          export {
            a,
            /* docs

             * more
             */
            b,
          }
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            /* docs

             * more
             */
            a,
            b,
          }
        `,
        code: dedent`
          export {
            b,
            /* docs

             * more
             */
            a,
          }
        `,
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          export {
            a, /* docs
             * more
             */

            b,
          }
        `,
        code: dedent`
          export {
            a, /* docs
             * more
             */
            b,
          }
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          export {
            a,
            /* docs

             * more
             */
            b,
          }
        `,
        code: dedent`
          export {
            a,
            /* docs

             * more
             */

            b,
          }
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          export {
              a,


             y,
            z,

                b,
          }
        `,
        output: dedent`
          export {
              a,
             b,
            y,

                z,
          }
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              { elementNamePattern: 'a', groupName: 'a' },
              { elementNamePattern: 'b', groupName: 'b' },
              { elementNamePattern: 'c', groupName: 'c' },
              { elementNamePattern: 'd', groupName: 'd' },
              { elementNamePattern: 'e', groupName: 'e' },
            ],
            groups: [
              'a',
              { newlinesBetween: 1 },
              'b',
              { newlinesBetween: 1 },
              'c',
              { newlinesBetween: 0 },
              'd',
              { newlinesBetween: 'ignore' },
              'e',
            ],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'd', left: 'c' },
          },
        ],
        code: dedent`
            export {
            a,
            b,


            c,

            d,


            e,
          }
        `,
        output: dedent`
          export {
            a,

            b,

            c,
            d,


            e,
          }
        `,
      })
    })

    it.each([
      ['2 and 0', 2, 0],
      ['2 and ignore', 2, 'ignore'],
      ['0 and 2', 0, 2],
      ['ignore and 2', 'ignore', 2],
    ])(
      'enforces newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,


              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it.each([
      ['1', 1],
      ['2', 2],
      ['ignore', 'ignore'],
      ['0', 0],
    ])(
      'enforces no newline when global option is %s and 0 exists between all groups',
      async (_description, globalNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { elementNamePattern: 'c', groupName: 'c' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                { newlinesBetween: 0 },
                'unusedGroup',
                { newlinesBetween: 0 },
                'b',
                { newlinesBetween: 1 },
                'c',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })
      },
    )

    it.each([
      ['ignore and 0', 'ignore', 0],
      ['0 and ignore', 0, 'ignore'],
    ])(
      'does not enforce newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })

        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: 'b|c',
                groupName: 'b|c',
              },
            ],
            groups: ['unknown', 'b|c'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            a, // Comment after

            b,
            c,
          }
        `,
        code: dedent`
          export {
            b,
            a, // Comment after

            c,
          }
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, /* a */
            b /* b */ }
        `,
        code: dedent`
          export {
            b, /* b */
            a /* a */ }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a,
            b // b
           }
        `,
        code: dedent`
          export {
            b, // b
            a }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            a, // a
            b, // b
            c // c
          }
        `,
        code: dedent`
          export {
            a, // a
            c, // c
            b // b
          }
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, /* comment
             */
            b
          }
        `,
        code: dedent`
          export {
            b, /* comment
             */
            a
          }
        `,
        options: [options],
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            partitionByComment: true,
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          export {
            a,

            // Partition comment

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          export {
            a,

            // Partition comment

            c,
            b,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        ['string pattern', 'foo'],
        ['array with string patterns', ['noMatch', 'foo']],
        ['regex pattern object', { pattern: 'FOO', flags: 'i' }],
        [
          'array with regex pattern object',
          ['noMatch', { pattern: 'FOO', flags: 'i' }],
        ],
      ])(
        'applies conditional configuration when all names match %s',
        async (_description, allNamesMatchPattern) => {
          await invalid({
            options: [
              {
                ...options,
                useConfigurationIf: {
                  allNamesMatchPattern,
                },
              },
              {
                ...options,
                customGroups: [
                  {
                    elementNamePattern: '^r$',
                    groupName: 'r',
                  },
                  {
                    elementNamePattern: '^g$',
                    groupName: 'g',
                  },
                  {
                    elementNamePattern: '^b$',
                    groupName: 'b',
                  },
                ],
                useConfigurationIf: {
                  allNamesMatchPattern: '^[rgb]$',
                },
                groups: ['r', 'g', 'b'],
              },
            ],
            errors: [
              {
                data: {
                  rightGroup: 'g',
                  leftGroup: 'b',
                  right: 'g',
                  left: 'b',
                },
                messageId: 'unexpectedNamedExportsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedNamedExportsGroupOrder',
              },
            ],
            output: dedent`
              export { r, g, b }
            `,
            code: dedent`
              export { b, g, r }
            `,
          })
        },
      )

      it('does not take the alias into account when ignoreAlias is true', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                allNamesMatchPattern: '^[ab]$',
              },
              ignoreAlias: true,
            },
            { type: 'unsorted' },
          ],
          errors: [
            {
              data: {
                right: 'a',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export {
              a as z,
              b as y,
            }
          `,
          code: dedent`
            export {
              b as y,
              a as z,
            }
          `,
        })
      })

      it('takes the alias into account when ignoreAlias is false', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                allNamesMatchPattern: '^[yz]$',
              },
              ignoreAlias: false,
            },
            { type: 'unsorted' },
          ],
          errors: [
            {
              data: {
                right: 'y',
                left: 'z',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export {
              b as y,
              a as z,
            }
          `,
          code: dedent`
            export {
              a as z,
              b as y,
            }
          `,
        })
      })
    })

    describe('useConfigurationIf.matchesAstSelector', () => {
      it('skips config when selector does not match the sorted node type', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'VariableDeclaration',
              },
              type: 'unsorted',
            },
          ],
          errors: [
            {
              data: {
                right: 'a',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export { a, b }
          `,
          code: dedent`
            export { b, a }
          `,
        })
      })

      it('applies config when selector matches the sorted node type', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            export { b, a }
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
              },
              type: 'alphabetical',
            },
            {
              type: 'unsorted',
            },
          ],
          errors: [
            {
              data: {
                right: 'a',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export { a, b }
          `,
          code: dedent`
            export { b, a }
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                allNamesMatchPattern: '^[ab]$',
              },
              type: 'alphabetical',
              order: 'desc',
            },
            {
              type: 'unsorted',
            },
          ],
          errors: [
            {
              data: {
                right: 'b',
                left: 'a',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export { b, a }
          `,
          code: dedent`
            export { a, b }
          `,
        })
      })

      it('applies first matching option when selectors overlap', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ExportNamedDeclaration',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            export { b, a }
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
              },
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ExportNamedDeclaration',
              },
              type: 'unsorted',
            },
          ],
          errors: [
            {
              data: {
                right: 'a',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export { a, b }
          `,
          code: dedent`
            export { b, a }
          `,
        })
      })

      it('picks the first matching option when multiple options match', async () => {
        await invalid({
          options: [
            {
              ...options,
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ExportNamedDeclaration',
              },
              type: 'unsorted',
            },
          ],
          errors: [
            {
              data: {
                right: 'a',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsOrder',
            },
          ],
          output: dedent`
            export { a, b }
          `,
          code: dedent`
            export { b, a }
          `,
        })
      })
    })
  })

  describe('natural', () => {
    let options = {
      type: 'natural',
      order: 'asc',
    } as const

    it(`sorts named exports`, async () => {
      await valid({
        code: 'export { a }',
        options: [options],
      })

      await valid({
        code: 'export { aaa, bb, c }',
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
        output: dedent`
          export {
            aaa,
            bb,
            c
          }
        `,
        code: dedent`
          export {
            aaa,
            c,
            bb
          }
        `,
        options: [options],
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          export {
            A,
            D,

            C,

            B,
            E,
          }
        `,
        code: dedent`
          export {
            D,
            A,

            C,

            E,
            B,
          }
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'type-export',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          export {
            // Part: A
            type D,
            // Not partition comment
            BBB,
            CC,
            // Part: B
            AAAA,
            E,
            // Part: C
            // Not partition comment
            FFF,
            GG,
          }
        `,
        code: dedent`
          export {
            // Part: A
            CC,
            type D,
            // Not partition comment
            BBB,
            // Part: B
            AAAA,
            E,
            // Part: C
            GG,
            // Not partition comment
            FFF,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-export'],
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          export {
            // Comment
            BB,
            // Other comment
            A,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: true,
          },
        ],
      })
    })

    it('supports multiple partition comment patterns', async () => {
      await invalid({
        output: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          }
        `,
        code: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'BB', left: 'C' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: ['Partition Comment', 'Part:', 'Other'],
          },
        ],
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          export {
            E,
            F,
            // I am a partition comment because I don't have f o o
            A,
            B,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: ['^(?!.*foo).*$'],
          },
        ],
      })
    })

    it('ignores block comments when line comments are specified', async () => {
      await invalid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export {
            /* Comment */
            A,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            /* Comment */
            A,
          }
        `,
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            // Comment
            A,
          }
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            // B
            B,
            // A
            A,
          }
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            // I am a partition comment because I don't have f o o
            A,
          }
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export {
            // Comment
            A,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            // Comment
            A,
          }
        `,
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* Comment */
            A,
          }
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            /* B */
            B,
            /* A */
            A,
          }
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          }
        `,
      })
    })

    it('allows to trim special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          export { _a, b, _c }
        `,
      })
    })

    it('allows to remove special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          export { ab, a_c }
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          export { 你好, 世界, a, A, b, B }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        code: dedent`
          export { a as "A", b as "B" };
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export { a as "A", b as "B" };
        `,
        code: dedent`
          export { b as "B", a as "A" };
        `,
        options: [options],
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, b
          }
        `,
        code: dedent`
          export {
            b, a
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            a, b,
          }
        `,
        code: dedent`
          export {
            b, a,
          }
        `,
        options: [options],
      })
    })

    it('handles "ignoreAlias" option', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          export {
            a as b,
            b as a,
          }
        `,
        code: dedent`
          export {
            b as a,
            a as b,
          }
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
            'a' as b,
            'b' as a,
          } from './module'
        `,
        code: dedent`
          export {
            'b' as a,
            'a' as b,
          } from './module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
      })
    })

    it('filters on modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'typeElements',
              leftGroup: 'unknown',
              right: 'b',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'typeElements',
                modifiers: ['type'],
              },
            ],
            groups: ['typeElements', 'unknown'],
          },
        ],
        output: dedent`
          export {
            type b,
            a,
          }
        `,
        code: dedent`
          export {
            a,
            type b,
          }
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array with string pattern', ['noMatch', 'hello']],
      ['object pattern with flags', { pattern: 'HELLO', flags: 'i' }],
      [
        'array with object pattern',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])(
      'filters on elementNamePattern with %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'typesStartingWithHello',
                  modifiers: ['type'],
                  elementNamePattern,
                },
              ],
              groups: ['typesStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'typesStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloType',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsGroupOrder',
            },
          ],
          output: dedent`
            export {
              type helloType,
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
              type helloType,
            }
          `,
        })
      },
    )

    it('sorts custom groups by overriding type and order', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedTypesByLineLength',
                modifiers: ['type'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedTypesByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          export {
            type dddd,
            type ccc,
            type eee,
            type bb,
            type ff,
            type a,
            type g,
            m,
            o,
            p,
          }
        `,
        code: dedent`
          export {
            type a,
            type bb,
            type ccc,
            type dddd,
            m,
            type eee,
            type ff,
            type g,
            o,
            p,
          }
        `,
      })
    })

    it('sorts custom groups by overriding fallbackSort', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                fallbackSort: {
                  type: 'alphabetical',
                  order: 'asc',
                },
                elementNamePattern: '^foo',
                type: 'line-length',
                groupName: 'foo',
                order: 'desc',
              },
            ],
            type: 'alphabetical',
            groups: ['foo'],
            order: 'asc',
          },
        ],
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedNamedExportsOrder',
          },
        ],
        output: dedent`
          export {
            fooBar,
            fooZar,
          }
        `,
        code: dedent`
          export {
            fooZar,
            fooBar,
          }
        `,
      })
    })

    it('does not sort custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedTypes',
                modifiers: ['type'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedTypes', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedTypes',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          }
        `,
        code: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          }
        `,
      })
    })

    it('sorts custom group blocks', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    elementNamePattern: 'foo|Foo',
                    modifiers: ['type'],
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'cFoo',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type cFoo,
            foo,
            type a,
          }
        `,
        code: dedent`
          export {
            type a,
            type cFoo,
            foo,
          }
        `,
      })
    })

    it('allows to use regex for element names in custom groups', async () => {
      await valid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
            type: 'alphabetical',
          },
        ],
        code: dedent`
          export {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          }
        `,
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          export {
              a,


             y,
            z,

                b,
          }
        `,
        output: dedent`
          export {
              a,
             b,
            y,

                z,
          }
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              { elementNamePattern: 'a', groupName: 'a' },
              { elementNamePattern: 'b', groupName: 'b' },
              { elementNamePattern: 'c', groupName: 'c' },
              { elementNamePattern: 'd', groupName: 'd' },
              { elementNamePattern: 'e', groupName: 'e' },
            ],
            groups: [
              'a',
              { newlinesBetween: 1 },
              'b',
              { newlinesBetween: 1 },
              'c',
              { newlinesBetween: 0 },
              'd',
              { newlinesBetween: 'ignore' },
              'e',
            ],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'd', left: 'c' },
          },
        ],
        code: dedent`
            export {
            a,
            b,


            c,

            d,


            e,
          }
        `,
        output: dedent`
          export {
            a,

            b,

            c,
            d,


            e,
          }
        `,
      })
    })

    it.each([
      ['2 and 0', 2, 0],
      ['2 and ignore', 2, 'ignore'],
      ['0 and 2', 0, 2],
      ['ignore and 2', 'ignore', 2],
    ])(
      'enforces newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,


              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it.each([
      ['1', 1],
      ['2', 2],
      ['ignore', 'ignore'],
      ['0', 0],
    ])(
      'enforces no newline when global option is %s and 0 exists between all groups',
      async (_description, globalNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { elementNamePattern: 'c', groupName: 'c' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                { newlinesBetween: 0 },
                'unusedGroup',
                { newlinesBetween: 0 },
                'b',
                { newlinesBetween: 1 },
                'c',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })
      },
    )

    it.each([
      ['ignore and 0', 'ignore', 0],
      ['0 and ignore', 0, 'ignore'],
    ])(
      'does not enforce newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })

        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: 'b|c',
                groupName: 'b|c',
              },
            ],
            groups: ['unknown', 'b|c'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            a, // Comment after

            b,
            c,
          }
        `,
        code: dedent`
          export {
            b,
            a, // Comment after

            c,
          }
        `,
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            partitionByComment: true,
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          export {
            a,

            // Partition comment

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          export {
            a,

            // Partition comment

            c,
            b,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
      })
    })
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it(`sorts named exports`, async () => {
      await valid({
        code: 'export { a }',
        options: [options],
      })

      await valid({
        code: 'export { aaa, bb, c }',
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
        output: dedent`
          export {
            aaa,
            bb,
            c
          }
        `,
        code: dedent`
          export {
            aaa,
            c,
            bb
          }
        `,
        options: [options],
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'AAAAA', left: 'DD' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'BBBB', left: 'E' },
          },
        ],
        output: dedent`
          export {
            AAAAA,
            DD,

            CCC,

            BBBB,
            E,
          }
        `,
        code: dedent`
          export {
            DD,
            AAAAA,

            CCC,

            E,
            BBBB,
          }
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'type-export',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          export {
            // Part: A
            type D,
            // Not partition comment
            BBB,
            CC,
            // Part: B
            AAAA,
            E,
            // Part: C
            // Not partition comment
            FFF,
            GG,
          }
        `,
        code: dedent`
          export {
            // Part: A
            CC,
            type D,
            // Not partition comment
            BBB,
            // Part: B
            AAAA,
            E,
            // Part: C
            GG,
            // Not partition comment
            FFF,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-export'],
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          export {
            // Comment
            BB,
            // Other comment
            A,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: true,
          },
        ],
      })
    })

    it('supports multiple partition comment patterns', async () => {
      await invalid({
        output: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          }
        `,
        code: dedent`
          export {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'BB', left: 'C' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: ['Partition Comment', 'Part:', 'Other'],
          },
        ],
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          export {
            E,
            F,
            // I am a partition comment because I don't have f o o
            A,
            B,
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: ['^(?!.*foo).*$'],
          },
        ],
      })
    })

    it('ignores block comments when line comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        output: dedent`
          export {
            /* Comment */
            AA,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            /* Comment */
            AA,
          }
        `,
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            // Comment
            A,
          }
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            // B
            B,
            // A
            A,
          }
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            // I am a partition comment because I don't have f o o
            A,
          }
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          export {
            // Comment
            AA,
            B,
          }
        `,
        code: dedent`
          export {
            B,
            // Comment
            AA,
          }
        `,
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* Comment */
            A,
          }
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
        code: dedent`
          export {
            C,
            /* B */
            B,
            /* A */
            A,
          }
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
        code: dedent`
          export {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          }
        `,
      })
    })

    it('allows to trim special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          export { _aa, bbb, _c }
        `,
      })
    })

    it('allows to remove special characters', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          export { abc, a_c }
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          export { 你好, 世界, a, A, b, B }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        code: dedent`
          export { a as "A", b as "B" };
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          export { a as "AA", b as "B" };
        `,
        code: dedent`
          export { b as "B", a as "AA" };
        `,
        options: [options],
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          export {
            aa, b
          }
        `,
        code: dedent`
          export {
            b, aa
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          export {
            aa, b,
          }
        `,
        code: dedent`
          export {
            b, aa,
          }
        `,
        options: [options],
      })
    })

    it('handles "ignoreAlias" option', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          export {
            aa as b,
            b as a,
          }
        `,
        code: dedent`
          export {
            b as a,
            aa as b,
          }
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          export {
            'aa' as b,
            'b' as a,
          } from './module'
        `,
        code: dedent`
          export {
            'b' as a,
            'aa' as b,
          } from './module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
      })
    })

    it('filters on modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'typeElements',
              leftGroup: 'unknown',
              right: 'b',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'typeElements',
                modifiers: ['type'],
              },
            ],
            groups: ['typeElements', 'unknown'],
          },
        ],
        output: dedent`
          export {
            type b,
            a,
          }
        `,
        code: dedent`
          export {
            a,
            type b,
          }
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array with string pattern', ['noMatch', 'hello']],
      ['object pattern with flags', { pattern: 'HELLO', flags: 'i' }],
      [
        'array with object pattern',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])(
      'filters on elementNamePattern with %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'typesStartingWithHello',
                  modifiers: ['type'],
                  elementNamePattern,
                },
              ],
              groups: ['typesStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'typesStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloType',
                left: 'b',
              },
              messageId: 'unexpectedNamedExportsGroupOrder',
            },
          ],
          output: dedent`
            export {
              type helloType,
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
              type helloType,
            }
          `,
        })
      },
    )

    it('sorts custom groups by overriding type and order', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedTypesByLineLength',
                modifiers: ['type'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedTypesByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          export {
            type dddd,
            type ccc,
            type eee,
            type bb,
            type ff,
            type a,
            type g,
            m,
            o,
            p,
          }
        `,
        code: dedent`
          export {
            type a,
            type bb,
            type ccc,
            type dddd,
            m,
            type eee,
            type ff,
            type g,
            o,
            p,
          }
        `,
      })
    })

    it('sorts custom groups by overriding fallbackSort', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                fallbackSort: {
                  type: 'alphabetical',
                  order: 'asc',
                },
                elementNamePattern: '^foo',
                type: 'line-length',
                groupName: 'foo',
                order: 'desc',
              },
            ],
            type: 'alphabetical',
            groups: ['foo'],
            order: 'asc',
          },
        ],
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedNamedExportsOrder',
          },
        ],
        output: dedent`
          export {
            fooBar,
            fooZar,
          }
        `,
        code: dedent`
          export {
            fooZar,
            fooBar,
          }
        `,
      })
    })

    it('does not sort custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedTypes',
                modifiers: ['type'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedTypes', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedTypes',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          }
        `,
        code: dedent`
          export {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          }
        `,
      })
    })

    it('sorts custom group blocks', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    elementNamePattern: 'foo|Foo',
                    modifiers: ['type'],
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'cFoo',
              left: 'a',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            type cFoo,
            foo,
            type a,
          }
        `,
        code: dedent`
          export {
            type a,
            type cFoo,
            foo,
          }
        `,
      })
    })

    it('allows to use regex for element names in custom groups', async () => {
      await valid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
            type: 'alphabetical',
          },
        ],
        code: dedent`
          export {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          }
        `,
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'aaaa',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        errors: [
          {
            data: {
              left: 'aaaa',
              right: 'yy',
            },
            messageId: 'extraSpacingBetweenNamedExports',
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bbb', left: 'z' },
          },
        ],
        code: dedent`
          export {
              aaaa,


             yy,
            z,

                bbb,
          }
        `,
        output: dedent`
          export {
              aaaa,
             bbb,
            yy,

                z,
          }
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              { elementNamePattern: 'a', groupName: 'a' },
              { elementNamePattern: 'b', groupName: 'b' },
              { elementNamePattern: 'c', groupName: 'c' },
              { elementNamePattern: 'd', groupName: 'd' },
              { elementNamePattern: 'e', groupName: 'e' },
            ],
            groups: [
              'a',
              { newlinesBetween: 1 },
              'b',
              { newlinesBetween: 1 },
              'c',
              { newlinesBetween: 0 },
              'd',
              { newlinesBetween: 'ignore' },
              'e',
            ],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedExports',
            data: { right: 'd', left: 'c' },
          },
        ],
        code: dedent`
            export {
            a,
            b,


            c,

            d,


            e,
          }
        `,
        output: dedent`
          export {
            a,

            b,

            c,
            d,


            e,
          }
        `,
      })
    })

    it.each([
      ['2 and 0', 2, 0],
      ['2 and ignore', 2, 'ignore'],
      ['0 and 2', 0, 2],
      ['ignore and 2', 'ignore', 2],
    ])(
      'enforces newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,


              b,
            }
          `,
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it.each([
      ['1', 1],
      ['2', 2],
      ['ignore', 'ignore'],
      ['0', 0],
    ])(
      'enforces no newline when global option is %s and 0 exists between all groups',
      async (_description, globalNewlinesBetween) => {
        await invalid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { elementNamePattern: 'c', groupName: 'c' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                { newlinesBetween: 0 },
                'unusedGroup',
                { newlinesBetween: 0 },
                'b',
                { newlinesBetween: 1 },
                'c',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenNamedExports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            export {
              a,
              b,
            }
          `,
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })
      },
    )

    it.each([
      ['ignore and 0', 'ignore', 0],
      ['0 and ignore', 0, 'ignore'],
    ])(
      'does not enforce newlines when global option is %s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,

              b,
            }
          `,
        })

        await valid({
          options: [
            {
              ...options,
              customGroups: [
                { elementNamePattern: 'a', groupName: 'a' },
                { elementNamePattern: 'b', groupName: 'b' },
                { groupName: 'unusedGroup', elementNamePattern: 'X' },
              ],
              groups: [
                'a',
                'unusedGroup',
                { newlinesBetween: groupNewlinesBetween },
                'b',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            export {
              a,
              b,
            }
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: 'b|c',
                groupName: 'b|c',
              },
            ],
            groups: ['unknown', 'b|c'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedNamedExportsGroupOrder',
          },
        ],
        output: dedent`
          export {
            a, // Comment after

            b,
            c,
          }
        `,
        code: dedent`
          export {
            b,
            a, // Comment after

            c,
          }
        `,
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'aaa',
                groupName: 'a',
              },
            ],
            groups: ['a', 'unknown'],
            partitionByComment: true,
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          export {
            aaa,

            // Partition comment

            bb,
            c,
          } from 'module'
        `,
        code: dedent`
          export {
            aaa,

            // Partition comment

            c,
            bb,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
      })
    })
  })

  describe('custom', () => {
    let alphabet = Alphabet.generateRecommendedAlphabet()
      .sortByLocaleCompare('en-US')
      .getCharacters()

    let options = {
      type: 'custom',
      order: 'asc',
      alphabet,
    } as const

    it('sorts named exports', async () => {
      await valid({
        code: 'export { a }',
        options: [options],
      })

      await valid({
        code: 'export { aaa, bb, c }',
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
        output: dedent`
          export {
            aaa,
            bb,
            c
          }
        `,
        code: dedent`
          export {
            aaa,
            c,
            bb
          }
        `,
        options: [options],
      })
    })
  })

  describe('subgroup-order', () => {
    let options = {
      fallbackSort: {
        type: 'subgroup-order',
        order: 'asc',
      },
      type: 'line-length',
      order: 'desc',
    }

    it('fallback sorts by subgroup order', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
              {
                elementNamePattern: 'b',
                groupName: 'b',
              },
            ],
            groups: [['a', 'b'], 'unknown'],
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          export {
            aa,
            bb,
            a,
            b,
          }
        `,
        code: dedent`
          export {
            b,
            bb,
            a,
            aa,
          }
        `,
      })
    })

    it('fallback sorts by subgroup order through overriding groups option', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
              {
                elementNamePattern: 'b',
                groupName: 'b',
              },
            ],
            groups: [{ group: ['a', 'b'], newlinesInside: 0 }, 'unknown'],
          },
        ],
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          export {
            aa,
            bb,
            a,
            b,
          }
        `,
        code: dedent`
          export {
            b,
            bb,
            a,
            aa,
          }
        `,
      })
    })
  })

  describe('unsorted', () => {
    let options = {
      type: 'unsorted',
      order: 'asc',
    } as const

    it('does not enforce sorting', async () => {
      await valid({
        code: dedent`
          export {
            b,
            c,
            a,
          }
        `,
        options: [options],
      })
    })

    it('enforces newlines between groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'a',
                groupName: 'a',
              },
              {
                elementNamePattern: 'b',
                groupName: 'b',
              },
            ],
            newlinesBetween: 1,
            groups: ['b', 'a'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedExports',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export {
              b,

              a,
          }
        `,
        code: dedent`
          export {
              b,
              a,
          }
        `,
      })
    })
  })

  describe('misc', () => {
    it('validates the JSON schema', async () => {
      await expect(
        validateRuleJsonSchema(rule.meta.schema),
      ).resolves.not.toThrow()
    })

    it('sets alphabetical asc sorting as default', async () => {
      await valid('export { A, B }')

      await valid({
        code: 'export { log, log10, log1p, log2 }',
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          export { A, B }
        `,
        code: dedent`
          export { B, A }
        `,
      })
    })

    it('respects the global settings configuration', async () => {
      let settings = {
        perfectionist: {
          type: 'line-length',
          order: 'desc',
        },
      }

      await valid({
        code: dedent`
          export {
            ccc,
            bb,
            a,
          }
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          export {
            a,
            bb,
            ccc,
          }
        `,
        options: [{ type: 'alphabetical', order: 'asc' }],
        settings,
      })
    })

    it('rejects invalid settings values that options do not override', async () => {
      let settings = {
        perfectionist: {
          type: 'Natural',
        },
      }

      await expect(
        valid({
          code: dedent`
            export {
              a,
              bb,
              ccc,
            }
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          export {
            a,
            bb,
            ccc,
          }
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('respects eslint-disable-next-line comments', async () => {
      await valid({
        code: dedent`
          export {
            b,
            c,
            // eslint-disable-next-line
            a
          }
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            // eslint-disable-next-line
            a
          }
        `,
        code: dedent`
          export {
            c,
            b,
            // eslint-disable-next-line
            a
          }
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            /* eslint-disable-next-line */
            a
          }
        `,
        code: dedent`
          export {
            c,
            b,
            /* eslint-disable-next-line */
            a
          }
        `,
        options: [{}],
      })
    })

    it('respects eslint-disable-line comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            a // eslint-disable-line
          }
        `,
        code: dedent`
          export {
            c,
            b,
            a // eslint-disable-line
          }
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            a /* eslint-disable-line */
          }
        `,
        code: dedent`
          export {
            c,
            b,
            a /* eslint-disable-line */
          }
        `,
        options: [{}],
      })
    })

    it('respects eslint-disable-next-line with specific rule', async () => {
      await invalid({
        output: dedent`
          export {
            b,
            c,
            // eslint-disable-next-line rule-to-test/sort-named-exports
            a
          }
        `,
        code: dedent`
          export {
            c,
            b,
            // eslint-disable-next-line rule-to-test/sort-named-exports
            a
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          export {
            b,
            c,
            /* eslint-disable-next-line rule-to-test/sort-named-exports */
            a
          }
        `,
        code: dedent`
          export {
            c,
            b,
            /* eslint-disable-next-line rule-to-test/sort-named-exports */
            a
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('respects eslint-disable-line with specific rule', async () => {
      await invalid({
        output: dedent`
          export {
            b,
            c,
            a // eslint-disable-line rule-to-test/sort-named-exports
          }
        `,
        code: dedent`
          export {
            c,
            b,
            a // eslint-disable-line rule-to-test/sort-named-exports
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          export {
            b,
            c,
            a /* eslint-disable-line rule-to-test/sort-named-exports */
          }
        `,
        code: dedent`
          export {
            c,
            b,
            a /* eslint-disable-line rule-to-test/sort-named-exports */
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('respects eslint-disable/enable block comments', async () => {
      await invalid({
        output: dedent`
          export {
            a,
            d,
            /* eslint-disable */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            e,
          }
        `,
        code: dedent`
          export {
            d,
            e,
            /* eslint-disable */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            a,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          export {
            a,
            d,
            /* eslint-disable rule-to-test/sort-named-exports */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            e,
          }
        `,
        code: dedent`
          export {
            d,
            e,
            /* eslint-disable rule-to-test/sort-named-exports */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            a,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('handles eslint-disable with partitionByComment', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            // eslint-disable-next-line
            a,
            d
          }
        `,
        code: dedent`
          export {
            d,
            c,
            // eslint-disable-next-line
            a,
            b
          }
        `,
        options: [
          {
            partitionByComment: true,
          },
        ],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          export {
            b,
            c,
            // eslint-disable-next-line rule-to-test/sort-named-exports -- Pinned.
            a
          }
        `,
        code: dedent`
          export {
            c,
            b,
            // eslint-disable-next-line rule-to-test/sort-named-exports -- Pinned.
            a
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export {
            b,
            c,
            a // eslint-disable-line -- Pinned.
          }
        `,
        code: dedent`
          export {
            c,
            b,
            a // eslint-disable-line -- Pinned.
          }
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          export {
            a,
            d,
            /* eslint-disable rule-to-test/sort-named-exports -- Pinned. */
            c,
            b,
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-named-exports -- Done. */
            e,
          }
        `,
        code: dedent`
          export {
            d,
            e,
            /* eslint-disable rule-to-test/sort-named-exports -- Pinned. */
            c,
            b,
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-named-exports -- Done. */
            a,
          }
        `,
        errors: [
          {
            messageId: 'unexpectedNamedExportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('defaults missing exportKind to value', async () => {
      let { valid: validEspree } = createRuleTester({
        parserOptions: {
          ecmaVersion: 'latest',
          sourceType: 'module',
        },
        name: 'sort-named-exports (espree)',
        rule,
      })

      await validEspree({
        code: dedent`
          const bar = 'bar'
          const foo = 'foo'

          export { bar, foo }
        `,
        options: [
          {
            type: 'alphabetical',
            order: 'asc',
          },
        ],
      })
    })

    describe('oxlint', () => {
      oxlintRuleTester.run('supports oxlint', {
        invalid: [
          {
            errors: [
              {
                messageId: 'unexpectedNamedExportsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              export {
                a,
                b
              }
            `,
            code: dedent`
              export {
                b,
                a
              }
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              export {
                a,
                b
              }
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
