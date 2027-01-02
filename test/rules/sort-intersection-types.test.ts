import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import rule from '../../rules/sort-intersection-types'
import { Alphabet } from '../../utils/alphabet'

describe('sort-intersection-types', () => {
  let { invalid, valid } = createRuleTester({
    name: 'sort-intersection-types',
    parser: typescriptParser,
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it(`sorts intersection types`, async () => {
      await valid({
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: "{ label: 'bb' }", left: "{ label: 'c' }" },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'c' } & { label: 'bb' }
        `,
        options: [options],
      })
    })

    it('sorts keyword intersection types', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '{ stringValue: string }',
              right: '{ anyValue: any }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              left: '{ unknownValue: unknown }',
              right: '{ nullValue: null }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              left: '{ undefinedValue: undefined }',
              right: '{ neverValue: never }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              right: '{ bigintValue: bigint }',
              left: '{ voidValue: void }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Value =
            & { anyValue: any }
            & { bigintValue: bigint }
            & { booleanValue: boolean }
            & { neverValue: never }
            & { nullValue: null }
            & { numberValue: number }
            & { stringValue: string }
            & { undefinedValue: undefined }
            & { unknownValue: unknown }
            & { voidValue: void }
        `,
        code: dedent`
          type Value =
            & { booleanValue: boolean }
            & { numberValue: number }
            & { stringValue: string }
            & { anyValue: any }
            & { unknownValue: unknown }
            & { nullValue: null }
            & { undefinedValue: undefined }
            & { neverValue: never }
            & { voidValue: void }
            & { bigintValue: bigint }
        `,
        options: [options],
      })
    })

    it('works with generics', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: 'Omit<T, AA & B>',
        code: 'Omit<T, B & AA>',
        options: [options],
      })
    })

    it('works with type references', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: 'type Type = A & B & C',
        code: 'type Type = A & C & B',
        options: [options],
      })
    })

    it('sorts intersections with named properties', async () => {
      await invalid({
        errors: [
          {
            data: {
              right: "{ name: A, status: 'aa' }",
              left: "{ name: B, status: 'b' }",
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type =
            & { name: A, status: 'aa' }
            & { name: B, status: 'b' }
        `,
        code: dedent`
          type Type =
            & { name: B, status: 'b' }
            & { name: A, status: 'aa' }
        `,
        options: [options],
      })
    })

    it('sorts intersections with parentheses', async () => {
      await invalid({
        output: dedent`
          type Type = {
            t:
              & ((
                  A: () => void,
                ) => B & C)
              & B
              & C
          }
        `,
        code: dedent`
          type Type = {
            t:
              & B
              & ((
                  A: () => void,
                ) => B & C)
              & C
          }
        `,
        errors: [
          {
            data: { right: '( A: () => void, ) => B & C', left: 'B' },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        options: [
          {
            ...options,
            ignoreCallableTypes: false,
          },
        ],
      })
    })

    it('preserves inline comments at the end', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Step = A & B; // Comment
        `,
        code: dedent`
          type Step = B & A; // Comment
        `,
        options: [options],
      })
    })

    it('keeps a semicolon in place when a trailing comment is moved', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            & A // a
            & B; // b
        `,
        code: dedent`
          type Type =
            & B // b
            & A; // a
        `,
        options: [options],
      })
    })

    it('moves trailing comments placed after an operator', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            A & // a
            B // b
        `,
        code: dedent`
          type Type =
            B & // b
            A // a
        `,
        options: [options],
      })
    })

    it('moves trailing comments of parenthesized members', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            & A // a
            & (B) // b
        `,
        code: dedent`
          type Type =
            & (B) // b
            & A // a
        `,
        options: [options],
      })
    })

    it('keeps a comment between an operator and a member on the same line', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            A & /* b */ B &
            C
        `,
        code: dedent`
          type Type =
            C & /* b */ B &
            A
        `,
        options: [options],
      })
    })

    it('ignores a comment after the operator of an enclosing union', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            A &
            B | // A and B
            C
        `,
        code: dedent`
          type Type =
            B &
            A | // A and B
            C
        `,
        options: [options],
      })
    })

    describe('comments above operators', () => {
      it('moves comments to a first member without operator', async () => {
        await invalid({
          errors: [
            {
              messageId: 'unexpectedIntersectionTypesOrder',
              data: { right: 'A', left: 'B' },
            },
          ],
          output: dedent`
            type Type =
              // A
              A
              & B
          `,
          code: dedent`
            type Type =
              B
              // A
              & A
          `,
          options: [options],
        })
      })

      it('moves comments above an operator on its own line', async () => {
        await invalid({
          errors: [
            {
              messageId: 'unexpectedIntersectionTypesOrder',
              data: { right: 'A', left: 'B' },
            },
          ],
          output: dedent`
            type Type =
              // A
              &
                A
              &
                B
          `,
          code: dedent`
            type Type =
              &
                B
              // A
              &
                A
          `,
          options: [options],
        })
      })

      it('moves comments before an operator on the same line', async () => {
        await invalid({
          errors: [
            {
              messageId: 'unexpectedIntersectionTypesOrder',
              data: { right: 'A', left: 'B' },
            },
          ],
          output: dedent`
            type Type =
              /* a */ & A
              /* b */ & B
          `,
          code: dedent`
            type Type =
              /* b */ & B
              /* a */ & A
          `,
          options: [options],
        })
      })

      it('moves comments while fixing newlines between groups', async () => {
        await invalid({
          errors: [
            {
              data: {
                leftGroup: 'nullish',
                rightGroup: 'named',
                left: 'null',
                right: 'A',
              },
              messageId: 'unexpectedIntersectionTypesGroupOrder',
            },
          ],
          options: [
            {
              ...options,
              groups: ['named', 'nullish'],
              newlinesBetween: 1,
            },
          ],
          output: dedent`
            type Type =
              // A
              & A

              & null
          `,
          code: dedent`
            type Type =
              & null
              // A
              & A
          `,
        })
      })
      it('keeps comments with parenthesized intersection members', async () => {
        await invalid({
          errors: [
            {
              messageId: 'unexpectedIntersectionTypesOrder',
              data: { right: 'A | B', left: 'Z' },
            },
          ],
          output: dedent`
            type T =
              /** A or B */
              & (A | B)
              /** Z */
              & Z
          `,
          code: dedent`
            type T =
              /** Z */
              & Z
              /** A or B */
              & (A | B)
          `,
          options: [options],
        })
      })

      it('keeps blank lines inside moved block comments', async () => {
        await invalid({
          output: dedent`
            type Type =
              & A
              /* B docs

               * second paragraph
               */
              & B
          `,
          code: dedent`
            type Type =
              /* B docs

               * second paragraph
               */
              & B
              & A
          `,
          errors: [
            {
              messageId: 'unexpectedIntersectionTypesOrder',
              data: { right: 'A', left: 'B' },
            },
          ],
          options: [{ ...options, newlinesInside: 0 }],
        })
      })
    })

    it('sorts intersections using groups', async () => {
      await valid({
        code: dedent`
          type Type =
            & A
            & intrinsic
            & SomeClass['name']
            & string[]
            & any
            & bigint
            & boolean
            & number
            & this
            & unknown
            & keyof { a: string; b: number }
            & keyof A
            & typeof B
            & 'aaa'
            & \`\${A}\`
            & 1
            & (new () => SomeClass)
            & (import('path'))
            & (A extends B ? C : D)
            & { [P in keyof T]: T[P] }
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
            ignoreCallableTypes: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              left: "{ name: 'a' }",
              rightGroup: 'keyword',
              leftGroup: 'object',
              right: 'boolean',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'keyword',
              rightGroup: 'named',
              left: 'boolean',
              right: 'A',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'operator',
              rightGroup: 'keyword',
              left: 'keyof A',
              right: 'bigint',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'nullish',
              left: 'null',
              right: '1',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'intersection',
              leftGroup: 'union',
              right: 'A & B',
              left: 'A | B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
          },
        ],
        output: dedent`
          type Type =
            & A
            & any
            & bigint
            & boolean
            & keyof A
            & typeof B
            & 'aaa'
            & 1
            & (import('path'))
            & (A extends B ? C : D)
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        code: dedent`
          type Type =
            & any
            & { name: 'a' }
            & boolean
            & A
            & keyof A
            & bigint
            & typeof B
            & 'aaa'
            & (import('path'))
            & null
            & 1
            & (A extends B ? C : D)
            & [A, B, C]
            & (A | B)
            & (A & B)
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          type Type =
            A &
            D &

            C &

            B &
            E
        `,
        code: dedent`
          type Type =
            D &
            A &

            C &

            E &
            B
        `,
        options: [
          {
            partitionByNewLine: true,
            type: 'alphabetical',
          },
        ],
      })
    })

    it('preserves comments with their associated nodes', async () => {
      await invalid({
        output: dedent`
          type Type =
            // Ignore this comment

            // A4
            // A3
            /*
             * A2
             */
            // A1
            & A

            /**
             * Ignore this comment as well
             */

            // B1
            & B
        `,
        code: dedent`
          type Type =
            // Ignore this comment

            // B1
            & B

            /**
             * Ignore this comment as well
             */

            // A4
            // A3
            /*
             * A2
             */
            // A1
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            BBB &
            CC &
            D &
            // Part: B
            AAA &
            E &
            // Part: C
            // Not partition comment
            FFF &
            GG
        `,
        code: dedent`
          type T =
            // Part: A
            CC &
            D &
            // Not partition comment
            BBB &
            // Part: B
            AAA &
            E &
            // Part: C
            GG &
            // Not partition comment
            FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })

      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            & BBB
            & CC
            & D
            // Part: B
            & AAA
            & E
            // Part: C
            // Not partition comment
            & FFF
            & GG
        `,
        code: dedent`
          type T =
            // Part: A
            & CC
            & D
            // Not partition comment
            & BBB
            // Part: B
            & AAA
            & E
            // Part: C
            & GG
            // Not partition comment
            & FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })
    })

    it('keeps partition comments in place next to other comments', async () => {
      await invalid({
        output: dedent`
          type Type =
            & C
            // Comment A
            // Part: A
            & A
            /** Comment B */
            & B
        `,
        code: dedent`
          type Type =
            & C
            // Comment A
            // Part: A
            /** Comment B */
            & B
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          type T =
            // Comment
            BB &
            // Other comment
            A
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
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            BB &
            C &
            /* Other */
            E
        `,
        code: dedent`
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            C &
            BB &
            /* Other */
            E
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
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
          type T =
            E &
            F &
            // I am a partition comment because I don't have f o o
            A &
            B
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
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
          type Type =
            /* Comment */
            A &
            B
        `,
        code: dedent`
          type Type =
            B &
            /* Comment */
            A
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
          type Type =
            B &
            // Comment
            A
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
          type Type =
            C &
            // B
            B &
            // A
            A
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
          type Type =
            B &
            // I am a partition comment because I don't have f o o
            A
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        output: dedent`
          type Type =
            // Comment
            A &
            B
        `,
        code: dedent`
          type Type =
            B &
            // Comment
            A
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
          type Type =
            B &
            /* Comment */
            A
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
          type Type =
            C &
            /* B */
            B &
            /* A */
            A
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
          type Type =
            B &
            /* I am a partition comment because I don't have f o o */
            A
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
          type T =
            _A &
            B &
            _C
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
          type T =
            AB &
            A_C
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          type T =
            你好 &
            世界 &
            a &
            A &
            b &
            B
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '() => null',
              right: 'Y',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'Z' },
          },
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'B', left: 'Z' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['function', 'unknown'],
            ignoreCallableTypes: false,
            newlinesBetween: 0,
          },
        ],
        code: dedent`
          type T =
            (() => null)


           & Y
          & Z

              & B
        `,
        output: dedent`
          type T =
            (() => null)
           & B
          & Y
              & Z
        `,
      })
    })

    it('removes newlines inside groups when newlinesInside is 0', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'Z' },
          },
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'B', left: 'Z' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['function', 'unknown'],
            ignoreCallableTypes: false,
            newlinesInside: 0,
          },
        ],
        output: dedent`
          type T =
            (() => null)


           & B
          & Y
              & Z
        `,
        code: dedent`
          type T =
            (() => null)


           & Y
          & Z

              & B
        `,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          type Type =
            & A
            /* B docs

             * second paragraph
             */
            & B
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          type Type =
            /* A docs

             * second paragraph
             */
            & A
            & B
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        code: dedent`
          type Type =
            & B
            /* A docs

             * second paragraph
             */
            & A
        `,
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: 'B', left: 'A' },
          },
        ],
        output: dedent`
          type Type =
            & A /* docs
             * more
             */

            & B
        `,
        code: dedent`
          type Type =
            & A /* docs
             * more
             */
            & B
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'B', left: 'A' },
          },
        ],
        output: dedent`
          type Type =
            & A
            /* docs

             * more
             */
            & B
        `,
        code: dedent`
          type Type =
            & A
            /* docs

             * more
             */

            & B
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '() => null',
              right: 'Y',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'Z' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['function', 'unknown'],
            ignoreCallableTypes: false,
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        code: dedent`
          type T =
            (() => null)


           & Y
          & Z

              & B
        `,
        output: dedent`
          type T =
            (() => null)
           & B
          & Y

              & Z
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        errors: [
          {
            data: { right: '{ a: string }', left: '() => void' },
            messageId: 'missedSpacingBetweenIntersectionTypes',
          },
          {
            data: {
              left: '{ a: string }',
              right: 'A',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: '[A]', left: 'A' },
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'function',
              { newlinesBetween: 1 },
              'object',
              { newlinesBetween: 1 },
              'named',
              { newlinesBetween: 0 },
              'tuple',
              { newlinesBetween: 'ignore' },
              'nullish',
            ],
            ignoreCallableTypes: false,
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          type Type =
            (() => void) &

            { a: string } &

            A &
            [A] &


            null
        `,
        code: dedent`
          type Type =
            (() => void) &
            { a: string } &


            A &

            [A] &


            null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &


              null
          `,
          code: dedent`
            type T =
              A &
              null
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
              groups: [
                'named',
                { newlinesBetween: 0 },
                'tuple',
                { newlinesBetween: 0 },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &
              null
          `,
          code: dedent`
            type T =
              A &

              null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &

              null
          `,
        })

        await valid({
          options: [
            {
              ...options,
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &
              null
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'named',
              right: "'a'",
              left: 'B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            groups: ['literal', 'named'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        output: dedent`
          type T =
            & 'a' // Comment after

            & B
            & C
        `,
        code: dedent`
          type T =
            & B
            & 'a' // Comment after

            & C
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type = (
            & A /* a */
            & B /* b */ )
        `,
        code: dedent`
          type Type = (
            & B /* b */
            & A /* a */ )
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type = (
            & A
            & B // b
           )
        `,
        code: dedent`
          type Type = (
            & B // b
            & A )
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Type =
            & A /* comment
             */
            & B
        `,
        code: dedent`
          type Type =
            & B /* comment
             */
            & A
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
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          type Type =
            & a

            // Partition comment

            & b
            & c
        `,
        code: dedent`
          type Type =
            & a

            // Partition comment

            & c
            & b
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            & A & B
        `,
        code: dedent`
          type T =
            & B & A
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            A & B
        `,
        code: dedent`
          type T =
            B & A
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & b

            & a
        `,
        code: dedent`
          type T =
            & a
            & b
        `,
      })
    })

    it('filters on selector', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'namedElements',
              leftGroup: 'unknown',
              left: 'null',
              right: 'a',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'namedElements',
                selector: 'named',
              },
            ],
            groups: ['namedElements', 'unknown'],
          },
        ],
        output: dedent`
          type T =
            & a
            & null
        `,
        code: dedent`
          type T =
            & null
            & a
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups elements by name pattern - %s',
      async (_, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'namedStartingWithHello',
                  elementNamePattern,
                  selector: 'named',
                },
              ],
              groups: ['namedStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'namedStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloNamed',
                left: 'undefined',
              },
              messageId: 'unexpectedIntersectionTypesGroupOrder',
            },
          ],
          output: dedent`
            type Type =
              & helloNamed
              & null
              & undefined
          `,
          code: dedent`
            type Type =
              & null
              & undefined
              & helloNamed
          `,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedNamedByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: "'m'",
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedNamedByLineLength',
                type: 'line-length',
                selector: 'named',
                order: 'desc',
              },
            ],
            groups: ['reversedNamedByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          type T =
            & dddd
            & ccc
            & eee
            & bb
            & ff
            & a
            & g
            & 'm'
            & 'o'
            & 'p'
        `,
        code: dedent`
          type T =
            & a
            & bb
            & ccc
            & dddd
            & 'm'
            & eee
            & ff
            & g
            & 'o'
            & 'p'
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'fooBar', left: 'fooZar' },
          },
        ],
        output: dedent`
          type T =
            & fooBar
            & fooZar
        `,
        code: dedent`
          type T =
            & fooZar
            & fooBar
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedNamed',
                selector: 'named',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedNamed', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedNamed',
              leftGroup: 'unknown',
              left: "'m'",
              right: 'c',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & b
            & a
            & d
            & e
            & c
            & 'm'
        `,
        code: dedent`
          type T =
            & b
            & a
            & d
            & e
            & 'm'
            & c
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
                    selector: 'named',
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                    selector: 'literal',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: "'foo'",
              left: 'null',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & 'foo'
            & cFoo

            & null
        `,
        code: dedent`
          type T =
            & null
            & 'foo'
            & cFoo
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
          type T =
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
        `,
      })
    })

    it('enforces newlines within groups when newlinesInside is 1', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 1,
              },
            ],
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a

            & b
        `,
        code: dedent`
          type T =
            & a
            & b
        `,
      })
    })

    it('removes newlines within groups when newlinesInside is 0', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 0,
              },
            ],
            type: 'alphabetical',
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a
            & b
        `,
        code: dedent`
          type T =
            & a

            & b
        `,
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        '^[rgb]$',
        ['noMatch', '^[rgb]$'],
        { pattern: '^[RGB]$', flags: 'i' },
        ['noMatch', { pattern: '^[RGB]$', flags: 'i' }],
      ])(
        'applies configuration when allNamesMatchPattern matches (pattern: %s)',
        async rgbAllNamesMatchPattern => {
          await invalid({
            options: [
              {
                ...options,
                useConfigurationIf: {
                  allNamesMatchPattern: 'foo',
                },
              },
              {
                ...options,
                customGroups: [
                  {
                    elementNamePattern: 'r',
                    groupName: 'r',
                  },
                  {
                    elementNamePattern: 'g',
                    groupName: 'g',
                  },
                  {
                    elementNamePattern: 'b',
                    groupName: 'b',
                  },
                ],
                useConfigurationIf: {
                  allNamesMatchPattern: rgbAllNamesMatchPattern,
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
                messageId: 'unexpectedIntersectionTypesGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedIntersectionTypesGroupOrder',
              },
            ],
            output: dedent`
              type Color = r & g & b
            `,
            code: dedent`
              type Color = b & g & r
            `,
          })
        },
      )
    })

    describe('useConfigurationIf.matchesAstSelector', () => {
      it('skips config when selector does not match the sorted node type', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSTypeAliasDeclaration',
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
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          output: dedent`
            type T = a & b
          `,
          code: dedent`
            type T = b & a
          `,
        })
      })

      it('applies config when selector matches the sorted node type', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            type T = b & a
          `,
        })

        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector:
                  'TSTypeAliasDeclaration > TSIntersectionType',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            type T = b & a
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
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
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          output: dedent`
            type T = a & b
          `,
          code: dedent`
            type T = b & a
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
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
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          output: dedent`
            type T = b & a
          `,
          code: dedent`
            type T = a & b
          `,
        })
      })

      it('applies first matching option when selectors overlap', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector:
                  'TSTypeAliasDeclaration > TSIntersectionType',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            type T = b & a
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'TSIntersectionType',
              },
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector:
                  'TSTypeAliasDeclaration > TSIntersectionType',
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
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          output: dedent`
            type T = a & b
          `,
          code: dedent`
            type T = b & a
          `,
        })
      })
    })

    describe('ignoreCallableTypes', () => {
      it("doesn't sort function type intersections by default", async () => {
        await valid({
          code: dedent`
            type T =
              & ((x: string) => string)
              & ((x: any) => any)
          `,
          options: [options],
        })
      })

      it("doesn't sort constructor type intersections when ignoreCallableTypes is true", async () => {
        await valid({
          code: dedent`
            type T =
              & (new (x: string) => string)
              & (new (x: any) => any)
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })

      it("doesn't sort object types with call signatures when ignoreCallableTypes is true", async () => {
        await valid({
          code: dedent`
            type T =
              & { (x: string): string }
              & { (x: any): any }
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })

      it("doesn't sort objects with method signatures when ignoreCallableTypes is true", async () => {
        await valid({
          code: dedent`
            type T =
              & { fn(x: string): string }
              & { fn(x: any): any }
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })

      it("doesn't sort objects with function-typed properties when ignoreCallableTypes is true", async () => {
        await valid({
          code: dedent`
            type T =
              & { fn: (x: string) => string }
              & { fn: (x: any) => any }
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })

      it("doesn't sort nested callable properties when ignoreCallableTypes is true", async () => {
        await valid({
          code: dedent`
            type T =
              & { nested: { (x: string): string } }
              & { nested: { (x: any): any } }
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })

      it("doesn't sort the intersection type when any member is callable even if others are not", async () => {
        await valid({
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
          code: dedent`
            type T =
              & string
              & ((x: any) => any)
          `,
        })
      })

      it('sorts objects with only construct signatures even when ignoreCallableTypes is true', async () => {
        await invalid({
          errors: [
            {
              data: {
                right: '{ new(): A }',
                left: '{ new(): B }',
              },
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
          output: dedent`
            type T =
              & { new(): A }
              & { new(): B }
          `,
          code: dedent`
            type T =
              & { new(): B }
              & { new(): A }
          `,
        })
      })

      it('sorts objects with only index signatures even when ignoreCallableTypes is true', async () => {
        await invalid({
          errors: [
            {
              data: {
                right: '{ [key: string]: A }',
                left: '{ [key: string]: B }',
              },
              messageId: 'unexpectedIntersectionTypesOrder',
            },
          ],
          output: dedent`
            type T =
              & { [key: string]: A }
              & { [key: string]: B }
          `,
          code: dedent`
            type T =
              & { [key: string]: B }
              & { [key: string]: A }
          `,
          options: [
            {
              ...options,
              ignoreCallableTypes: true,
            },
          ],
        })
      })
    })
  })

  describe('natural', () => {
    let options = {
      type: 'natural',
      order: 'asc',
    } as const

    it(`sorts intersection types`, async () => {
      await valid({
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: "{ label: 'bb' }", left: "{ label: 'c' }" },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'c' } & { label: 'bb' }
        `,
        options: [options],
      })
    })

    it('sorts keyword intersection types', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '{ stringValue: string }',
              right: '{ anyValue: any }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              left: '{ unknownValue: unknown }',
              right: '{ nullValue: null }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              left: '{ undefinedValue: undefined }',
              right: '{ neverValue: never }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              right: '{ bigintValue: bigint }',
              left: '{ voidValue: void }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Value =
            & { anyValue: any }
            & { bigintValue: bigint }
            & { booleanValue: boolean }
            & { neverValue: never }
            & { nullValue: null }
            & { numberValue: number }
            & { stringValue: string }
            & { undefinedValue: undefined }
            & { unknownValue: unknown }
            & { voidValue: void }
        `,
        code: dedent`
          type Value =
            & { booleanValue: boolean }
            & { numberValue: number }
            & { stringValue: string }
            & { anyValue: any }
            & { unknownValue: unknown }
            & { nullValue: null }
            & { undefinedValue: undefined }
            & { neverValue: never }
            & { voidValue: void }
            & { bigintValue: bigint }
        `,
        options: [options],
      })
    })

    it('works with generics', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: 'Omit<T, AA & B>',
        code: 'Omit<T, B & AA>',
        options: [options],
      })
    })

    it('works with type references', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: 'type Type = A & B & C',
        code: 'type Type = A & C & B',
        options: [options],
      })
    })

    it('sorts intersections with named properties', async () => {
      await invalid({
        errors: [
          {
            data: {
              right: "{ name: A, status: 'aa' }",
              left: "{ name: B, status: 'b' }",
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type =
            & { name: A, status: 'aa' }
            & { name: B, status: 'b' }
        `,
        code: dedent`
          type Type =
            & { name: B, status: 'b' }
            & { name: A, status: 'aa' }
        `,
        options: [options],
      })
    })

    it('sorts intersections with parentheses', async () => {
      await invalid({
        output: dedent`
          type Type = {
            t:
              & ((
                  A: () => void,
                ) => B & C)
              & B
              & C
          }
        `,
        code: dedent`
          type Type = {
            t:
              & B
              & ((
                  A: () => void,
                ) => B & C)
              & C
          }
        `,
        errors: [
          {
            data: { right: '( A: () => void, ) => B & C', left: 'B' },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        options: [
          {
            ...options,
            ignoreCallableTypes: false,
          },
        ],
      })
    })

    it('preserves inline comments at the end', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type Step = A & B; // Comment
        `,
        code: dedent`
          type Step = B & A; // Comment
        `,
        options: [options],
      })
    })

    it('sorts intersections using groups', async () => {
      await valid({
        code: dedent`
          type Type =
            & A
            & intrinsic
            & SomeClass['name']
            & string[]
            & any
            & bigint
            & boolean
            & number
            & this
            & unknown
            & keyof A
            & keyof { a: string; b: number }
            & typeof B
            & 1
            & 'aaa'
            & \`\${A}\`
            & (new () => SomeClass)
            & (import('path'))
            & (A extends B ? C : D)
            & { [P in keyof T]: T[P] }
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
            ignoreCallableTypes: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              left: "{ name: 'a' }",
              rightGroup: 'keyword',
              leftGroup: 'object',
              right: 'boolean',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'keyword',
              rightGroup: 'named',
              left: 'boolean',
              right: 'A',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'operator',
              rightGroup: 'keyword',
              left: 'keyof A',
              right: 'bigint',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'nullish',
              left: 'null',
              right: '1',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'intersection',
              leftGroup: 'union',
              right: 'A & B',
              left: 'A | B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
          },
        ],
        output: dedent`
          type Type =
            & A
            & any
            & bigint
            & boolean
            & keyof A
            & typeof B
            & 1
            & 'aaa'
            & (import('path'))
            & (A extends B ? C : D)
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        code: dedent`
          type Type =
            & any
            & { name: 'a' }
            & boolean
            & A
            & keyof A
            & bigint
            & typeof B
            & 'aaa'
            & (import('path'))
            & null
            & 1
            & (A extends B ? C : D)
            & [A, B, C]
            & (A | B)
            & (A & B)
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          type Type =
            A &
            D &

            C &

            B &
            E
        `,
        code: dedent`
          type Type =
            D &
            A &

            C &

            E &
            B
        `,
        options: [
          {
            partitionByNewLine: true,
            type: 'alphabetical',
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            BBB &
            CC &
            D &
            // Part: B
            AAA &
            E &
            // Part: C
            // Not partition comment
            FFF &
            GG
        `,
        code: dedent`
          type T =
            // Part: A
            CC &
            D &
            // Not partition comment
            BBB &
            // Part: B
            AAA &
            E &
            // Part: C
            GG &
            // Not partition comment
            FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })

      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            & BBB
            & CC
            & D
            // Part: B
            & AAA
            & E
            // Part: C
            // Not partition comment
            & FFF
            & GG
        `,
        code: dedent`
          type T =
            // Part: A
            & CC
            & D
            // Not partition comment
            & BBB
            // Part: B
            & AAA
            & E
            // Part: C
            & GG
            // Not partition comment
            & FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          type T =
            // Comment
            BB &
            // Other comment
            A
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
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            BB &
            C &
            /* Other */
            E
        `,
        code: dedent`
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            C &
            BB &
            /* Other */
            E
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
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
          type T =
            E &
            F &
            // I am a partition comment because I don't have f o o
            A &
            B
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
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
          type Type =
            /* Comment */
            A &
            B
        `,
        code: dedent`
          type Type =
            B &
            /* Comment */
            A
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
          type Type =
            B &
            // Comment
            A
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
          type Type =
            C &
            // B
            B &
            // A
            A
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
          type Type =
            B &
            // I am a partition comment because I don't have f o o
            A
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        output: dedent`
          type Type =
            // Comment
            A &
            B
        `,
        code: dedent`
          type Type =
            B &
            // Comment
            A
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
          type Type =
            B &
            /* Comment */
            A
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
          type Type =
            C &
            /* B */
            B &
            /* A */
            A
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
          type Type =
            B &
            /* I am a partition comment because I don't have f o o */
            A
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
          type T =
            _A &
            B &
            _C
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
          type T =
            AB &
            A_C
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          type T =
            你好 &
            世界 &
            a &
            A &
            b &
            B
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '() => null',
              right: 'Y',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'Z' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['function', 'unknown'],
            ignoreCallableTypes: false,
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        code: dedent`
          type T =
            (() => null)


           & Y
          & Z

              & B
        `,
        output: dedent`
          type T =
            (() => null)
           & B
          & Y

              & Z
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        errors: [
          {
            data: { right: '{ a: string }', left: '() => void' },
            messageId: 'missedSpacingBetweenIntersectionTypes',
          },
          {
            data: {
              left: '{ a: string }',
              right: 'A',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: '[A]', left: 'A' },
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'function',
              { newlinesBetween: 1 },
              'object',
              { newlinesBetween: 1 },
              'named',
              { newlinesBetween: 0 },
              'tuple',
              { newlinesBetween: 'ignore' },
              'nullish',
            ],
            ignoreCallableTypes: false,
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          type Type =
            (() => void) &

            { a: string } &

            A &
            [A] &


            null
        `,
        code: dedent`
          type Type =
            (() => void) &
            { a: string } &


            A &

            [A] &


            null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &


              null
          `,
          code: dedent`
            type T =
              A &
              null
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
              groups: [
                'named',
                { newlinesBetween: 0 },
                'tuple',
                { newlinesBetween: 0 },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &
              null
          `,
          code: dedent`
            type T =
              A &

              null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &

              null
          `,
        })

        await valid({
          options: [
            {
              ...options,
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &
              null
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'named',
              right: "'a'",
              left: 'B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            groups: ['literal', 'named'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        output: dedent`
          type T =
            & 'a' // Comment after

            & B
            & C
        `,
        code: dedent`
          type T =
            & B
            & 'a' // Comment after

            & C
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
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          type Type =
            & a

            // Partition comment

            & b
            & c
        `,
        code: dedent`
          type Type =
            & a

            // Partition comment

            & c
            & b
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            & A & B
        `,
        code: dedent`
          type T =
            & B & A
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            A & B
        `,
        code: dedent`
          type T =
            B & A
        `,
        options: [options],
      })
    })

    it('filters on selector', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'namedElements',
              leftGroup: 'unknown',
              left: 'null',
              right: 'a',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'namedElements',
                selector: 'named',
              },
            ],
            groups: ['namedElements', 'unknown'],
          },
        ],
        output: dedent`
          type T =
            & a
            & null
        `,
        code: dedent`
          type T =
            & null
            & a
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups elements by name pattern - %s',
      async (_, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'namedStartingWithHello',
                  elementNamePattern,
                  selector: 'named',
                },
              ],
              groups: ['namedStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'namedStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloNamed',
                left: 'undefined',
              },
              messageId: 'unexpectedIntersectionTypesGroupOrder',
            },
          ],
          output: dedent`
            type Type =
              & helloNamed
              & null
              & undefined
          `,
          code: dedent`
            type Type =
              & null
              & undefined
              & helloNamed
          `,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedNamedByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: "'m'",
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedNamedByLineLength',
                type: 'line-length',
                selector: 'named',
                order: 'desc',
              },
            ],
            groups: ['reversedNamedByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          type T =
            & dddd
            & ccc
            & eee
            & bb
            & ff
            & a
            & g
            & 'm'
            & 'o'
            & 'p'
        `,
        code: dedent`
          type T =
            & a
            & bb
            & ccc
            & dddd
            & 'm'
            & eee
            & ff
            & g
            & 'o'
            & 'p'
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'fooBar', left: 'fooZar' },
          },
        ],
        output: dedent`
          type T =
            & fooBar
            & fooZar
        `,
        code: dedent`
          type T =
            & fooZar
            & fooBar
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedNamed',
                selector: 'named',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedNamed', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedNamed',
              leftGroup: 'unknown',
              left: "'m'",
              right: 'c',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & b
            & a
            & d
            & e
            & c
            & 'm'
        `,
        code: dedent`
          type T =
            & b
            & a
            & d
            & e
            & 'm'
            & c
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
                    selector: 'named',
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                    selector: 'literal',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: "'foo'",
              left: 'null',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & 'foo'
            & cFoo

            & null
        `,
        code: dedent`
          type T =
            & null
            & 'foo'
            & cFoo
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
          type T =
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
        `,
      })
    })

    it('enforces newlines within groups when newlinesInside is 1', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 1,
              },
            ],
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a

            & b
        `,
        code: dedent`
          type T =
            & a
            & b
        `,
      })
    })

    it('removes newlines within groups when newlinesInside is 0', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 0,
              },
            ],
            type: 'alphabetical',
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a
            & b
        `,
        code: dedent`
          type T =
            & a

            & b
        `,
      })
    })

    it('handles parenthesized unions consistently with prettier', async () => {
      await valid({
        code: dedent`
          type ImportExportType = (
            | ts.ExportDeclaration
            | ts.ImportDeclaration
          ) & {
            moduleSpecifier: ts.StringLiteral;
          };
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          type ImportExportType = (
            | ts.ExportDeclaration
            | ts.ImportDeclaration
          ) & {
            moduleSpecifier: ts.StringLiteral;
          };
        `,
        code: dedent`
          type ImportExportType = {
            moduleSpecifier: ts.StringLiteral;
          } & (
            | ts.ExportDeclaration
            | ts.ImportDeclaration
          );
        `,
        errors: [{ messageId: 'unexpectedIntersectionTypesOrder' }],
        options: [options],
      })
    })
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it(`sorts intersection types`, async () => {
      await valid({
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: "{ label: 'bb' }", left: "{ label: 'c' }" },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'c' } & { label: 'bb' }
        `,
        options: [options],
      })
    })

    it('sorts keyword intersection types', async () => {
      await invalid({
        errors: [
          {
            data: {
              right: '{ unknownValue: unknown }',
              left: '{ anyValue: any }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              right: '{ undefinedValue: undefined }',
              left: '{ nullValue: null }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
          {
            data: {
              right: '{ bigintValue: bigint }',
              left: '{ voidValue: void }',
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Value =
            & { undefinedValue: undefined }
            & { booleanValue: boolean }
            & { unknownValue: unknown }
            & { numberValue: number }
            & { stringValue: string }
            & { bigintValue: bigint }
            & { neverValue: never }
            & { nullValue: null }
            & { voidValue: void }
            & { anyValue: any }
        `,
        code: dedent`
          type Value =
            & { booleanValue: boolean }
            & { numberValue: number }
            & { stringValue: string }
            & { anyValue: any }
            & { unknownValue: unknown }
            & { nullValue: null }
            & { undefinedValue: undefined }
            & { neverValue: never }
            & { voidValue: void }
            & { bigintValue: bigint }
        `,
        options: [options],
      })
    })

    it('works with generics', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: 'Omit<T, AA & B>',
        code: 'Omit<T, B & AA>',
        options: [options],
      })
    })

    it('works with type references', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BB', left: 'C' },
          },
        ],
        output: 'type Type = AAA & BB & C',
        code: 'type Type = AAA & C & BB',
        options: [options],
      })
    })

    it('sorts intersections with named properties', async () => {
      await invalid({
        errors: [
          {
            data: {
              right: "{ name: A, status: 'aa' }",
              left: "{ name: B, status: 'b' }",
            },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type =
            & { name: A, status: 'aa' }
            & { name: B, status: 'b' }
        `,
        code: dedent`
          type Type =
            & { name: B, status: 'b' }
            & { name: A, status: 'aa' }
        `,
        options: [options],
      })
    })

    it('sorts intersections with parentheses', async () => {
      await invalid({
        output: dedent`
          type Type = {
            t:
              & ((
                  A: () => void,
                ) => B & C)
              & B
              & C
          }
        `,
        code: dedent`
          type Type = {
            t:
              & B
              & ((
                  A: () => void,
                ) => B & C)
              & C
          }
        `,
        errors: [
          {
            data: { right: '( A: () => void, ) => B & C', left: 'B' },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        options: [
          {
            ...options,
            ignoreCallableTypes: false,
          },
        ],
      })
    })

    it('preserves inline comments at the end', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          type Step = AA & B; // Comment
        `,
        code: dedent`
          type Step = B & AA; // Comment
        `,
        options: [options],
      })
    })

    it('sorts intersections using groups', async () => {
      await valid({
        code: dedent`
          type Type =
            & SomeClass['name']
            & intrinsic
            & string[]
            & A
            & boolean
            & unknown
            & bigint
            & number
            & this
            & any
            & keyof { a: string; b: number }
            & typeof B
            & keyof A
            & \`\${A}\`
            & 'aaa'
            & 1
            & (new () => SomeClass)
            & (import('path'))
            & (A extends B ? C : D)
            & { [P in keyof T]: T[P] }
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
            ignoreCallableTypes: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              left: "{ name: 'a' }",
              rightGroup: 'keyword',
              leftGroup: 'object',
              right: 'boolean',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'keyword',
              rightGroup: 'named',
              left: 'boolean',
              right: 'A',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              leftGroup: 'operator',
              rightGroup: 'keyword',
              left: 'keyof A',
              right: 'bigint',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'nullish',
              left: 'null',
              right: '1',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
          {
            data: {
              rightGroup: 'intersection',
              leftGroup: 'union',
              right: 'A & B',
              left: 'A | B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'named',
              'keyword',
              'operator',
              'literal',
              'function',
              'import',
              'conditional',
              'object',
              'tuple',
              'intersection',
              'union',
              'nullish',
            ],
          },
        ],
        output: dedent`
          type Type =
            & A
            & boolean
            & bigint
            & any
            & typeof B
            & keyof A
            & 'aaa'
            & 1
            & (import('path'))
            & (A extends B ? C : D)
            & { name: 'a' }
            & [A, B, C]
            & (A & B)
            & (A | B)
            & null
        `,
        code: dedent`
          type Type =
            & any
            & { name: 'a' }
            & boolean
            & A
            & keyof A
            & bigint
            & typeof B
            & 'aaa'
            & (import('path'))
            & null
            & 1
            & (A extends B ? C : D)
            & [A, B, C]
            & (A | B)
            & (A & B)
        `,
      })
    })

    it('allows to use new line as partition', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'E' },
          },
        ],
        output: dedent`
          type Type =
            A &
            D &

            C &

            B &
            E
        `,
        code: dedent`
          type Type =
            D &
            A &

            C &

            E &
            B
        `,
        options: [
          {
            partitionByNewLine: true,
            type: 'alphabetical',
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            BBB &
            CC &
            D &
            // Part: B
            AAA &
            E &
            // Part: C
            // Not partition comment
            FFF &
            GG
        `,
        code: dedent`
          type T =
            // Part: A
            CC &
            D &
            // Not partition comment
            BBB &
            // Part: B
            AAA &
            E &
            // Part: C
            GG &
            // Not partition comment
            FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })

      await invalid({
        output: dedent`
          type T =
            // Part: A
            // Not partition comment
            & BBB
            & CC
            & D
            // Part: B
            & AAA
            & E
            // Part: C
            // Not partition comment
            & FFF
            & GG
        `,
        code: dedent`
          type T =
            // Part: A
            & CC
            & D
            // Not partition comment
            & BBB
            // Part: B
            & AAA
            & E
            // Part: C
            & GG
            // Not partition comment
            & FFF
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'FFF', left: 'GG' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          type T =
            // Comment
            BB &
            // Other comment
            A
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
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            BB &
            C &
            /* Other */
            E
        `,
        code: dedent`
          type T =
            /* Partition Comment */
            // Part: A
            D &
            // Part: B
            AAA &
            C &
            BB &
            /* Other */
            E
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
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
          type T =
            E &
            F &
            // I am a partition comment because I don't have f o o
            AAA &
            BB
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
            messageId: 'unexpectedIntersectionTypesOrder',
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
          type Type =
            /* Comment */
            AA &
            B
        `,
        code: dedent`
          type Type =
            B &
            /* Comment */
            AA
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
          type Type =
            B &
            // Comment
            A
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
          type Type =
            C &
            // B
            B &
            // A
            A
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
          type Type =
            B &
            // I am a partition comment because I don't have f o o
            A
        `,
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
        output: dedent`
          type Type =
            // Comment
            AA &
            B
        `,
        code: dedent`
          type Type =
            B &
            // Comment
            AA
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
          type Type =
            B &
            /* Comment */
            A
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
          type Type =
            C &
            /* B */
            B &
            /* A */
            A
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
          type Type =
            B &
            /* I am a partition comment because I don't have f o o */
            A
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
          type T =
            _AA &
            BB &
            _C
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
          type T =
            ABC &
            A_C
        `,
      })
    })

    it('allows to use locale', async () => {
      await valid({
        code: dedent`
          type T =
            你好 &
            世界 &
            a &
            A &
            b &
            B
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: '() => null',
              right: 'YY',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'BBB', left: 'Z' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['function', 'unknown'],
            ignoreCallableTypes: false,
            newlinesInside: 'ignore',
            newlinesBetween: 0,
          },
        ],
        code: dedent`
          type T =
            (() => null)


           & YY
          & Z

              & BBB
        `,
        output: dedent`
          type T =
            (() => null)
           & BBB
          & YY

              & Z
        `,
      })
    })

    it('handles newlinesBetween between consecutive groups', async () => {
      await invalid({
        errors: [
          {
            data: { right: '{ a: string }', left: '() => void' },
            messageId: 'missedSpacingBetweenIntersectionTypes',
          },
          {
            data: {
              left: '{ a: string }',
              right: 'A',
            },
            messageId: 'extraSpacingBetweenIntersectionTypes',
          },
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: '[A]', left: 'A' },
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'function',
              { newlinesBetween: 1 },
              'object',
              { newlinesBetween: 1 },
              'named',
              { newlinesBetween: 0 },
              'tuple',
              { newlinesBetween: 'ignore' },
              'nullish',
            ],
            ignoreCallableTypes: false,
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          type Type =
            (() => void) &

            { a: string } &

            A &
            [A] &


            null
        `,
        code: dedent`
          type Type =
            (() => void) &
            { a: string } &


            A &

            [A] &


            null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &


              null
          `,
          code: dedent`
            type T =
              A &
              null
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
              groups: [
                'named',
                { newlinesBetween: 0 },
                'tuple',
                { newlinesBetween: 0 },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          errors: [
            {
              messageId: 'extraSpacingBetweenIntersectionTypes',
              data: { right: 'null', left: 'A' },
            },
          ],
          output: dedent`
            type T =
              A &
              null
          `,
          code: dedent`
            type T =
              A &

              null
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
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &

              null
          `,
        })

        await valid({
          options: [
            {
              ...options,
              groups: [
                'named',
                'tuple',
                { newlinesBetween: groupNewlinesBetween },
                'nullish',
              ],
              newlinesBetween: globalNewlinesBetween,
            },
          ],
          code: dedent`
            type T =
              A &
              null
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'literal',
              leftGroup: 'named',
              right: "'a'",
              left: 'B',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            groups: ['literal', 'named'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        output: dedent`
          type T =
            & 'a' // Comment after

            & B
            & C
        `,
        code: dedent`
          type T =
            & B
            & 'a' // Comment after

            & C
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
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'c' },
          },
        ],
        output: dedent`
          type Type =
            & aaa

            // Partition comment

            & bb
            & c
        `,
        code: dedent`
          type Type =
            & aaa

            // Partition comment

            & c
            & bb
        `,
      })
    })

    it('sorts inline elements correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            & AA & B
        `,
        code: dedent`
          type T =
            & B & AA
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'AA', left: 'B' },
          },
        ],
        output: dedent`
          type T =
            AA & B
        `,
        code: dedent`
          type T =
            B & AA
        `,
        options: [options],
      })
    })

    it('filters on selector', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'namedElements',
              leftGroup: 'unknown',
              left: 'null',
              right: 'a',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'namedElements',
                selector: 'named',
              },
            ],
            groups: ['namedElements', 'unknown'],
          },
        ],
        output: dedent`
          type T =
            & a
            & null
        `,
        code: dedent`
          type T =
            & null
            & a
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups elements by name pattern - %s',
      async (_, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'namedStartingWithHello',
                  elementNamePattern,
                  selector: 'named',
                },
              ],
              groups: ['namedStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'namedStartingWithHello',
                leftGroup: 'unknown',
                right: 'helloNamed',
                left: 'undefined',
              },
              messageId: 'unexpectedIntersectionTypesGroupOrder',
            },
          ],
          output: dedent`
            type Type =
              & helloNamed
              & null
              & undefined
          `,
          code: dedent`
            type Type =
              & null
              & undefined
              & helloNamed
          `,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'dddd', left: 'ccc' },
          },
          {
            data: {
              rightGroup: 'reversedNamedByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: "'m'",
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedNamedByLineLength',
                type: 'line-length',
                selector: 'named',
                order: 'desc',
              },
            ],
            groups: ['reversedNamedByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          type T =
            & dddd
            & ccc
            & eee
            & bb
            & ff
            & a
            & g
            & 'm'
            & 'o'
            & 'p'
        `,
        code: dedent`
          type T =
            & a
            & bb
            & ccc
            & dddd
            & 'm'
            & eee
            & ff
            & g
            & 'o'
            & 'p'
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'fooBar', left: 'fooZar' },
          },
        ],
        output: dedent`
          type T =
            & fooBar
            & fooZar
        `,
        code: dedent`
          type T =
            & fooZar
            & fooBar
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedNamed',
                selector: 'named',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedNamed', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedNamed',
              leftGroup: 'unknown',
              left: "'m'",
              right: 'c',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & b
            & a
            & d
            & e
            & c
            & 'm'
        `,
        code: dedent`
          type T =
            & b
            & a
            & d
            & e
            & 'm'
            & c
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
                    selector: 'named',
                  },
                  {
                    elementNamePattern: 'foo|Foo',
                    selector: 'literal',
                  },
                ],
                groupName: 'elementsIncludingFoo',
              },
            ],
            groups: ['elementsIncludingFoo', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: "'foo'",
              left: 'null',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type T =
            & 'foo'
            & cFoo

            & null
        `,
        code: dedent`
          type T =
            & null
            & 'foo'
            & cFoo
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
          type T =
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
        `,
      })
    })

    it('enforces newlines within groups when newlinesInside is 1', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 1,
              },
            ],
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a

            & b
        `,
        code: dedent`
          type T =
            & a
            & b
        `,
      })
    })

    it('removes newlines within groups when newlinesInside is 0', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'group1',
                selector: 'named',
                newlinesInside: 0,
              },
            ],
            type: 'alphabetical',
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenIntersectionTypes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          type T =
            & a
            & b
        `,
        code: dedent`
          type T =
            & a

            & b
        `,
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

    it('sorts intersection types', async () => {
      await valid({
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: "{ label: 'bb' }", left: "{ label: 'c' }" },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'c' } & { label: 'bb' }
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          type Type =
            & aa
            & bb
            & a
            & b
        `,
        code: dedent`
          type Type =
            & b
            & bb
            & a
            & aa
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          type Type =
            & aa
            & bb
            & a
            & b
        `,
        code: dedent`
          type Type =
            & b
            & bb
            & a
            & aa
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
          type Type =
            & B
            & C
            & A
        `,
        options: [options],
      })
    })

    it('enforces grouping', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'literal',
              rightGroup: 'named',
              left: "'aa'",
              right: 'ba',
            },
            messageId: 'unexpectedIntersectionTypesGroupOrder',
          },
        ],
        output: dedent`
          type Type =
            & ba
            & bb
            & 'ab'
            & 'aa'
        `,
        code: dedent`
          type Type =
            & 'ab'
            & 'aa'
            & ba
            & bb
        `,
        options: [
          {
            ...options,
            groups: ['named', 'literal'],
          },
        ],
      })
    })

    it('enforces newlines between groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenIntersectionTypes',
            data: { right: "'a'", left: 'b' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['named', 'literal'],
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          type Type =
            & b

            & 'a'
        `,
        code: dedent`
          type Type =
            & b
            & 'a'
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

    it('allows predefined groups', async () => {
      await valid({
        options: [
          {
            groups: [
              'intersection',
              'conditional',
              'function',
              'operator',
              'keyword',
              'literal',
              'nullish',
              'unknown',
              'import',
              'object',
              'named',
              'tuple',
              'union',
            ],
          },
        ],
        code: dedent`
          type Type = { label: 'aaa' } & { label: 'bb' } & { label: 'c' }
        `,
      })
    })

    it('sets alphabetical asc sorting as default', async () => {
      await valid(
        dedent`
          type SupportedNumberBase = NumberBase.BASE_10 & NumberBase.BASE_16 & NumberBase.BASE_2
        `,
      )

      await valid({
        code: dedent`
          type SupportedNumberBase = NumberBase.BASE_10 & NumberBase.BASE_16 & NumberBase.BASE_2
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            data: { right: 'NumberBase.BASE_10', left: 'NumberBase.BASE_2' },
            messageId: 'unexpectedIntersectionTypesOrder',
          },
        ],
        output: dedent`
          type SupportedNumberBase = NumberBase.BASE_10 & NumberBase.BASE_16 & NumberBase.BASE_2
        `,
        code: dedent`
          type SupportedNumberBase = NumberBase.BASE_2 & NumberBase.BASE_10 & NumberBase.BASE_16
        `,
      })
    })

    it('ignores whitespaces', async () => {
      await valid({
        code: dedent`
          type T =
          { a: string } &
          {  b: string }
        `,
        options: [{}],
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
          type Type =
            & CCC
            & BB
            & A
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          type Type =
            & A
            & BB
            & CCC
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
            type Type =
              & A
              & BB
              & CCC
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          type Type =
            & A
            & BB
            & CCC
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('respects eslint-disable comments', async () => {
      await valid({
        code: dedent`
          type Type =
            & B
            & C
            // eslint-disable-next-line
            & A
        `,
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            // eslint-disable-next-line
            & A
        `,
        code: dedent`
          type T =
            C
            & B
            // eslint-disable-next-line
            & A
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'C', left: 'D' },
          },
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'A' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            // eslint-disable-next-line
            & A
            & D
        `,
        code: dedent`
          type T =
            D
            & C
            // eslint-disable-next-line
            & A
            & B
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
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            & A // eslint-disable-line
        `,
        code: dedent`
          type T =
            C
            & B
            & A // eslint-disable-line
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            /* eslint-disable-next-line */
            & A
        `,
        code: dedent`
          type T =
            C
            & B
            /* eslint-disable-next-line */
            & A
        `,
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            & A /* eslint-disable-line */
        `,
        code: dedent`
          type T =
            C
            & B
            & A /* eslint-disable-line */
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          type Type =
            A
            & D
            /* eslint-disable */
            & C
            & B
            // Shouldn't move
            /* eslint-enable */
            & E
        `,
        code: dedent`
          type Type =
            D
            & E
            /* eslint-disable */
            & C
            & B
            // Shouldn't move
            /* eslint-enable */
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          type T =
            B
            & C
            // eslint-disable-next-line rule-to-test/sort-intersection-types
            & A
        `,
        code: dedent`
          type T =
            C
            & B
            // eslint-disable-next-line rule-to-test/sort-intersection-types
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          type T =
            B
            & C
            & A // eslint-disable-line rule-to-test/sort-intersection-types
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        code: dedent`
          type T =
            C
            & B
            & A // eslint-disable-line rule-to-test/sort-intersection-types
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          type T =
              B
              & C
              /* eslint-disable-next-line rule-to-test/sort-intersection-types */
              & A
        `,
        code: dedent`
          type T =
              C
              & B
              /* eslint-disable-next-line rule-to-test/sort-intersection-types */
              & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          type T =
            B
            & C
            & A /* eslint-disable-line rule-to-test/sort-intersection-types */
        `,
        code: dedent`
          type T =
            C
            & B
            & A /* eslint-disable-line rule-to-test/sort-intersection-types */
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          type Type =
            A
            & D
            /* eslint-disable rule-to-test/sort-intersection-types */
            & C
            & B
            // Shouldn't move
            /* eslint-enable */
            & E
        `,
        code: dedent`
          type Type =
            D
            & E
            /* eslint-disable rule-to-test/sort-intersection-types */
            & C
            & B
            // Shouldn't move
            /* eslint-enable */
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          type T =
            B
            & C
            // eslint-disable-next-line rule-to-test/sort-intersection-types -- Pinned.
            & A
        `,
        code: dedent`
          type T =
            C
            & B
            // eslint-disable-next-line rule-to-test/sort-intersection-types -- Pinned.
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        options: [{}],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'B', left: 'C' },
          },
        ],
        output: dedent`
          type T =
            B
            & C
            & A // eslint-disable-line -- Pinned.
        `,
        code: dedent`
          type T =
            C
            & B
            & A // eslint-disable-line -- Pinned.
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          type Type =
            A
            & D
            /* eslint-disable rule-to-test/sort-intersection-types -- Pinned. */
            & C
            & B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-intersection-types -- Done. */
            & E
        `,
        code: dedent`
          type Type =
            D
            & E
            /* eslint-disable rule-to-test/sort-intersection-types -- Pinned. */
            & C
            & B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-intersection-types -- Done. */
            & A
        `,
        errors: [
          {
            messageId: 'unexpectedIntersectionTypesOrder',
            data: { right: 'A', left: 'B' },
          },
        ],
        options: [{}],
      })
    })

    describe('oxlint', () => {
      oxlintRuleTester.run('supports oxlint', {
        invalid: [
          {
            errors: [
              {
                messageId: 'unexpectedIntersectionTypesOrder',
                data: { right: 'A', left: 'B' },
              },
            ],
            output: dedent`
              type Type =
                A
                & B
            `,
            code: dedent`
              type Type =
                B
                & A
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              type Type =
                A
                & B
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
