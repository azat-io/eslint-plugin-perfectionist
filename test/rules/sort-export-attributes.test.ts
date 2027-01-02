import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import rule from '../../rules/sort-export-attributes'
import { Alphabet } from '../../utils/alphabet'

describe('sort-export-attributes', () => {
  let { invalid, valid } = createRuleTester({
    name: 'sort-export-attributes',
    parser: typescriptParser,
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('sorts import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        code: dedent`
          export { data } from 'module' with { a: 'a', c: 'c', b: 'b' }
        `,
        options: [options],
      })
    })

    it('sorts multiline import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
            c: 'c',
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
            c: 'c',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            c: 'c',
            b: 'b',
          }
        `,
        options: [options],
      })
    })

    it('handles string-literal attribute keys', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { 'a': '1', 'b': '2' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { 'a': '1', 'b': '2' }
        `,
        code: dedent`
          export { data } from 'module' with { 'b': '2', 'a': '1' }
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
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            b: 'b',

            a: 'a',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
          }
        `,
      })
    })

    it('positions attributes according to group configuration', async () => {
      let grouped = {
        ...options,
        customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
        groups: ['t', 'unknown'],
      } as const

      await valid({
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        options: [grouped],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 't',
              right: 'type',
              left: 'mode',
            },
            messageId: 'unexpectedExportAttributesGroupOrder',
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            mode: 'no-cors',
            type: 'json',
          }
        `,
        options: [grouped],
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
            groups: ['t', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'mode', left: 'type' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',

            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'c', left: 'd' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',

            c: 'c',
            d: 'd',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            a: 'a',

            d: 'd',
            c: 'c',
          }
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            /* docs

             * more
             */
            b: 'b',
          }
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          export { data } from 'module' with {
            /* docs

             * more
             */
            a: 'a',
            b: 'b',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            /* docs

             * more
             */
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a', /* docs
             * more
             */

            b: 'b',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a', /* docs
             * more
             */
            b: 'b',
          }
        `,
        errors: [
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'b', left: 'a' },
          },
        ],
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            /* docs

             * more
             */
            b: 'b',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            /* docs

             * more
             */

            b: 'b',
          }
        `,
        errors: [
          {
            messageId: 'extraSpacingBetweenExportAttributes',
            data: { right: 'b', left: 'a' },
          },
        ],
        options: [{ ...options, newlinesInside: 0 }],
      })
    })

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedExportAttributesGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [{ elementNamePattern: 'b|c', groupName: 'b|c' }],
            groups: ['unknown', 'b|c'],
            newlinesBetween: 1,
            newlinesInside: 0,
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a', // Comment after

            b: 'b',
            c: 'c'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            a: 'a', // Comment after

            c: 'c'
          }
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { x } from 'module' with {
            a: 'y', /* a */
            b: 'x' /* b */ }
        `,
        code: dedent`
          export { x } from 'module' with {
            b: 'x', /* b */
            a: 'y' /* a */ }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { x } from 'module' with {
            a: 'y',
            b: 'x' // b
           }
        `,
        code: dedent`
          export { x } from 'module' with {
            b: 'x', // b
            a: 'y' }
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a', // a
            b: 'b', // b
            c: 'c' // c
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a', // a
            c: 'c', // c
            b: 'b' // b
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a', /* comment
             */
            b: 'b'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b', /* comment
             */
            a: 'a'
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [options],
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [{ elementNamePattern: 'a', groupName: 'a' }],
            groups: ['a', 'unknown'],
            partitionByComment: true,
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',

            // Partition comment

            b: 'b',
            c: 'c'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',

            // Partition comment

            c: 'c',
            b: 'b'
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
      })
    })

    it('preserves comments with their associated nodes', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            // Ignore this comment

            // A4
            // A3
            /*
             * A2
             */
            // A1
            a: 'a',

            /**
             * Ignore this comment as well
             */

            // B1
            b: 'b'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            // Ignore this comment

            // B1
            b: 'b',

            /**
             * Ignore this comment as well
             */

            // A4
            // A3
            /*
             * A2
             */
            // A1
            a: 'a'
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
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
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            /* a */ a: 'a',
            /* b */ b: 'b'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            /* b */ b: 'b',
            /* a */ a: 'a'
          }
        `,
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            // Part: A
            // Not partition comment
            bbb: 'bbb',
            cc: 'cc',
            d: 'd',
            // Part: B
            aaaa: 'aaaa',
            e: 'e',
            // Part: C
            // Not partition comment
            fff: 'fff',
            gg: 'gg',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            // Part: A
            cc: 'cc',
            d: 'd',
            // Not partition comment
            bbb: 'bbb',
            // Part: B
            aaaa: 'aaaa',
            e: 'e',
            // Part: C
            gg: 'gg',
            // Not partition comment
            fff: 'fff',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bbb', left: 'd' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'fff', left: 'gg' },
          },
        ],
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            newlinesBetween: 'ignore',
          },
        ],
      })
    })

    it('keeps partition comments in place next to other comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            c: 'c',
            // Comment A
            // Part: A
            a: 'a',
            /** Comment B */
            b: 'b'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            // Comment A
            // Part: A
            /** Comment B */
            b: 'b',
            a: 'a'
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            // Comment
            b: 'b',
            // Other comment
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: true }],
      })
    })

    it('supports multiple partition comment patterns', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            /* Partition Comment */
            // Part: A
            d: 'd',
            // Part: B
            aaa: 'aaa',
            bb: 'bb',
            c: 'c',
            /* Other */
            e: 'e',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            /* Partition Comment */
            // Part: A
            d: 'd',
            // Part: B
            aaa: 'aaa',
            c: 'c',
            bb: 'bb',
            /* Other */
            e: 'e',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'c' },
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
          export { data } from 'module' with {
            e: 'e',
            f: 'f',
            // I am a partition comment because I don't have f o o
            a: 'a',
            b: 'b'
          }
        `,
        options: [{ ...options, partitionByComment: ['^(?!.*foo).*$'] }],
      })
    })

    it('ignores block comments when line comments are specified', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            /* Comment */
            a: 'a',
            b: 'b'
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            /* Comment */
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { line: true } }],
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            // Comment
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { line: true } }],
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            // b
            b: 'b',
            // a
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { line: ['a', 'b'] } }],
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            // I am a partition comment because I don't have f o o
            a: 'a'
          }
        `,
        options: [
          { ...options, partitionByComment: { line: ['^(?!.*foo).*$'] } },
        ],
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            // Comment
            a: 'a',
            b: 'b'
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            // Comment
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { block: true } }],
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            /* Comment */
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { block: true } }],
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            /* b */
            b: 'b',
            /* a */
            a: 'a'
          }
        `,
        options: [{ ...options, partitionByComment: { block: ['a', 'b'] } }],
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            /* I am a partition comment because I don't have f o o */
            a: 'a'
          }
        `,
        options: [
          { ...options, partitionByComment: { block: ['^(?!.*foo).*$'] } },
        ],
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
                messageId: 'unexpectedExportAttributesGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedExportAttributesGroupOrder',
              },
            ],
            output: dedent`
              export { data } from 'module' with { r: 'r', g: 'g', b: 'b' }
            `,
            code: dedent`
              export { data } from 'module' with { b: 'b', g: 'g', r: 'r' }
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
          `,
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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
            export { data } from 'module' with { b: 'b', a: 'a' }
          `,
        })

        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector:
                  'ExportNamedDeclaration[source.value="module"]',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector:
                  'ExportNamedDeclaration[source.value="other-module"]',
                allNamesMatchPattern: '^[ab]$',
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
          `,
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
          `,
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
          `,
          code: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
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
                matchesAstSelector:
                  'ExportNamedDeclaration[source.value="module"]',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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
                matchesAstSelector:
                  'ExportNamedDeclaration[source.value="module"]',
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
          `,
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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
              messageId: 'unexpectedExportAttributesOrder',
            },
          ],
          output: dedent`
            export { data } from 'module' with { a: 'a', b: 'b' }
          `,
          code: dedent`
            export { data } from 'module' with { b: 'b', a: 'a' }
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

    it('sorts import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        code: dedent`
          export { data } from 'module' with { a: 'a', c: 'c', b: 'b' }
        `,
        options: [options],
      })
    })

    it('sorts multiline import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
            c: 'c',
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
            c: 'c',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            c: 'c',
            b: 'b',
          }
        `,
        options: [options],
      })
    })

    it('sorts attributes in natural order', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { link1: 'v', link2: 'v', link10: 'v' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'link2', left: 'link10' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { link1: 'v', link2: 'v', link10: 'v' }
        `,
        code: dedent`
          export { data } from 'module' with { link1: 'v', link10: 'v', link2: 'v' }
        `,
        options: [options],
      })
    })

    it('handles string-literal attribute keys', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { 'a': '1', 'b': '2' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { 'a': '1', 'b': '2' }
        `,
        code: dedent`
          export { data } from 'module' with { 'b': '2', 'a': '1' }
        `,
        options: [options],
      })
    })
    it('positions attributes according to group configuration', async () => {
      let grouped = {
        ...options,
        customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
        groups: ['t', 'unknown'],
      } as const

      await valid({
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        options: [grouped],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 't',
              right: 'type',
              left: 'mode',
            },
            messageId: 'unexpectedExportAttributesGroupOrder',
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            mode: 'no-cors',
            type: 'json',
          }
        `,
        options: [grouped],
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
            groups: ['t', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'mode', left: 'type' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',

            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'c', left: 'd' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',

            c: 'c',
            d: 'd',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            a: 'a',

            d: 'd',
            c: 'c',
          }
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'c', left: 'd' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            b: 'b',
            // Part: Section
            c: 'c',
            d: 'd',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            a: 'a',
            // Part: Section
            d: 'd',
            c: 'c',
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            newlinesBetween: 'ignore',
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

    it('sorts import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { ccc: 'v', bb: 'v', a: 'v' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'ccc', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { ccc: 'v', bb: 'v', a: 'v' }
        `,
        code: dedent`
          export { data } from 'module' with { a: 'v', ccc: 'v', bb: 'v' }
        `,
        options: [options],
      })
    })

    it('sorts multiline import attributes', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            ccc: 'v',
            bb: 'v',
            a: 'v',
          }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'ccc', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            ccc: 'v',
            bb: 'v',
            a: 'v',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'v',
            ccc: 'v',
            bb: 'v',
          }
        `,
        options: [options],
      })
    })

    it('sorts attributes by name length', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { ccc: 'v', bb: 'v', a: 'v' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'ccc', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { ccc: 'v', bb: 'v', a: 'v' }
        `,
        code: dedent`
          export { data } from 'module' with { a: 'v', ccc: 'v', bb: 'v' }
        `,
        options: [options],
      })
    })

    it('handles string-literal attribute keys', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { 'bb': 'v', 'a': 'v' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { 'bb': 'v', 'a': 'v' }
        `,
        code: dedent`
          export { data } from 'module' with { 'a': 'v', 'bb': 'v' }
        `,
        options: [options],
      })
    })
    it('positions attributes according to group configuration', async () => {
      let grouped = {
        ...options,
        customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
        groups: ['t', 'unknown'],
      } as const

      await valid({
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        options: [grouped],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 't',
              right: 'type',
              left: 'mode',
            },
            messageId: 'unexpectedExportAttributesGroupOrder',
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            mode: 'no-cors',
            type: 'json',
          }
        `,
        options: [grouped],
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [{ elementNamePattern: '^t', groupName: 't' }],
            groups: ['t', 'unknown'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'mode', left: 'type' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            type: 'json',

            mode: 'no-cors',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            type: 'json',
            mode: 'no-cors',
          }
        `,
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'ddd', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            bb: 'b',
            a: 'a',

            ddd: 'd',
            c: 'c',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            bb: 'b',

            c: 'c',
            ddd: 'd',
          }
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'ddd', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            bb: 'b',
            a: 'a',
            // Part: Section
            ddd: 'd',
            c: 'c',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            bb: 'b',
            // Part: Section
            c: 'c',
            ddd: 'd',
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
            newlinesBetween: 'ignore',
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

    it('sorts import attributes using custom alphabet', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
        code: dedent`
          export { data } from 'module' with { a: 'a', c: 'c', b: 'b' }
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
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            aa: 'aa',
            bb: 'bb',
            a: 'a',
            b: 'b',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            bb: 'bb',
            a: 'a',
            aa: 'aa',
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
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            aa: 'aa',
            bb: 'bb',
            a: 'a',
            b: 'b',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            bb: 'bb',
            a: 'a',
            aa: 'aa',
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

    it('allows any order when type is unsorted', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with { b: 'b', c: 'c', a: 'a' }
        `,
        options: [options],
      })
    })

    it('enforces group order while preserving order within groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              { elementNamePattern: '^a', groupName: 'a' },
              { elementNamePattern: '^b', groupName: 'b' },
            ],
            groups: ['b', 'a'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'b',
              leftGroup: 'a',
              right: 'ba',
              left: 'aa',
            },
            messageId: 'unexpectedExportAttributesGroupOrder',
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            ba: '1',
            bb: '1',
            ab: '1',
            aa: '1',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            ab: '1',
            aa: '1',
            ba: '1',
            bb: '1',
          }
        `,
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              { elementNamePattern: '^b', groupName: 'b' },
              { elementNamePattern: '^a', groupName: 'a' },
            ],
            newlinesBetween: 1,
            groups: ['b', 'a'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenExportAttributes',
            data: { right: 'ab', left: 'ba' },
          },
        ],
        output: dedent`
          export { data } from 'module' with {
            ba: '1',

            ab: '1',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            ba: '1',
            ab: '1',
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

    it('uses alphabetical ascending order by default', async () => {
      await valid(
        dedent`
          export { data } from 'module' with { a: 'a', b: 'b', c: 'c' }
        `,
      )

      await valid({
        code: dedent`
          export { data } from 'module' with { link1: 'v', link10: 'v', link2: 'v' }
        `,
        options: [{}],
      })
    })

    it('ignores exports without attributes', async () => {
      await valid(
        dedent`
          export { data } from 'module'
        `,
      )
    })

    it('ignores exports with a single attribute', async () => {
      await valid(
        dedent`
          export { data } from 'module' with { a: 'a' }
        `,
      )
    })

    it('ignores attributes disabled with eslint-disable-next-line', async () => {
      await valid({
        code: dedent`
          export { data } from 'module' with {
            b: 'b',
            // eslint-disable-next-line
            a: 'a',
            c: 'c',
          }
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
          export { data } from 'module' with {
            ccc: 'ccc',
            bb: 'bb',
            a: 'a',
          }
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            bb: 'bb',
            ccc: 'ccc',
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
            export { data } from 'module' with {
              a: 'a',
              bb: 'bb',
              ccc: 'ccc',
            }
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          export { data } from 'module' with {
            a: 'a',
            bb: 'bb',
            ccc: 'ccc',
          }
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('sorts attributes with eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            a: 'a', // eslint-disable-line
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            a: 'a', // eslint-disable-line
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles block eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            /* eslint-disable-next-line */
            a: 'a',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            /* eslint-disable-next-line */
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('sorts attributes around eslint-disable/enable block', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            d: 'd',
            /* eslint-disable */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable */
            e: 'e',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            d: 'd',
            e: 'e',
            /* eslint-disable */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable */
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            // eslint-disable-next-line rule-to-test/sort-export-attributes
            a: 'a',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            // eslint-disable-next-line rule-to-test/sort-export-attributes
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            a: 'a', // eslint-disable-line rule-to-test/sort-export-attributes
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            a: 'a', // eslint-disable-line rule-to-test/sort-export-attributes
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('sorts attributes around rule-specific eslint-disable/enable block', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            d: 'd',
            /* eslint-disable rule-to-test/sort-export-attributes */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable */
            e: 'e',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            d: 'd',
            e: 'e',
            /* eslint-disable rule-to-test/sort-export-attributes */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable */
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            // eslint-disable-next-line rule-to-test/sort-export-attributes -- Pinned.
            a: 'a',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            // eslint-disable-next-line rule-to-test/sort-export-attributes -- Pinned.
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          export { data } from 'module' with {
            b: 'b',
            c: 'c',
            a: 'a', // eslint-disable-line -- Pinned.
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            c: 'c',
            b: 'b',
            a: 'a', // eslint-disable-line -- Pinned.
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          export { data } from 'module' with {
            a: 'a',
            d: 'd',
            /* eslint-disable rule-to-test/sort-export-attributes -- Pinned. */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-export-attributes -- Done. */
            e: 'e',
          }
        `,
        code: dedent`
          export { data } from 'module' with {
            d: 'd',
            e: 'e',
            /* eslint-disable rule-to-test/sort-export-attributes -- Pinned. */
            c: 'c',
            b: 'b',
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-export-attributes -- Done. */
            a: 'a',
          }
        `,
        errors: [
          {
            messageId: 'unexpectedExportAttributesOrder',
            data: { right: 'a', left: 'b' },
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
                messageId: 'unexpectedExportAttributesOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              export { data } from 'module' with {
                a: 'a',
                b: 'b'
              }
            `,
            code: dedent`
              export { data } from 'module' with {
                b: 'b',
                a: 'a'
              }
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              export { data } from 'module' with {
                a: 'a',
                b: 'b'
              }
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
