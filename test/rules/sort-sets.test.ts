import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import { Alphabet } from '../../utils/alphabet'
import rule from '../../rules/sort-sets'

describe('sort-sets', () => {
  let { invalid, valid } = createRuleTester({
    parser: typescriptParser,
    name: 'sort-sets',
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('ignores invalid set expressions', async () => {
      await valid({
        code: dedent`
          new Set[0]([
            b,
            a,
          ])
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          new NotASet([
            b,
            a,
          ])
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          new Set()
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          new Set(new NotAnArray(
            b,
            a,
          ))
        `,
        options: [options],
      })
    })

    it('ignores arrays that are not the first Set argument', async () => {
      await valid({
        code: dedent`
          new Set(
            foo,
            [
              b,
              a,
            ],
          )
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          new Set(
            foo,
            new Array(
              b,
              a,
            ),
          )
        `,
        options: [options],
      })
    })

    it('preserves set structure when fixing sort order', async () => {
      await valid({
        code: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
            'e',
            ...other,
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
            'e',
            ...other,
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'c',
            'b',
            'd',
            'e',
            ...other,
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('does not sort spread elements', async () => {
      await valid({
        code: dedent`
          new Set([
            ...aaa,
            ...ccc,
            ...bbbb,
          ])
        `,
        options: [options],
      })
    })

    it('treats spread elements as partition boundaries', async () => {
      await valid({
        code: dedent`
          new Set([
            'a',
            'b',
            ...spread1,
            'd',
            'e',
            ...spread2,
            'g',
            'h',
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            'b',
            ...spread,
            'c',
            'd',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a',
            ...spread,
            'c',
            'd',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [options],
      })
    })

    it('does not reorder spread operators to preserve Set iteration order', async () => {
      await valid({
        code: dedent`
          const l = [1, 3]
          const k = [2, 4]
          const list = [...new Set([...l, ...k])]
        `,
        options: [options],
      })
    })

    it('handles sets with empty slots correctly', async () => {
      await valid({
        code: dedent`
          new Set(['a', 'b', 'c',, 'd'])
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set(['a', 'b', 'c',, 'd'])
        `,
        code: dedent`
          new Set(['b', 'a', 'c',, 'd'])
        `,
        options: [options],
      })
    })

    it('sorts elements in Set with Array constructor', async () => {
      await valid({
        code: dedent`
          new Set(new Array(
            'a',
            'b',
            'c',
            'd',
          ))
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          new Set(new Array(
            'a',
            'b',
            'c',
            'd',
          ))
        `,
        code: dedent`
          new Set(new Array(
            'a',
            'c',
            'b',
            'd',
          ))
        `,
        options: [options],
      })
    })

    it('sorts elements within newline-separated groups independently', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'd' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'e' },
          },
        ],
        output: dedent`
          new Set([
            'a',
            'd',

            'c',

            'b',
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'a',

            'c',

            'e',
            'b',
          ])
        `,
        options: partitionOptions,
      })
    })

    it('treats each newline-separated section as independent partition', async () => {
      let partitionWithGroupOptions = [
        {
          ...options,
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'top',
            },
          ],
          groups: ['top', 'unknown'],
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top2',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top1',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'c',

            'top1',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top2',

            'a',
            'top1',
          ])
        `,
        options: partitionWithGroupOptions,
      })
    })

    it('preserves comments with their associated nodes', async () => {
      await invalid({
        output: dedent`
          new Set([
            // Ignore this comment

            // A4
            // A3
            /*
             * A2
             */
            // A1
            'a',

            /**
             * Ignore this comment as well
             */

            // B1
            'b'
          ])
        `,
        code: dedent`
          new Set([
            // Ignore this comment

            // B1
            'b',

            /**
             * Ignore this comment as well
             */

            // A4
            // A3
            /*
             * A2
             */
            // A1
            'a'
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'a', left: 'b' } },
        ],
        options: [options],
      })
    })

    it('moves comments before an element on the same line', async () => {
      await invalid({
        output: dedent`
          new Set([
            /* a */ 'a',
            /* b */ 'b'
          ])
        `,
        code: dedent`
          new Set([
            /* b */ 'b',
            /* a */ 'a'
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'a', left: 'b' } },
        ],
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByComment: '^Part',
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            // Part: A
            // Not partition comment
            'bbb',
            'cc',
            'd',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            // Not partition comment
            'fff',
            'gg',
          ])
        `,
        code: dedent`
          new Set([
            // Part: A
            'cc',
            'd',
            // Not partition comment
            'bbb',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            'gg',
            // Not partition comment
            'fff',
          ])
        `,
        errors: [
          {
            data: { right: 'bbb', left: 'd' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'fff', left: 'gg' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: partitionOptions,
      })
    })

    it('keeps partition comments in place next to other comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'c',
            // Comment A
            // Part: A
            'a',
            /** Comment B */
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'c',
            // Comment A
            // Part: A
            /** Comment B */
            'b',
            'a'
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'a', left: 'b' } },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          new Set([
            // Comment
            'bb',
            // Other comment
            'a',
          ])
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
      let multiplePatternOptions = [
        {
          ...options,
          partitionByComment: ['Partition Comment', 'Part:', 'Other'],
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'bb',
            'c',
            /* Other */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'c',
            'bb',
            /* Other */
            'e',
          ])
        `,
        errors: [
          {
            data: { right: 'bb', left: 'c' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: multiplePatternOptions,
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'e',
            'f',
            // I am a partition comment because I don't have f o o
            'a',
            'b',
          ])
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
        output: dedent`
          new Set([
            /* Comment */
            'a',
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            /* Comment */
            'a'
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'a', left: 'b' } },
        ],
        options: [{ ...options, partitionByComment: { line: true } }],
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            // Comment
            'a'
          ])
        `,
        options: [{ ...options, partitionByComment: { line: true } }],
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        code: dedent`
          new Set([
            'c',
            // b
            'b',
            // a
            'a'
          ])
        `,
        options: [{ ...options, partitionByComment: { line: ['a', 'b'] } }],
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            // I am a partition comment because I don't have f o o
            'a'
          ])
        `,
        options: [
          { ...options, partitionByComment: { line: ['^(?!.*foo).*$'] } },
        ],
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      let blockCommentsOnlyOptions = [
        {
          ...options,
          partitionByComment: {
            block: true,
          },
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            // Comment
            'a',
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            // Comment
            'a'
          ])
        `,
        options: blockCommentsOnlyOptions,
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
          new Set([
            'b',
            /* Comment */
            'a'
          ])
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          new Set([
            'c',
            /* b */
            'b',
            /* a */
            'a'
          ])
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            /* I am a partition comment because I don't have f o o */
            'a'
          ])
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

    it('ignores special characters at start when trimming', async () => {
      await valid({
        code: dedent`
          new Set([
            '$a',
            'b',
            '$c',
          ])
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('ignores special characters completely when removing', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          new Set([
            'ab',
            'a$c',
          ])
        `,
      })
    })

    it('sorts elements according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          new Set([
            '你好',
            '世界',
            'a',
            'A',
            'b',
            'B',
          ])
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts single-line sets correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            a, b
          ])
        `,
        code: dedent`
          new Set([
            b, a
          ])
        `,
        options: [options],
      })
    })

    it('handles trailing commas in single-line sets', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            a, b,
          ])
        `,
        code: dedent`
          new Set([
            b, a,
          ])
        `,
        options: [options],
      })
    })

    it('allows overriding options in groups', async () => {
      await invalid({
        options: [
          {
            ...options,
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
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          new Set([
            'b',

            'a',
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'b',
          ])
        `,
      })
    })

    it('enforces custom group ordering', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^top',
                groupName: 'top',
              },
            ],
            groups: ['top', 'literal'],
          },
        ],
        errors: [
          {
            data: {
              leftGroup: 'literal',
              rightGroup: 'top',
              right: 'top1',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'a',
            'c'
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top1',
            'a'
          ])
        `,
      })
    })

    it('applies custom groups based on element selectors', async () => {
      let customGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'topElements',
            },
          ],
          groups: ['topElements', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'topElements',
              leftGroup: 'unknown',
              right: 'top1',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'b',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'top1',
          ])
        `,
        options: customGroupOptions,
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
        let customGroupOptions = [
          {
            customGroups: [
              {
                groupName: 'literalsStartingWithHello',
                selector: 'literal',
                elementNamePattern,
              },
            ],
            groups: ['literalsStartingWithHello', 'unknown'],
          },
        ]

        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'literalsStartingWithHello',
                right: 'helloLiteral',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedSetsGroupOrder',
            },
          ],
          output: dedent`
            new Set([
              'helloLiteral',
              'a',
              'b',
            ])
          `,
          code: dedent`
            new Set([
              'a',
              'b',
              'helloLiteral',
            ])
          `,
          options: customGroupOptions,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      let customSortOptions = [
        {
          customGroups: [
            {
              groupName: 'reversedLiteralsByLineLength',
              selector: 'literal',
              type: 'line-length',
              order: 'desc',
            },
          ],
          groups: ['reversedLiteralsByLineLength', 'unknown'],
          type: 'alphabetical',
          order: 'asc',
        },
      ]

      await invalid({
        errors: [
          {
            data: { right: 'bb', left: 'a' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'ccc', left: 'bb' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'dddd',
            'ccc',
            'bb',
            'a',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bb',
            'ccc',
            'dddd',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        options: customSortOptions,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
      let fallbackSortOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'fooBar',
            'fooZar',
          ])
        `,
        code: dedent`
          new Set([
            'fooZar',
            'fooBar',
          ])
        `,
        options: fallbackSortOptions,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      let unsortedGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'unsortedTop',
              type: 'unsorted',
            },
          ],
          groups: ['unsortedTop', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unsortedTop',
              leftGroup: 'unknown',
              right: 'top3',
              left: 'm',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'top3',
            'm',
          ])
        `,
        code: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'm',
            'top3',
          ])
        `,
        options: unsortedGroupOptions,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
      let anyOfOptions = [
        {
          customGroups: [
            {
              anyOf: [
                {
                  elementNamePattern: 'foo',
                },
                {
                  elementNamePattern: 'Foo',
                },
              ],
              groupName: 'elementsIncludingFoo',
            },
          ],
          groups: ['elementsIncludingFoo', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'bFoo',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'bFoo',
            'cFoo',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bFoo',
            'cFoo',
          ])
        `,
        options: anyOfOptions,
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
          new Set([
            'iHaveFooInMyName',
            'meTooIHaveFoo',
            'a',
            'b',
          ])
        `,
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        ['string pattern', 'foo'],
        ['array of patterns', ['noMatch', 'foo']],
        ['case-insensitive regex', { pattern: 'FOO', flags: 'i' }],
        ['regex in array', ['noMatch', { pattern: 'foo', flags: 'i' }]],
      ])(
        'applies configuration when all names match pattern - %s',
        async (_, allNamesMatchPattern) => {
          let conditionalOptions = [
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
          ]

          await invalid({
            errors: [
              {
                data: {
                  rightGroup: 'g',
                  leftGroup: 'b',
                  right: 'g',
                  left: 'b',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
            ],
            output: dedent`
              new Set([
                'r',
                'g',
                'b',
              ])
            `,
            code: dedent`
              new Set([
                'b',
                'g',
                'r',
              ])
            `,
            options: conditionalOptions,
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
                matchesAstSelector: 'VariableDeclarator',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            const array = new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            const array = new Set([
              b,
              a,
            ])
          `,
        })
      })

      it('applies config when selector matches the sorted node type', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            Set([
              b,
              a,
            ])
          `,
        })

        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            [
              b,
              a,
            ].includes(value)
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ArrayExpression',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              b,
              a,
            ])
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              b,
              a,
            ])
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            new Set([
              b,
              a,
            ])
          `,
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
        })
      })

      it('applies first matching option when selectors overlap', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ArrayExpression',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            new Set([
              b,
              a,
            ])
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'ArrayExpression',
              },
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > ArrayExpression',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              b,
              a,
            ])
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
                matchesAstSelector: 'ArrayExpression',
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
              messageId: 'unexpectedSetsOrder',
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              b,
              a,
            ])
          `,
        })
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      let newlinesOptions = [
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
      ]

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          new Set([
            'a',


           'y',
          'z',

              'b'
          ])
        `,
        output: dedent`
          new Set([
            'a',
           'b',
          'y',
              'z'
          ])
        `,
        options: newlinesOptions,
      })
    })

    it('removes newlines inside groups when newlinesInside is 0', async () => {
      let newlinesOptions = [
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
      ]

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'z' },
          },
        ],
        output: dedent`
          new Set([
            'a',


           'b',
          'y',
              'z'
          ])
        `,
        code: dedent`
          new Set([
            'a',


           'y',
          'z',

              'b'
          ])
        `,
        options: newlinesOptions,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'a',
            /* docs

             * more
             */
            'b'
          ])
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          new Set([
            /* docs

             * more
             */
            'a',
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            /* docs

             * more
             */
            'a'
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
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
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          new Set([
            'a', /* docs
             * more
             */

            'b'
          ])
        `,
        code: dedent`
          new Set([
            'a', /* docs
             * more
             */
            'b'
          ])
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            /* docs

             * more
             */
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'a',
            /* docs

             * more
             */

            'b'
          ])
        `,
        errors: [
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        options: [{ ...options, newlinesInside: 0 }],
      })
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      let newlinesOptions = [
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
      ]

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          new Set([
            'a',


           'y',
          'z',

              'b'
          ])
        `,
        output: dedent`
          new Set([
            'a',
           'b',
          'y',

              'z'
          ])
        `,
        options: newlinesOptions,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
      let inlineNewlineOptions = [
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
            {
              elementNamePattern: 'c',
              groupName: 'c',
            },
            {
              elementNamePattern: 'd',
              groupName: 'd',
            },
            {
              elementNamePattern: 'e',
              groupName: 'e',
            },
          ],
          groups: [
            'a',
            {
              newlinesBetween: 1,
            },
            'b',
            {
              newlinesBetween: 1,
            },
            'c',
            {
              newlinesBetween: 0,
            },
            'd',
            {
              newlinesBetween: 'ignore',
            },
            'e',
          ],
          newlinesBetween: 1,
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'a',

            'b',

            'c',
            'd',


            'e'
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'b',


            'c',

            'd',


            'e'
          ])
        `,
        options: inlineNewlineOptions,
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
        let mixedNewlineOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'missedSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,


              b,
            ])
          `,
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: mixedNewlineOptions,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
        let noNewlineBetweenGroupsOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: noNewlineBetweenGroupsOptions,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
        let ignoreNewlineOptions = [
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
        ]

        await valid({
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })

        await valid({
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      let commentOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'a', // Comment after

            'b',
            'c'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a', // Comment after

            'c'
          ])
        `,
        options: commentOptions,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            'a', /* a */
            'b' /* b */ ])
        `,
        code: dedent`
          new Set([
            'b', /* b */
            'a' /* a */ ])
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            'a',
            'b' // b
           ])
        `,
        code: dedent`
          new Set([
            'b', // b
            'a' ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'a', // a
            'b', // b
            'c' // c
          ])
        `,
        code: dedent`
          new Set([
            'a', // a
            'c', // c
            'b' // b
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'b', left: 'c' } },
        ],
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        output: dedent`
          new Set([
            'a', /* comment
             */
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b', /* comment
             */
            'a'
          ])
        `,
        errors: [
          { messageId: 'unexpectedSetsOrder', data: { right: 'a', left: 'b' } },
        ],
        options: [options],
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      let partitionOptions = [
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
      ]

      await invalid({
        output: dedent`
          new Set([
            'a',

            // Partition comment

            'b',
            'c',
          ])
        `,
        code: dedent`
          new Set([
            'a',

            // Partition comment

            'c',
            'b',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: partitionOptions,
      })
    })
  })

  describe('natural', () => {
    let options = {
      type: 'natural',
      order: 'asc',
    } as const

    it('preserves set structure when fixing sort order', async () => {
      await valid({
        code: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
            'e',
            ...other,
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
            'e',
            ...other,
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'c',
            'b',
            'd',
            'e',
            ...other,
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('does not sort spread elements', async () => {
      await valid({
        code: dedent`
          new Set([
            ...aaa,
            ...ccc,
            ...bbbb,
          ])
        `,
        options: [options],
      })
    })

    it('treats spread elements as partition boundaries', async () => {
      await valid({
        code: dedent`
          new Set([
            'a',
            'b',
            ...spread1,
            'd',
            'e',
            ...spread2,
            'g',
            'h',
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            'b',
            ...spread,
            'c',
            'd',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a',
            ...spread,
            'c',
            'd',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [options],
      })
    })

    it('handles sets with empty slots correctly', async () => {
      await valid({
        code: dedent`
          new Set(['a', 'b', 'c',, 'd'])
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set(['a', 'b', 'c',, 'd'])
        `,
        code: dedent`
          new Set(['b', 'a', 'c',, 'd'])
        `,
        options: [options],
      })
    })

    it('sorts elements in Set with Array constructor', async () => {
      await valid({
        code: dedent`
          new Set(new Array(
            'a',
            'b',
            'c',
            'd',
          ))
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          new Set(new Array(
            'a',
            'b',
            'c',
            'd',
          ))
        `,
        code: dedent`
          new Set(new Array(
            'a',
            'c',
            'b',
            'd',
          ))
        `,
        options: [options],
      })
    })

    it('sorts elements within newline-separated groups independently', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'd' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'e' },
          },
        ],
        output: dedent`
          new Set([
            'a',
            'd',

            'c',

            'b',
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'a',

            'c',

            'e',
            'b',
          ])
        `,
        options: partitionOptions,
      })
    })

    it('treats each newline-separated section as independent partition', async () => {
      let partitionWithGroupOptions = [
        {
          ...options,
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'top',
            },
          ],
          groups: ['top', 'unknown'],
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top2',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top1',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'c',

            'top1',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top2',

            'a',
            'top1',
          ])
        `,
        options: partitionWithGroupOptions,
      })
    })

    it('creates partitions based on matching comments', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByComment: '^Part',
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            // Part: A
            // Not partition comment
            'bbb',
            'cc',
            'd',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            // Not partition comment
            'fff',
            'gg',
          ])
        `,
        code: dedent`
          new Set([
            // Part: A
            'cc',
            'd',
            // Not partition comment
            'bbb',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            'gg',
            // Not partition comment
            'fff',
          ])
        `,
        errors: [
          {
            data: { right: 'bbb', left: 'd' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'fff', left: 'gg' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: partitionOptions,
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          new Set([
            // Comment
            'bb',
            // Other comment
            'a',
          ])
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
      let multiplePatternOptions = [
        {
          ...options,
          partitionByComment: ['Partition Comment', 'Part:', 'Other'],
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'bb',
            'c',
            /* Other */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'c',
            'bb',
            /* Other */
            'e',
          ])
        `,
        errors: [
          {
            data: { right: 'bb', left: 'c' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: multiplePatternOptions,
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'e',
            'f',
            // I am a partition comment because I don't have f o o
            'a',
            'b',
          ])
        `,
        options: [
          {
            ...options,
            partitionByComment: ['^(?!.*foo).*$'],
          },
        ],
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      let blockCommentsOnlyOptions = [
        {
          ...options,
          partitionByComment: {
            block: true,
          },
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            // Comment
            'a',
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            // Comment
            'a'
          ])
        `,
        options: blockCommentsOnlyOptions,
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
          new Set([
            'b',
            /* Comment */
            'a'
          ])
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          new Set([
            'c',
            /* b */
            'b',
            /* a */
            'a'
          ])
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            /* I am a partition comment because I don't have f o o */
            'a'
          ])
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

    it('ignores special characters at start when trimming', async () => {
      await valid({
        code: dedent`
          new Set([
            '$a',
            'b',
            '$c',
          ])
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('ignores special characters completely when removing', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          new Set([
            'ab',
            'a$c',
          ])
        `,
      })
    })

    it('sorts elements according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          new Set([
            '你好',
            '世界',
            'a',
            'A',
            'b',
            'B',
          ])
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts single-line sets correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            a, b
          ])
        `,
        code: dedent`
          new Set([
            b, a
          ])
        `,
        options: [options],
      })
    })

    it('handles trailing commas in single-line sets', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            a, b,
          ])
        `,
        code: dedent`
          new Set([
            b, a,
          ])
        `,
        options: [options],
      })
    })

    it('enforces custom group ordering', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^top',
                groupName: 'top',
              },
            ],
            groups: ['top', 'literal'],
          },
        ],
        errors: [
          {
            data: {
              leftGroup: 'literal',
              rightGroup: 'top',
              right: 'top1',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'a',
            'c'
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top1',
            'a'
          ])
        `,
      })
    })

    it('applies custom groups based on element selectors', async () => {
      let customGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'topElements',
            },
          ],
          groups: ['topElements', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'topElements',
              leftGroup: 'unknown',
              right: 'top1',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'b',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'top1',
          ])
        `,
        options: customGroupOptions,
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
        let customGroupOptions = [
          {
            customGroups: [
              {
                groupName: 'literalsStartingWithHello',
                selector: 'literal',
                elementNamePattern,
              },
            ],
            groups: ['literalsStartingWithHello', 'unknown'],
          },
        ]

        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'literalsStartingWithHello',
                right: 'helloLiteral',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedSetsGroupOrder',
            },
          ],
          output: dedent`
            new Set([
              'helloLiteral',
              'a',
              'b',
            ])
          `,
          code: dedent`
            new Set([
              'a',
              'b',
              'helloLiteral',
            ])
          `,
          options: customGroupOptions,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      let customSortOptions = [
        {
          customGroups: [
            {
              groupName: 'reversedLiteralsByLineLength',
              selector: 'literal',
              type: 'line-length',
              order: 'desc',
            },
          ],
          groups: ['reversedLiteralsByLineLength', 'unknown'],
          type: 'alphabetical',
          order: 'asc',
        },
      ]

      await invalid({
        errors: [
          {
            data: { right: 'bb', left: 'a' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'ccc', left: 'bb' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'dddd',
            'ccc',
            'bb',
            'a',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bb',
            'ccc',
            'dddd',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        options: customSortOptions,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
      let fallbackSortOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'fooBar',
            'fooZar',
          ])
        `,
        code: dedent`
          new Set([
            'fooZar',
            'fooBar',
          ])
        `,
        options: fallbackSortOptions,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      let unsortedGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'unsortedTop',
              type: 'unsorted',
            },
          ],
          groups: ['unsortedTop', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unsortedTop',
              leftGroup: 'unknown',
              right: 'top3',
              left: 'm',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'top3',
            'm',
          ])
        `,
        code: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'm',
            'top3',
          ])
        `,
        options: unsortedGroupOptions,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
      let anyOfOptions = [
        {
          customGroups: [
            {
              anyOf: [
                {
                  elementNamePattern: 'foo',
                },
                {
                  elementNamePattern: 'Foo',
                },
              ],
              groupName: 'elementsIncludingFoo',
            },
          ],
          groups: ['elementsIncludingFoo', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'bFoo',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'bFoo',
            'cFoo',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bFoo',
            'cFoo',
          ])
        `,
        options: anyOfOptions,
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
          new Set([
            'iHaveFooInMyName',
            'meTooIHaveFoo',
            'a',
            'b',
          ])
        `,
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        ['string pattern', 'foo'],
        ['array of patterns', ['noMatch', 'foo']],
        ['case-insensitive regex', { pattern: 'FOO', flags: 'i' }],
        ['regex in array', ['noMatch', { pattern: 'foo', flags: 'i' }]],
      ])(
        'applies configuration when all names match pattern - %s',
        async (_, allNamesMatchPattern) => {
          let conditionalOptions = [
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
          ]

          await invalid({
            errors: [
              {
                data: {
                  rightGroup: 'g',
                  leftGroup: 'b',
                  right: 'g',
                  left: 'b',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
            ],
            output: dedent`
              new Set([
                'r',
                'g',
                'b',
              ])
            `,
            code: dedent`
              new Set([
                'b',
                'g',
                'r',
              ])
            `,
            options: conditionalOptions,
          })
        },
      )
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      let newlinesOptions = [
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
      ]

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          new Set([
            'a',


           'y',
          'z',

              'b'
          ])
        `,
        output: dedent`
          new Set([
            'a',
           'b',
          'y',

              'z'
          ])
        `,
        options: newlinesOptions,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
      let inlineNewlineOptions = [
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
            {
              elementNamePattern: 'c',
              groupName: 'c',
            },
            {
              elementNamePattern: 'd',
              groupName: 'd',
            },
            {
              elementNamePattern: 'e',
              groupName: 'e',
            },
          ],
          groups: [
            'a',
            {
              newlinesBetween: 1,
            },
            'b',
            {
              newlinesBetween: 1,
            },
            'c',
            {
              newlinesBetween: 0,
            },
            'd',
            {
              newlinesBetween: 'ignore',
            },
            'e',
          ],
          newlinesBetween: 1,
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'a',

            'b',

            'c',
            'd',


            'e'
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'b',


            'c',

            'd',


            'e'
          ])
        `,
        options: inlineNewlineOptions,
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
        let mixedNewlineOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'missedSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,


              b,
            ])
          `,
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: mixedNewlineOptions,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
        let noNewlineBetweenGroupsOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: noNewlineBetweenGroupsOptions,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
        let ignoreNewlineOptions = [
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
        ]

        await valid({
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })

        await valid({
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      let commentOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'a', // Comment after

            'b',
            'c'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a', // Comment after

            'c'
          ])
        `,
        options: commentOptions,
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      let partitionOptions = [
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
      ]

      await invalid({
        output: dedent`
          new Set([
            'a',

            // Partition comment

            'b',
            'c',
          ])
        `,
        code: dedent`
          new Set([
            'a',

            // Partition comment

            'c',
            'b',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: partitionOptions,
      })
    })
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it('preserves set structure when fixing sort order', async () => {
      await valid({
        code: dedent`
          new Set([
            'aaaaa',
            'bbbb',
            'ccc',
            'dd',
            'e',
            ...other,
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'aaaaa',
            'bbbb',
            'ccc',
            'dd',
            'e',
            ...other,
          ])
        `,
        code: dedent`
          new Set([
            'aaaaa',
            'ccc',
            'bbbb',
            'dd',
            'e',
            ...other,
          ])
        `,
        errors: [
          {
            data: { right: 'bbbb', left: 'ccc' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: [options],
      })
    })

    it('does not sort spread elements', async () => {
      await valid({
        code: dedent`
          new Set([
            ...aaa,
            ...c,
            ...bb,
          ])
        `,
        options: [options],
      })
    })

    it('treats spread elements as partition boundaries', async () => {
      await valid({
        code: dedent`
          new Set([
            'aa',
            'b',
            ...spread1,
            'dd',
            'e',
            ...spread2,
            'gg',
            'h',
          ])
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set([
            'aa',
            'b',
            ...spread,
            'cc',
            'd',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'aa',
            ...spread,
            'cc',
            'd',
          ])
        `,
        errors: [
          {
            data: { right: 'aa', left: 'b' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: [options],
      })
    })

    it('handles sets with empty slots correctly', async () => {
      await valid({
        code: dedent`
          new Set(['aaaa', 'bbb', 'cc',, 'd'])
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: 'aaaa', left: 'bbb' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set(['aaaa', 'bbb', 'cc',, 'd'])
        `,
        code: dedent`
          new Set(['bbb', 'aaaa', 'cc',, 'd'])
        `,
        options: [options],
      })
    })

    it('sorts elements in Set with Array constructor', async () => {
      await valid({
        code: dedent`
          new Set(new Array(
            'aaaa',
            'bbb',
            'cc',
            'd',
          ))
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          new Set(new Array(
            'aaaa',
            'bbb',
            'cc',
            'd',
          ))
        `,
        code: dedent`
          new Set(new Array(
            'aaaa',
            'cc',
            'bbb',
            'd',
          ))
        `,
        errors: [
          {
            data: { right: 'bbb', left: 'cc' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: [options],
      })
    })

    it('sorts elements within newline-separated groups independently', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            data: { right: 'aaaaa', left: 'dd' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'bbbb', left: 'e' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'aaaaa',
            'dd',

            'ccc',

            'bbbb',
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'dd',
            'aaaaa',

            'ccc',

            'e',
            'bbbb',
          ])
        `,
        options: partitionOptions,
      })
    })

    it('treats each newline-separated section as independent partition', async () => {
      let partitionWithGroupOptions = [
        {
          ...options,
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'top',
            },
          ],
          groups: ['top', 'unknown'],
          partitionByNewLine: true,
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top2',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
          {
            data: {
              leftGroup: 'unknown',
              rightGroup: 'top',
              right: 'top1',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'c',

            'top1',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top2',

            'a',
            'top1',
          ])
        `,
        options: partitionWithGroupOptions,
      })
    })

    it('creates partitions based on matching comments', async () => {
      let partitionOptions = [
        {
          ...options,
          partitionByComment: '^Part',
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            // Part: A
            // Not partition comment
            'bbb',
            'cc',
            'd',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            // Not partition comment
            'fff',
            'gg',
          ])
        `,
        code: dedent`
          new Set([
            // Part: A
            'cc',
            'd',
            // Not partition comment
            'bbb',
            // Part: B
            'aaaa',
            'e',
            // Part: C
            'gg',
            // Not partition comment
            'fff',
          ])
        `,
        errors: [
          {
            data: { right: 'bbb', left: 'd' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'fff', left: 'gg' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: partitionOptions,
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          new Set([
            // Comment
            'bb',
            // Other comment
            'a',
          ])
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
      let multiplePatternOptions = [
        {
          ...options,
          partitionByComment: ['Partition Comment', 'Part:', 'Other'],
        },
      ]

      await invalid({
        output: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'bb',
            'c',
            /* Other */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            /* Partition Comment */
            // Part: A
            'd',
            // Part: B
            'aaa',
            'c',
            'bb',
            /* Other */
            'e',
          ])
        `,
        errors: [
          {
            data: { right: 'bb', left: 'c' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: multiplePatternOptions,
      })
    })

    it('supports regex patterns for partition comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'e',
            'f',
            // I am a partition comment because I don't have f o o
            'a',
            'b',
          ])
        `,
        options: [
          {
            ...options,
            partitionByComment: ['^(?!.*foo).*$'],
          },
        ],
      })
    })

    it('ignores line comments when block comments are specified', async () => {
      let blockCommentsOnlyOptions = [
        {
          ...options,
          partitionByComment: {
            block: true,
          },
        },
      ]

      await invalid({
        errors: [
          {
            data: { right: 'aa', left: 'b' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            // Comment
            'aa',
            'b'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            // Comment
            'aa'
          ])
        `,
        options: blockCommentsOnlyOptions,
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
          new Set([
            'b',
            /* Comment */
            'a'
          ])
        `,
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              block: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          new Set([
            'c',
            /* b */
            'b',
            /* a */
            'a'
          ])
        `,
      })
    })

    it('supports regex patterns for block comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            /* I am a partition comment because I don't have f o o */
            'a'
          ])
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

    it('ignores special characters at start when trimming', async () => {
      await valid({
        code: dedent`
          new Set([
            '$a',
            'bb',
            '$c',
          ])
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('ignores special characters completely when removing', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          new Set([
            'abc',
            'a$c',
          ])
        `,
      })
    })

    it('sorts elements according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          new Set([
            '你好',
            '世界',
            'a',
            'A',
            'b',
            'B',
          ])
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts single-line sets correctly', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'aa', left: 'b' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            aa, b
          ])
        `,
        code: dedent`
          new Set([
            b, aa
          ])
        `,
        options: [options],
      })
    })

    it('handles trailing commas in single-line sets', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'aa', left: 'b' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            aa, b,
          ])
        `,
        code: dedent`
          new Set([
            b, aa,
          ])
        `,
        options: [options],
      })
    })

    it('enforces custom group ordering', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^top',
                groupName: 'top',
              },
            ],
            groups: ['top', 'literal'],
          },
        ],
        errors: [
          {
            data: {
              leftGroup: 'literal',
              rightGroup: 'top',
              right: 'top1',
              left: 'c',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'c',
            'a'
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'top1',
            'a'
          ])
        `,
      })
    })

    it('applies custom groups based on element selectors', async () => {
      let customGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'topElements',
            },
          ],
          groups: ['topElements', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'topElements',
              leftGroup: 'unknown',
              right: 'top1',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top1',
            'b',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'top1',
          ])
        `,
        options: customGroupOptions,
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
        let customGroupOptions = [
          {
            customGroups: [
              {
                groupName: 'literalsStartingWithHello',
                selector: 'literal',
                elementNamePattern,
              },
            ],
            groups: ['literalsStartingWithHello', 'unknown'],
          },
        ]

        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'literalsStartingWithHello',
                right: 'helloLiteral',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedSetsGroupOrder',
            },
          ],
          output: dedent`
            new Set([
              'helloLiteral',
              'a',
              'b',
            ])
          `,
          code: dedent`
            new Set([
              'a',
              'b',
              'helloLiteral',
            ])
          `,
          options: customGroupOptions,
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      let customSortOptions = [
        {
          customGroups: [
            {
              groupName: 'reversedLiteralsByLineLength',
              selector: 'literal',
              type: 'line-length',
              order: 'desc',
            },
          ],
          groups: ['reversedLiteralsByLineLength', 'unknown'],
          type: 'alphabetical',
          order: 'asc',
        },
      ]

      await invalid({
        errors: [
          {
            data: { right: 'bb', left: 'a' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'ccc', left: 'bb' },
            messageId: 'unexpectedSetsOrder',
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'dddd',
            'ccc',
            'bb',
            'a',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bb',
            'ccc',
            'dddd',
            ...m,
            'eee',
            'ff',
            'g',
            ...o,
            ...p,
          ])
        `,
        options: customSortOptions,
      })
    })

    it('applies fallback sort when primary sort results in tie', async () => {
      let fallbackSortOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        output: dedent`
          new Set([
            'fooBar',
            'fooZar',
          ])
        `,
        code: dedent`
          new Set([
            'fooZar',
            'fooBar',
          ])
        `,
        options: fallbackSortOptions,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      let unsortedGroupOptions = [
        {
          customGroups: [
            {
              elementNamePattern: '^top',
              groupName: 'unsortedTop',
              type: 'unsorted',
            },
          ],
          groups: ['unsortedTop', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unsortedTop',
              leftGroup: 'unknown',
              right: 'top3',
              left: 'm',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'top3',
            'm',
          ])
        `,
        code: dedent`
          new Set([
            'top2',
            'top1',
            'top4',
            'top5',
            'm',
            'top3',
          ])
        `,
        options: unsortedGroupOptions,
      })
    })

    it('combines multiple selectors with anyOf', async () => {
      let anyOfOptions = [
        {
          customGroups: [
            {
              anyOf: [
                {
                  elementNamePattern: 'foo',
                },
                {
                  elementNamePattern: 'Foo',
                },
              ],
              groupName: 'elementsIncludingFoo',
            },
          ],
          groups: ['elementsIncludingFoo', 'unknown'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'elementsIncludingFoo',
              leftGroup: 'unknown',
              right: 'bFoo',
              left: 'a',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'bFoo',
            'cFoo',
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'bFoo',
            'cFoo',
          ])
        `,
        options: anyOfOptions,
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
          new Set([
            'iHaveFooInMyName',
            'meTooIHaveFoo',
            'a',
            'b',
          ])
        `,
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        ['string pattern', 'foo'],
        ['array of patterns', ['noMatch', 'foo']],
        ['case-insensitive regex', { pattern: 'FOO', flags: 'i' }],
        ['regex in array', ['noMatch', { pattern: 'foo', flags: 'i' }]],
      ])(
        'applies configuration when all names match pattern - %s',
        async (_, allNamesMatchPattern) => {
          let conditionalOptions = [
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
          ]

          await invalid({
            errors: [
              {
                data: {
                  rightGroup: 'g',
                  leftGroup: 'b',
                  right: 'g',
                  left: 'b',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedSetsGroupOrder',
              },
            ],
            output: dedent`
              new Set([
                'r',
                'g',
                'b',
              ])
            `,
            code: dedent`
              new Set([
                'b',
                'g',
                'r',
              ])
            `,
            options: conditionalOptions,
          })
        },
      )
    })

    it('removes newlines between groups when newlinesBetween is 0', async () => {
      let newlinesOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: {
              left: 'aaaa',
              right: 'yy',
            },
            messageId: 'extraSpacingBetweenSetsMembers',
          },
          {
            data: { right: 'bbb', left: 'z' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        code: dedent`
          new Set([
            'aaaa',


           'yy',
          'z',

              'bbb'
          ])
        `,
        output: dedent`
          new Set([
            'aaaa',
           'bbb',
          'yy',

              'z'
          ])
        `,
        options: newlinesOptions,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
      let inlineNewlineOptions = [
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
            {
              elementNamePattern: 'c',
              groupName: 'c',
            },
            {
              elementNamePattern: 'd',
              groupName: 'd',
            },
            {
              elementNamePattern: 'e',
              groupName: 'e',
            },
          ],
          groups: [
            'a',
            {
              newlinesBetween: 1,
            },
            'b',
            {
              newlinesBetween: 1,
            },
            'c',
            {
              newlinesBetween: 0,
            },
            'd',
            {
              newlinesBetween: 'ignore',
            },
            'e',
          ],
          newlinesBetween: 1,
        },
      ]

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenSetsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'a',

            'b',

            'c',
            'd',


            'e'
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'b',


            'c',

            'd',


            'e'
          ])
        `,
        options: inlineNewlineOptions,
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
        let mixedNewlineOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'missedSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,


              b,
            ])
          `,
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: mixedNewlineOptions,
        })
      },
    )

    it.each([1, 2, 'ignore', 0])(
      'removes newlines when 0 overrides global %s between specific groups',
      async globalNewlinesBetween => {
        let noNewlineBetweenGroupsOptions = [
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
        ]

        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenSetsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            new Set([
              a,
              b,
            ])
          `,
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: noNewlineBetweenGroupsOptions,
        })
      },
    )

    it.each([
      ['ignore', 0],
      [0, 'ignore'],
    ])(
      'accepts any spacing when global is %s and group is %s',
      async (globalNewlinesBetween, groupNewlinesBetween) => {
        let ignoreNewlineOptions = [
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
        ]

        await valid({
          code: dedent`
            new Set([
              a,

              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })

        await valid({
          code: dedent`
            new Set([
              a,
              b,
            ])
          `,
          options: ignoreNewlineOptions,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      let commentOptions = [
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
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'b|c',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'a', // Comment after

            'b',
            'c'
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a', // Comment after

            'c'
          ])
        `,
        options: commentOptions,
      })
    })

    it('preserves partition boundaries regardless of newlinesBetween 0', async () => {
      let partitionOptions = [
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
      ]

      await invalid({
        output: dedent`
          new Set([
            'aaa',

            // Partition comment

            'bb',
            'c',
          ])
        `,
        code: dedent`
          new Set([
            'aaa',

            // Partition comment

            'c',
            'bb',
          ])
        `,
        errors: [
          {
            data: { right: 'bb', left: 'c' },
            messageId: 'unexpectedSetsOrder',
          },
        ],
        options: partitionOptions,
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

    it('sorts elements in sets', async () => {
      await valid({
        code: dedent`
          new Set(
            'a',
            'b',
            'c',
            'd',
          )
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
          ])
        `,
        code: dedent`
          new Set([
            'a',
            'c',
            'b',
            'd',
          ])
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
            messageId: 'unexpectedSetsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          new Set([
            'aa',
            'bb',
            'a',
            'b',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'bb',
            'a',
            'aa',
          ])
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
            messageId: 'unexpectedSetsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          new Set([
            'aa',
            'bb',
            'a',
            'b',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'bb',
            'a',
            'aa',
          ])
        `,
      })
    })
  })

  describe('unsorted', () => {
    let options = {
      type: 'unsorted',
      order: 'asc',
    } as const

    it('accepts unsorted sets', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            'c',
            'a'
          ])
        `,
        options: [options],
      })
    })

    it('enforces custom group ordering', async () => {
      let customGroupOptions = [
        {
          ...options,
          customGroups: [
            {
              elementNamePattern: '^a',
              groupName: 'a',
            },
            {
              elementNamePattern: '^b',
              groupName: 'b',
            },
          ],
          groups: ['b', 'a'],
        },
      ]

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'b',
              leftGroup: 'a',
              right: 'ba',
              left: 'aa',
            },
            messageId: 'unexpectedSetsGroupOrder',
          },
        ],
        output: dedent`
          new Set([
            'ba',
            'bb',
            'ab',
            'aa',
          ])
        `,
        code: dedent`
          new Set([
            'ab',
            'aa',
            'ba',
            'bb',
          ])
        `,
        options: customGroupOptions,
      })
    })

    it('adds required newlines between groups', async () => {
      let newlineGroupOptions = [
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
      ]

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenSetsMembers',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          new Set([
            'b',

            'a',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a',
          ])
        `,
        options: newlineGroupOptions,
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
          new Set([
            'a',
            'b',
            'c',
            'd',
          ])
        `,
      )

      await valid({
        code: dedent`
          new Set([
            'v1.png',
            'v10.png',
            'v12.png',
            'v2.png',
          ])
        `,
        options: [
          {
            ignoreCase: false,
          },
        ],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'c', left: 'd' },
          },
        ],
        output: dedent`
          new Set([
            'a',
            'b',
            'c',
            'd',
          ])
        `,
        code: dedent`
          new Set([
            'b',
            'a',
            'd',
            'c',
          ])
        `,
      })
    })

    it('handles empty and single-element sets', async () => {
      await valid('new Set([])')
      await valid("new Set(['a'])")
    })

    it('treats different quote styles as equivalent', async () => {
      await valid(
        dedent`
          new Set(['a', "b", 'c'])
        `,
      )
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
          new Set([
            ccc,
            bb,
            a,
          ])
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          new Set([
            a,
            bb,
            ccc,
          ])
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
            new Set([
              a,
              bb,
              ccc,
            ])
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          new Set([
            a,
            bb,
            ccc,
          ])
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('respects eslint-disable-next-line comments', async () => {
      await valid({
        code: dedent`
          new Set([
            'b',
            'c',
            // eslint-disable-next-line
            'a',
          ])
        `,
      })

      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            // eslint-disable-next-line
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            // eslint-disable-next-line
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles eslint-disable with partition comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          new Set([
            'b',
            'c',
            // eslint-disable-next-line
            'a',
            'd'
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'c',
            // eslint-disable-next-line
            'a',
            'b'
          ])
        `,
        options: [
          {
            partitionByComment: true,
          },
        ],
      })
    })

    it('handles inline eslint-disable-line comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'b',
            'c',
            'a', // eslint-disable-line
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            'a', // eslint-disable-line
          ])
        `,
        options: [{}],
      })
    })

    it('handles block-style eslint-disable comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            /* eslint-disable-next-line */
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            /* eslint-disable-next-line */
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles inline block-style eslint-disable comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          new Set([
            'b',
            'c',
            'a', /* eslint-disable-line */
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            'a', /* eslint-disable-line */
          ])
        `,
        options: [{}],
      })
    })

    it('respects eslint-disable/enable block regions', async () => {
      await invalid({
        output: dedent`
          new Set([
            'a',
            'd',
            /* eslint-disable */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'e',
            /* eslint-disable */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable */
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific eslint-disable comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            // eslint-disable-next-line rule-to-test/sort-sets
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            // eslint-disable-next-line rule-to-test/sort-sets
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles inline rule-specific eslint-disable comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            'a', // eslint-disable-line rule-to-test/sort-sets
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            'a', // eslint-disable-line rule-to-test/sort-sets
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles block-style rule-specific eslint-disable comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            /* eslint-disable-next-line rule-to-test/sort-sets */
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            /* eslint-disable-next-line rule-to-test/sort-sets */
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles inline block-style rule-specific eslint-disable comments', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            'a', /* eslint-disable-line rule-to-test/sort-sets */
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            'a', /* eslint-disable-line rule-to-test/sort-sets */
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('respects rule-specific eslint-disable/enable regions', async () => {
      await invalid({
        output: dedent`
          new Set([
            'a',
            'd',
            /* eslint-disable rule-to-test/sort-sets */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'e',
            /* eslint-disable rule-to-test/sort-sets */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable */
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            // eslint-disable-next-line rule-to-test/sort-sets -- Pinned.
            'a',
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            // eslint-disable-next-line rule-to-test/sort-sets -- Pinned.
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          new Set([
            'b',
            'c',
            'a', // eslint-disable-line -- Pinned.
          ])
        `,
        code: dedent`
          new Set([
            'c',
            'b',
            'a', // eslint-disable-line -- Pinned.
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          new Set([
            'a',
            'd',
            /* eslint-disable rule-to-test/sort-sets -- Pinned. */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-sets -- Done. */
            'e',
          ])
        `,
        code: dedent`
          new Set([
            'd',
            'e',
            /* eslint-disable rule-to-test/sort-sets -- Pinned. */
            'c',
            'b',
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-sets -- Done. */
            'a',
          ])
        `,
        errors: [
          {
            messageId: 'unexpectedSetsOrder',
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
                messageId: 'unexpectedSetsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              new Set([
                'a',
                'b'
              ])
            `,
            code: dedent`
              new Set([
                'b',
                'a'
              ])
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              new Set([
                'a',
                'b'
              ])
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
