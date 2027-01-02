import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import rule from '../../rules/sort-named-imports'
import { Alphabet } from '../../utils/alphabet'

describe('sort-named-imports', () => {
  let { invalid, valid } = createRuleTester({
    name: 'sort-named-imports',
    parser: typescriptParser,
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('sorts named imports', async () => {
      await valid({
        code: dedent`
          import { AAA, BB, C } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AAA', left: 'BB' },
          },
        ],
        output: dedent`
          import { AAA, BB, C } from 'module'
        `,
        code: dedent`
          import { BB, AAA, C } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named multiline imports', async () => {
      await valid({
        code: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'BBB', left: 'CC' },
          },
        ],
        output: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        code: dedent`
          import {
            AAAA,
            CC,
            BBB,
            D,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named imports with aliases', async () => {
      await valid({
        code: dedent`
          import {
            C,
            BB as X0,
            A as X1
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'X0', left: 'X1' },
          },
          {
            data: {
              left: 'X0',
              right: 'C',
            },
            messageId: 'unexpectedNamedImportsOrder',
          },
        ],
        output: dedent`
          import {
            C,
            BB as X0,
            A as X1
          } from 'module'
        `,
        code: dedent`
          import {
            A as X1,
            BB as X0,
            C
          } from 'module'
        `,
        options: [options],
      })
    })

    it('does not sort default specifiers', async () => {
      await valid({
        code: dedent`
          import C, { b as A } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts imports with aliases', async () => {
      await valid({
        code: dedent`
          import U, {
            aaa as A,
            B,
            cc as C,
            d as D,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'C', left: 'D' },
          },
        ],
        output: dedent`
          import U, {
            aaa as A,
            B,
            cc as C,
            d as D,
          } from 'module'
        `,
        code: dedent`
          import U, {
            B,
            aaa as A,
            d as D,
            cc as C,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('allows to use import aliases', async () => {
      await valid({
        code: dedent`
          import {
              x as a,
              y as b,
              c,
            } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'c' },
          },
        ],
        output: dedent`
          import {
            x as a,
            y as b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            x as a,
            y as b,
          } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })
    })

    it('allows to use original import names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { A as B, B as A } from 'module'
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { A as B, B as A } from 'module'
        `,
        code: dedent`
          import { B as A, A as B } from 'module'
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          import {
            A,
            D,

            C,

            B,
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            D,
            A,

            C,

            E,
            B,
          } from 'module'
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
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            /* a */ a,
            /* b */ b
          } from 'module'
        `,
        code: dedent`
          import {
            /* b */ b,
            /* a */ a
          } from 'module'
        `,
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'type-import',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-import'],
          },
        ],
      })
    })

    it('keeps partition comments in place next to other comments', async () => {
      await invalid({
        output: dedent`
          import {
            c,
            // Comment A
            // Part: A
            a,
            /** Comment B */
            b
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            // Comment A
            // Part: A
            /** Comment B */
            b,
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          import {
            // Comment
            BB,
            // Other comment
            A,
          } from 'module'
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
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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
          import {
            E,
            F,
            // I am a partition comment because I don't have f o o
            A,
            B
          } from 'module'
        `,
        options: [{ ...options, partitionByComment: ['^(?!.*foo).*$'] }],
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          import {
            /* Comment */
            A,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            /* Comment */
            A,
          } from 'module'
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
          import {
            B,
            // Comment
            A,
          } from 'module'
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
          import {
            C,
            // B
            B,
            // A
            A,
          } from 'module'
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            // I am a partition comment because I don't have f o o
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          import {
            // Comment
            A,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            // Comment
            A,
          } from 'module'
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
          import {
            B,
            /* Comment */
            A,
          } from 'module'
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          import {
            C,
            /* B */
            B,
            /* A */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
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
          import { _a, b, _c } from 'module'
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
          import { ab, a_c } from 'module'
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          import { 你好, 世界, a, A, b, B } from 'module'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { "A" as a, "B" as b } from 'module';
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { "A" as a, "B" as b } from 'module';
        `,
        code: dedent`
          import { "B" as b, "A" as a } from 'module';
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, b
          } from 'module'
        `,
        code: dedent`
          import {
            b, a
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, b,
          } from 'module'
        `,
        code: dedent`
          import {
            b, a,
          } from 'module'
        `,
        options: [options],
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import {
            b,

            a,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,
          } from 'module'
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
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
            type b,
            a,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            type b,
          } from 'module'
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])('filters on elementNamePattern - %s', async (_, elementNamePattern) => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type helloType,
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,
            type helloType,
          } from 'module'
        `,
      })
    })

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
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
            messageId: 'unexpectedNamedImportsOrder',
          },
        ],
        output: dedent`
          import {
            fooBar,
            fooZar,
          } from 'module'
        `,
        code: dedent`
          import {
            fooZar,
            fooBar,
          } from 'module'
        `,
      })
    })

    it('preserves original order for unsorted custom groups', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          } from 'module'
        `,
        code: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          } from 'module'
        `,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type cFoo,
            foo,
            type a,
          } from 'module'
        `,
        code: dedent`
          import {
            type a,
            type cFoo,
            foo,
          } from 'module'
        `,
      })
    })

    it('supports negative regex patterns in custom groups', async () => {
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
          import {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          } from 'module'
        `,
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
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
          import {
              a,


             y,
            z,

                b,
          } from 'module'
        `,
        output: dedent`
          import {
              a,
             b,
            y,
                z,
          } from 'module'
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'b', left: 'z' },
          },
        ],
        output: dedent`
          import {
              a,


             b,
            y,
                z,
          } from 'module'
        `,
        code: dedent`
          import {
              a,


             y,
            z,

                b,
          } from 'module'
        `,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          import {
            a,
            /* docs

             * more
             */
            b,
          } from 'module'
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          import {
            /* docs

             * more
             */
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            /* docs

             * more
             */
            a,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import {
            a, /* docs
             * more
             */

            b,
          } from 'module'
        `,
        code: dedent`
          import {
            a, /* docs
             * more
             */
            b,
          } from 'module'
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        output: dedent`
          import {
            a,
            /* docs

             * more
             */
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            /* docs

             * more
             */

            b,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
        ],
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
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          import {
              a,


             y,
            z,

                b,
          } from 'module'
        `,
        output: dedent`
          import {
              a,
             b,
            y,

                z,
          } from 'module'
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          import {
            a,

            b,

            c,
            d,


            e,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,


            c,

            d,


            e,
          } from 'module'
        `,
      })
    })

    it.each([
      [2, 0],
      [2, 'ignore'],
      [0, 2],
      ['ignore', 2],
    ])(
      'enforces 2 newlines when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,


              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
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
              messageId: 'extraSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,

              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
            import {
              a,

              b,
            } from 'module'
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
            import {
              a,
              b,
            } from 'module'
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            a, // Comment after

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            a, // Comment after

            c,
          } from 'module'
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, /* a */
            b /* b */ } from 'module'
        `,
        code: dedent`
          import {
            b, /* b */
            a /* a */ } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a,
            b // b
           } from 'module'
        `,
        code: dedent`
          import {
            b, // b
            a } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          import {
            a, // a
            b, // b
            c // c
          } from 'module'
        `,
        code: dedent`
          import {
            a, // a
            c, // c
            b // b
          } from 'module'
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, /* comment
           */
            b
          } from 'm'
        `,
        code: dedent`
          import {
            b, /* comment
           */
            a
          } from 'm'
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
          import {
            a,

            // Partition comment

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            a,

            // Partition comment

            c,
            b,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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
                messageId: 'unexpectedNamedImportsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedNamedImportsGroupOrder',
              },
            ],
            output: dedent`
              import { r, g, b } from 'module'
            `,
            code: dedent`
              import { b, g, r } from 'module'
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import {
              a as z,
              b as y,
            } from 'module'
          `,
          code: dedent`
            import {
              b as y,
              a as z,
            } from 'module'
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import {
              b as y,
              a as z,
            } from 'module'
          `,
          code: dedent`
            import {
              a as z,
              b as y,
            } from 'module'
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import { a, b } from 'module'
          `,
          code: dedent`
            import { b, a } from 'module'
          `,
        })
      })

      it('applies config when selector matches the sorted node type', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            import { b, a } from 'module'
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import { a, b } from 'module'
          `,
          code: dedent`
            import { b, a } from 'module'
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import { b, a } from 'module'
          `,
          code: dedent`
            import { a, b } from 'module'
          `,
        })
      })

      it('applies first matching option when selectors overlap', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ImportDeclaration',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            import { b, a } from 'module'
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ImportDeclaration',
              },
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ImportDeclaration',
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import { a, b } from 'module'
          `,
          code: dedent`
            import { b, a } from 'module'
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
                matchesAstSelector: 'ImportDeclaration',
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
              messageId: 'unexpectedNamedImportsOrder',
            },
          ],
          output: dedent`
            import { a, b } from 'module'
          `,
          code: dedent`
            import { b, a } from 'module'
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

    it('sorts named imports', async () => {
      await valid({
        code: dedent`
          import { AAA, BB, C } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AAA', left: 'BB' },
          },
        ],
        output: dedent`
          import { AAA, BB, C } from 'module'
        `,
        code: dedent`
          import { BB, AAA, C } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named multiline imports', async () => {
      await valid({
        code: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'BBB', left: 'CC' },
          },
        ],
        output: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        code: dedent`
          import {
            AAAA,
            CC,
            BBB,
            D,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named imports with aliases', async () => {
      await valid({
        code: dedent`
          import {
            C,
            BB as X0,
            A as X1
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'X0', left: 'X1' },
          },
          {
            data: {
              left: 'X0',
              right: 'C',
            },
            messageId: 'unexpectedNamedImportsOrder',
          },
        ],
        output: dedent`
          import {
            C,
            BB as X0,
            A as X1
          } from 'module'
        `,
        code: dedent`
          import {
            A as X1,
            BB as X0,
            C
          } from 'module'
        `,
        options: [options],
      })
    })

    it('does not sort default specifiers', async () => {
      await valid({
        code: dedent`
          import C, { b as A } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts imports with aliases', async () => {
      await valid({
        code: dedent`
          import U, {
            aaa as A,
            B,
            cc as C,
            d as D,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'C', left: 'D' },
          },
        ],
        output: dedent`
          import U, {
            aaa as A,
            B,
            cc as C,
            d as D,
          } from 'module'
        `,
        code: dedent`
          import U, {
            B,
            aaa as A,
            d as D,
            cc as C,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('allows to use import aliases', async () => {
      await valid({
        code: dedent`
          import {
              x as a,
              y as b,
              c,
            } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'c' },
          },
        ],
        output: dedent`
          import {
            x as a,
            y as b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            x as a,
            y as b,
          } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })
    })

    it('allows to use original import names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { A as B, B as A } from 'module'
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { A as B, B as A } from 'module'
        `,
        code: dedent`
          import { B as A, A as B } from 'module'
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          import {
            A,
            D,

            C,

            B,
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            D,
            A,

            C,

            E,
            B,
          } from 'module'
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
              rightGroup: 'type-import',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-import'],
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          import {
            // Comment
            BB,
            // Other comment
            A,
          } from 'module'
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
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          import {
            /* Comment */
            A,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            /* Comment */
            A,
          } from 'module'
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
          import {
            B,
            // Comment
            A,
          } from 'module'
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
          import {
            C,
            // B
            B,
            // A
            A,
          } from 'module'
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            // I am a partition comment because I don't have f o o
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          import {
            // Comment
            A,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            // Comment
            A,
          } from 'module'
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
          import {
            B,
            /* Comment */
            A,
          } from 'module'
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          import {
            C,
            /* B */
            B,
            /* A */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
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
          import { _a, b, _c } from 'module'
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
          import { ab, a_c } from 'module'
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          import { 你好, 世界, a, A, b, B } from 'module'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { "A" as a, "B" as b } from 'module';
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { "A" as a, "B" as b } from 'module';
        `,
        code: dedent`
          import { "B" as b, "A" as a } from 'module';
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, b
          } from 'module'
        `,
        code: dedent`
          import {
            b, a
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, b,
          } from 'module'
        `,
        code: dedent`
          import {
            b, a,
          } from 'module'
        `,
        options: [options],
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
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
            type b,
            a,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            type b,
          } from 'module'
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])('filters on elementNamePattern - %s', async (_, elementNamePattern) => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type helloType,
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,
            type helloType,
          } from 'module'
        `,
      })
    })

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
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
            messageId: 'unexpectedNamedImportsOrder',
          },
        ],
        output: dedent`
          import {
            fooBar,
            fooZar,
          } from 'module'
        `,
        code: dedent`
          import {
            fooZar,
            fooBar,
          } from 'module'
        `,
      })
    })

    it('preserves original order for unsorted custom groups', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          } from 'module'
        `,
        code: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          } from 'module'
        `,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type cFoo,
            foo,
            type a,
          } from 'module'
        `,
        code: dedent`
          import {
            type a,
            type cFoo,
            foo,
          } from 'module'
        `,
      })
    })

    it('supports negative regex patterns in custom groups', async () => {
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
          import {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          } from 'module'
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
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          import {
              a,


             y,
            z,

                b,
          } from 'module'
        `,
        output: dedent`
          import {
              a,
             b,
            y,

                z,
          } from 'module'
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          import {
            a,

            b,

            c,
            d,


            e,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,


            c,

            d,


            e,
          } from 'module'
        `,
      })
    })

    it.each([
      [2, 0],
      [2, 'ignore'],
      [0, 2],
      ['ignore', 2],
    ])(
      'enforces 2 newlines when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,


              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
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
              messageId: 'extraSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,

              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
            import {
              a,

              b,
            } from 'module'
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
            import {
              a,
              b,
            } from 'module'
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            a, // Comment after

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            a, // Comment after

            c,
          } from 'module'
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
          import {
            a,

            // Partition comment

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            a,

            // Partition comment

            c,
            b,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
            a, /* comment
           */
            b
          } from 'm'
        `,
        code: dedent`
          import {
            b, /* comment
           */
            a
          } from 'm'
        `,
        options: [options],
      })
    })
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it('sorts named imports', async () => {
      await valid({
        code: dedent`
          import { AAA, BB, C } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AAA', left: 'BB' },
          },
        ],
        output: dedent`
          import { AAA, BB, C } from 'module'
        `,
        code: dedent`
          import { BB, AAA, C } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named multiline imports', async () => {
      await valid({
        code: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'BBB', left: 'CC' },
          },
        ],
        output: dedent`
          import {
            AAAA,
            BBB,
            CC,
            D,
          } from 'module'
        `,
        code: dedent`
          import {
            AAAA,
            CC,
            BBB,
            D,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts named imports with aliases', async () => {
      await valid({
        code: dedent`
          import {
            BB as X0,
            A as X1,
            C
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'X0', left: 'X1' },
          },
        ],
        output: dedent`
          import {
            BB as X0,
            A as X1,
            C
          } from 'module'
        `,
        code: dedent`
          import {
            A as X1,
            BB as X0,
            C
          } from 'module'
        `,
        options: [options],
      })
    })

    it('does not sort default specifiers', async () => {
      await valid({
        code: dedent`
          import C, { b as A } from 'module'
        `,
        options: [options],
      })
    })

    it('sorts imports with aliases', async () => {
      await valid({
        code: dedent`
          import U, {
            aaa as A,
            cc as C,
            d as D,
            B,
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'B' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'C', left: 'D' },
          },
        ],
        output: dedent`
          import U, {
            aaa as A,
            cc as C,
            d as D,
            B,
          } from 'module'
        `,
        code: dedent`
          import U, {
            B,
            aaa as A,
            d as D,
            cc as C,
          } from 'module'
        `,
        options: [options],
      })
    })

    it('allows to use import aliases', async () => {
      await valid({
        code: dedent`
          import {
              x as a,
              y as b,
              c,
            } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'c' },
          },
        ],
        output: dedent`
          import {
            x as a,
            y as b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            x as a,
            y as b,
          } from 'module'
        `,
        options: [
          {
            ...options,
            ignoreAlias: false,
          },
        ],
      })
    })

    it('allows to use original import names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { AA as B, B as A } from 'module'
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { AA as B, B as A } from 'module'
        `,
        code: dedent`
          import { B as A, AA as B } from 'module'
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AAAAA', left: 'DD' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'BBBB', left: 'E' },
          },
        ],
        output: dedent`
          import {
            AAAAA,
            DD,

            CCC,

            BBBB,
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            DD,
            AAAAA,

            CCC,

            E,
            BBBB,
          } from 'module'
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
              rightGroup: 'type-import',
              leftGroup: 'unknown',
              left: 'CC',
              right: 'D',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        output: dedent`
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            groups: ['type-import'],
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          import {
            // Comment
            BB,
            // Other comment
            A,
          } from 'module'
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
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            BB,
            C,
            /* Other */
            E,
          } from 'module'
        `,
        code: dedent`
          import {
            /* Partition Comment */
            // Part: A
            D,
            // Part: B
            AAA,
            C,
            BB,
            /* Other */
            E,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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

    it('ignores block comments when line comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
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
          import {
            /* Comment */
            AA,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            /* Comment */
            AA,
          } from 'module'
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
          import {
            B,
            // Comment
            A,
          } from 'module'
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
          import {
            C,
            // B
            B,
            // A
            A,
          } from 'module'
        `,
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            // I am a partition comment because I don't have f o o
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['^(?!.*foo).*$'],
            },
          },
        ],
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          import {
            // Comment
            AA,
            B,
          } from 'module'
        `,
        code: dedent`
          import {
            B,
            // Comment
            AA,
          } from 'module'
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
          import {
            B,
            /* Comment */
            A,
          } from 'module'
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          import {
            C,
            /* B */
            B,
            /* A */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          import {
            B,
            /* I am a partition comment because I don't have f o o */
            A,
          } from 'module'
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['^(?!.*foo).*$'],
            },
          },
        ],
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
          import { _aa, bb, _c } from 'module'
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
          import { abc, a_c } from 'module'
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          import { 你好, 世界, a, A, b, B } from 'module'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('works with arbitrary names', async () => {
      await valid({
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        code: dedent`
          import { "AA" as a, "B" as b } from 'module';
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            ignoreAlias: true,
          },
        ],
        output: dedent`
          import { "AA" as a, "B" as b } from 'module';
        `,
        code: dedent`
          import { "B" as b, "AA" as a } from 'module';
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          import {
            aa, b
          } from 'module'
        `,
        code: dedent`
          import {
            b, aa
          } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          import {
            aa, b,
          } from 'module'
        `,
        code: dedent`
          import {
            b, aa,
          } from 'module'
        `,
        options: [options],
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
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
            type b,
            a,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            type b,
          } from 'module'
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])('filters on elementNamePattern - %s', async (_, elementNamePattern) => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type helloType,
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,
            type helloType,
          } from 'module'
        `,
      })
    })

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedTypesByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedNamedImportsGroupOrder',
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
          import {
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
          } from 'module'
        `,
        code: dedent`
          import {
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
          } from 'module'
        `,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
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
            messageId: 'unexpectedNamedImportsOrder',
          },
        ],
        output: dedent`
          import {
            fooBar,
            fooZar,
          } from 'module'
        `,
        code: dedent`
          import {
            fooZar,
            fooBar,
          } from 'module'
        `,
      })
    })

    it('preserves original order for unsorted custom groups', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            type c,
            m,
          } from 'module'
        `,
        code: dedent`
          import {
            type b,
            type a,
            type d,
            type e,
            m,
            type c,
          } from 'module'
        `,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            type cFoo,
            foo,
            type a,
          } from 'module'
        `,
        code: dedent`
          import {
            type a,
            type cFoo,
            foo,
          } from 'module'
        `,
      })
    })

    it('supports negative regex patterns in custom groups', async () => {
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
          import {
            iHaveFooInMyName,
            meTooIHaveFoo,
            a,
            b,
          } from 'module'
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
            messageId: 'extraSpacingBetweenNamedImports',
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bbb', left: 'z' },
          },
        ],
        code: dedent`
          import {
              aaaa,


             yy,
            z,

                bbb,
          } from 'module'
        `,
        output: dedent`
          import {
              aaaa,
             bbb,
            yy,

                z,
          } from 'module'
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenNamedImports',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          import {
            a,

            b,

            c,
            d,


            e,
          } from 'module'
        `,
        code: dedent`
          import {
            a,
            b,


            c,

            d,


            e,
          } from 'module'
        `,
      })
    })

    it.each([
      [2, 0],
      [2, 'ignore'],
      [0, 2],
      ['ignore', 2],
    ])(
      'enforces 2 newlines when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,


              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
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
              messageId: 'extraSpacingBetweenNamedImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import {
              a,
              b,
            } from 'module'
          `,
          code: dedent`
            import {
              a,

              b,
            } from 'module'
          `,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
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
            import {
              a,

              b,
            } from 'module'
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
            import {
              a,
              b,
            } from 'module'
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
            messageId: 'unexpectedNamedImportsGroupOrder',
          },
        ],
        output: dedent`
          import {
            a, // Comment after

            b,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            a, // Comment after

            c,
          } from 'module'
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
          import {
            aaa,

            // Partition comment

            bb,
            c,
          } from 'module'
        `,
        code: dedent`
          import {
            aaa,

            // Partition comment

            c,
            bb,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
        ],
        output: dedent`
          import {
            bb, /* comment
           */
            a
          } from 'm'
        `,
        code: dedent`
          import {
            a, /* comment
           */
            bb
          } from 'm'
        `,
        options: [options],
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

    it('sorts named imports', async () => {
      await valid({
        code: dedent`
          import { AAA, BB, C } from 'module'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'AAA', left: 'BB' },
          },
        ],
        output: dedent`
          import { AAA, BB, C } from 'module'
        `,
        code: dedent`
          import { BB, AAA, C } from 'module'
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          import {
            aa,
            bb,
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            bb,
            a,
            aa,
          } from 'module'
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
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          import {
            aa,
            bb,
            a,
            b,
          } from 'module'
        `,
        code: dedent`
          import {
            b,
            bb,
            a,
            aa,
          } from 'module'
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
          import {
            b,
            c,
            a,
          } from 'module'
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
            messageId: 'missedSpacingBetweenNamedImports',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import {
              b,

              a,
          } from 'module'
        `,
        code: dedent`
          import {
              b,
              a,
          } from 'module'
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
      await valid("import { A, B, C } from 'module'")

      await valid({
        code: "import { log, log10, log1p, log2 } from 'module'",
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'A', left: 'C' },
          },
        ],
        output: dedent`
          import { A, B, C } from 'module'
        `,
        code: dedent`
          import { B, C, A } from 'module'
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
          import {
            ccc,
            bb,
            a,
          } from 'module'
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          import {
            a,
            bb,
            ccc,
          } from 'module'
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
            import {
              a,
              bb,
              ccc,
            } from 'module'
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          import {
            a,
            bb,
            ccc,
          } from 'module'
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('handles eslint-disable comments correctly', async () => {
      await valid({
        code: dedent`
          import {
            b,
            c,
            // eslint-disable-next-line
            a
          } from 'module'
        `,
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            // eslint-disable-next-line
            a
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            // eslint-disable-next-line
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import {
            b,
            c,
            // eslint-disable-next-line
            a,
            d
          } from 'module'
        `,
        code: dedent`
          import {
            d,
            c,
            // eslint-disable-next-line
            a,
            b
          } from 'module'
        `,
        options: [
          {
            partitionByComment: true,
          },
        ],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          import {
            b,
            c,
            a // eslint-disable-line
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            a // eslint-disable-line
          } from 'module'
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            /* eslint-disable-next-line */
            a
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            /* eslint-disable-next-line */
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          import {
            b,
            c,
            a /* eslint-disable-line */
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            a /* eslint-disable-line */
          } from 'module'
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            a,
            d,
            /* eslint-disable */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            e,
          } from 'module'
        `,
        code: dedent`
          import {
            d,
            e,
            /* eslint-disable */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            a,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            // eslint-disable-next-line rule-to-test/sort-named-imports
            a
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            // eslint-disable-next-line rule-to-test/sort-named-imports
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            a // eslint-disable-line rule-to-test/sort-named-imports
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            a // eslint-disable-line rule-to-test/sort-named-imports
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            /* eslint-disable-next-line rule-to-test/sort-named-imports */
            a
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            /* eslint-disable-next-line rule-to-test/sort-named-imports */
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            a /* eslint-disable-line rule-to-test/sort-named-imports */
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            a /* eslint-disable-line rule-to-test/sort-named-imports */
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            a,
            d,
            /* eslint-disable rule-to-test/sort-named-imports */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            e,
          } from 'module'
        `,
        code: dedent`
          import {
            d,
            e,
            /* eslint-disable rule-to-test/sort-named-imports */
            c,
            b,
            // Shouldn't move
            /* eslint-enable */
            a,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          import {
            b,
            c,
            // eslint-disable-next-line rule-to-test/sort-named-imports -- Pinned.
            a
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            // eslint-disable-next-line rule-to-test/sort-named-imports -- Pinned.
            a
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            b,
            c,
            a // eslint-disable-line -- Pinned.
          } from 'module'
        `,
        code: dedent`
          import {
            c,
            b,
            a // eslint-disable-line -- Pinned.
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import {
            a,
            d,
            /* eslint-disable rule-to-test/sort-named-imports -- Pinned. */
            c,
            b,
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-named-imports -- Done. */
            e,
          } from 'module'
        `,
        code: dedent`
          import {
            d,
            e,
            /* eslint-disable rule-to-test/sort-named-imports -- Pinned. */
            c,
            b,
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-named-imports -- Done. */
            a,
          } from 'module'
        `,
        errors: [
          {
            messageId: 'unexpectedNamedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })
    it('defaults missing importKind to value', async () => {
      let { valid: validEspree } = createRuleTester({
        parserOptions: {
          ecmaVersion: 'latest',
          sourceType: 'module',
        },
        name: 'sort-named-imports (espree)',
        rule,
      })

      await validEspree({
        options: [
          {
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        code: dedent`
          import { bar, foo } from 'module'
        `,
      })
    })

    describe('oxlint', () => {
      oxlintRuleTester.run('supports oxlint', {
        invalid: [
          {
            errors: [
              {
                messageId: 'unexpectedNamedImportsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              import {
                a,
                b
              } from 'module'
            `,
            code: dedent`
              import {
                b,
                a
              } from 'module'
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              import {
                a,
                b
              } from 'module'
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
