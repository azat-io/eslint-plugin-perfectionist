import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import path from 'node:path'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import { Alphabet } from '../../utils/alphabet'
import rule from '../../rules/sort-jsx-props'

describe('sort-jsx-props', () => {
  let { invalid, valid } = createRuleTester({
    languageOptions: {
      parserOptions: {
        tsconfigRootDir: path.join(import.meta.dirname, '../fixtures'),
        extraFileExtensions: ['.svelte', '.astro', '.vue'],
        ecmaFeatures: {
          jsx: true,
        },
        project: './tsconfig.json',
        parser: typescriptParser,
      },
    },
    name: 'sort-jsx-props',
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule, { lang: 'jsx' })

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('sorts jsx props', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              c="c"
              b="bb"
            >
              Value
            </Element>
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('sorts jsx props with namespaced names', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
              d:e="d"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
              d:e="d"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              d:e="d"
              b="bb"
              c="c"
            />
          )
        `,
        errors: [
          {
            data: {
              left: 'd:e',
              right: 'b',
            },
            messageId: 'unexpectedJSXPropsOrder',
          },
        ],
        options: [options],
      })
    })

    it('preserves spread elements between jsx props groups', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              d
              e="e"
              f="f"
              {...data}
              a="a"
              b="b"
              c="c"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'd', left: 'e' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          let Component = () => (
            <Element
              d
              e="e"
              f="f"
              {...data}
              a="a"
              b="b"
              c="c"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              e="e"
              d
              f="f"
              {...data}
              b="b"
              a="a"
              c="c"
            />
          )
        `,
        options: [options],
      })
    })

    it('positions shorthand props according to group configuration', async () => {
      let shorthandOptions = {
        ...options,
        groups: ['unknown', 'shorthand-prop'],
      }

      await valid({
        code: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        options: [shorthandOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'shorthand-prop',
              rightGroup: 'unknown',
              left: 'aaaaaa',
              right: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              aaaaaa
              b="b"
              c="c"
              d="d"
            />
          )
        `,
        options: [shorthandOptions],
      })
    })

    it('positions multiline props according to group configuration', async () => {
      let multilineOptions = {
        ...options,
        groups: ['multiline-prop', 'unknown'],
      }

      await valid({
        code: dedent`
          <Element
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        options: [multilineOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'multiline-prop',
              leftGroup: 'unknown',
              right: 'd',
              left: 'c',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        code: dedent`
          <Element
            a="aaa"
            b="bb"
            c="c"
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
          />
        `,
        options: [multilineOptions],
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
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          <Element
            b="b"

            a="a"
          />
        `,
        code: dedent`
          <Element
            a="a"
            b="b"
          />
        `,
      })
    })

    it('matches props using regex patterns in custom groups', async () => {
      await valid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
          },
        ],
        code: dedent`
          <Element
            iHaveFooInMyName="iHaveFooInMyName"
            meTooIHaveFoo="meTooIHaveFoo"
            a="a"
            b="b"
          />
        `,
      })
    })

    it('ignores special characters when trimming', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          <Element
            $a
            b="b"
            $c
          />
        `,
      })
    })

    it('groups props by shorthand modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'shorthandElements',
              leftGroup: 'unknown',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'shorthandElements',
                modifiers: ['shorthand'],
              },
            ],
            groups: ['shorthandElements', 'unknown'],
          },
        ],
        output: dedent`
          <Element
            a
            b="b"
          />
        `,
        code: dedent`
          <Element
            b="b"
            a
          />
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups props by element name pattern - %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'shorthandsStartingWithHello',
                  modifiers: ['shorthand'],
                  elementNamePattern,
                },
              ],
              groups: ['shorthandsStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'shorthandsStartingWithHello',
                right: 'helloShorthand',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          output: dedent`
            <Element
              helloShorthand
              a="a"
              b="b"
            />
          `,
          code: dedent`
            <Element
              a="a"
              b="b"
              helloShorthand
            />
          `,
        })
      },
    )

    it.each([
      ['string pattern', 'HELLO'],
      ['array of patterns', ['noMatch', 'HELLO']],
      ['case-insensitive regex', { pattern: 'hello', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'hello', flags: 'i' }]],
    ])(
      'groups props by element value pattern - %s',
      async (_description, elementValuePattern) => {
        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'valuesStartingWithHello',
                leftGroup: 'unknown',
                right: 'z',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          options: [
            {
              customGroups: [
                {
                  groupName: 'valuesStartingWithHello',
                  elementValuePattern,
                },
              ],
              groups: ['valuesStartingWithHello', 'unknown'],
            },
          ],
          output: dedent`
            <Element
              z="HELLO_VALUE"
              a="a"
              b
            />
          `,
          code: dedent`
            <Element
              a="a"
              b
              z="HELLO_VALUE"
            />
          `,
        })
      },
    )

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedJSXPropsOrder',
          },
          {
            data: {
              rightGroup: 'reversedShorthandsByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedShorthandsByLineLength',
                modifiers: ['shorthand'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedShorthandsByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          <Element
            dddd
            ccc
            eee
            bb
            ff
            a
            g
            m="m"
            o="o"
            p="p"
          />
        `,
        code: dedent`
          <Element
            a
            bb
            ccc
            dddd
            m="m"
            eee
            ff
            g
            o="o"
            p="p"
          />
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
            messageId: 'unexpectedJSXPropsOrder',
          },
        ],
        output: dedent`
          <Element
            fooBar
            fooZar
          />
        `,
        code: dedent`
          <Element
            fooZar
            fooBar
          />
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedShorthands',
                modifiers: ['shorthand'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedShorthands', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedShorthands',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            b
            a
            d
            e
            c
            m="m"
          />
        `,
        code: dedent`
          <Element
            b
            a
            d
            e
            m="m"
            c
          />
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
                    modifiers: ['shorthand'],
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            cFoo
            foo="foo"
            a
          />
        `,
        code: dedent`
          <Element
            a
            cFoo
            foo="foo"
          />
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
          <Element
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
          />
        `,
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
          <Component
            ab
            a$c
          />
        `,
      })
    })

    it('sorts props according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          <Component
            你好
            世界
            a
            A
            b
            B
          />
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts props within newline-separated groups independently', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'd' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'e' },
          },
        ],
        output: dedent`
          <Component
            a
            d

            c

            b
            e
          />
        `,
        code: dedent`
          <Component
            d
            a

            c

            e
            b
          />
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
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
          <Component
            a


           y
          z

              b
          />
        `,
        output: dedent`
          <Component
            a
           b
          y
              z
          />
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
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'z' },
          },
        ],
        output: dedent`
          <Component
            a


           b
          y
              z
          />
        `,
        code: dedent`
          <Component
            a


           y
          z

              b
          />
        `,
      })
    })

    it('preserves comments with their associated nodes', async () => {
      await invalid({
        output: dedent`
          <Component
            // Ignore this comment

            // A4
            // A3
            /*
             * A2
             */
            // A1
            a

            /**
             * Ignore this comment as well
             */

            // B1
            b
          />
        `,
        code: dedent`
          <Component
            // Ignore this comment

            // B1
            b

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
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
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
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          <Component
            /* a */ a
            /* b */ b
          />
        `,
        code: dedent`
          <Component
            /* b */ b
            /* a */ a
          />
        `,
        options: [options],
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          <Component
            a
            /* docs

             * more
             */
            b
          />
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          <Component
            /* docs

             * more
             */
            a
            b
          />
        `,
        code: dedent`
          <Component
            b
            /* docs

             * more
             */
            a
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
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
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          <Component
            a /* docs
             * more
             */

            b
          />
        `,
        code: dedent`
          <Component
            a /* docs
             * more
             */
            b
          />
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          <Component
            a
            /* docs

             * more
             */
            b
          />
        `,
        code: dedent`
          <Component
            a
            /* docs

             * more
             */

            b
          />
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
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          <Component
            a


           y
          z

              b
          />
        `,
        output: dedent`
          <Component
            a
           b
          y

              z
          />
        `,
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'z', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'y', left: 'z' },
          },
          {
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'y' },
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
              {
                elementNamePattern: 'b',
                groupName: 'b',
              },
            ],
            groups: ['a', 'unknown', 'b'],
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          <Component
            a

           y
          z

              b
          />
        `,
        code: dedent`
          <Component
            a


           z
          y
              b
          />
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          <Component
            a

            b

            c
            d


            e
          />
        `,
        code: dedent`
          <Component
            a
            b


            c

            d


            e
          />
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
                {
                  groupName: 'unusedGroup',
                  elementNamePattern: 'X',
                },
                {
                  elementNamePattern: 'a',
                  groupName: 'a',
                },
                {
                  elementNamePattern: 'b',
                  groupName: 'b',
                },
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
              messageId: 'missedSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a


              b
            />
          `,
          code: dedent`
            <Component
              a
              b
            />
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
              messageId: 'extraSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a
              b
            />
          `,
          code: dedent`
            <Component
              a

              b
            />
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Component
            a // Comment after

            b
            c
          />
        `,
        code: dedent`
          <Component
            b
            a // Comment after

            c
          />
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          <Component
            a /* a */
            b /* b */ />
        `,
        code: dedent`
          <Component
            b /* b */
            a /* a */ />
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          <Component
            a
            b // b
           />
        `,
        code: dedent`
          <Component
            b // b
            a />
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          <Component
            a // a
            b // b
            c // c
          />
        `,
        code: dedent`
          <Component
            a // a
            c // c
            b // b
          />
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          <Component
            a /* comment
             */
            b
          />
        `,
        code: dedent`
          <Component
            b /* comment
             */
            a
          />
        `,
        options: [options],
      })
    })

    describe('useConfigurationIf.allNamesMatchPattern', () => {
      it.each([
        ['string pattern', '^[rgb]$'],
        ['array of patterns', ['noMatch', '^[rgb]$']],
        ['case-insensitive regex', { pattern: '^[RGB]$', flags: 'i' }],
        ['regex in array', ['noMatch', { pattern: '^[RGB]$', flags: 'i' }]],
      ])(
        'applies configuration when all names match pattern - %s',
        async (_description, allNamesMatchPattern) => {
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
                  allNamesMatchPattern,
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
                messageId: 'unexpectedJSXPropsGroupOrder',
              },
              {
                data: {
                  rightGroup: 'r',
                  leftGroup: 'g',
                  right: 'r',
                  left: 'g',
                },
                messageId: 'unexpectedJSXPropsGroupOrder',
              },
            ],
            output: dedent`
              <Component
                r
                g
                b
              />
            `,
            code: dedent`
              <Component
                b
                g
                r
              />
            `,
          })
        },
      )
    })

    describe('useConfigurationIf.tagMatchesPattern', () => {
      it.each([
        ['string pattern', '^Component$'],
        ['array of patterns', ['noMatch', '^Component']],
        ['case-insensitive regex', { pattern: '^COMPONENT$', flags: 'i' }],
        ['regex in array', ['noMatch', { pattern: '^COMPONENT', flags: 'i' }]],
      ])(
        'applies different configuration based on tag name pattern - %s',
        async (_description, tagMatchesPattern) => {
          let conditionalOptions = [
            {
              useConfigurationIf: {
                tagMatchesPattern,
              },
              type: 'unsorted',
            },
            options,
          ]

          await valid({
            code: dedent`
              <Component
                b
                c
                a
              />
            `,
            options: conditionalOptions,
          })

          await invalid({
            errors: [
              {
                messageId: 'unexpectedJSXPropsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              <OtherComponent
                a
                b
              />
            `,
            code: dedent`
              <OtherComponent
                b
                a
              />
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
        })
      })

      it('applies config when selector matches the sorted node type', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
              },
              type: 'unsorted',
            },
          ],
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
        })
      })

      it('falls through to next matching config when not matching', async () => {
        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > JSXElement',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
                allNamesMatchPattern: '^[ac]$',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
        })
      })

      it('applies first matching option when selectors overlap', async () => {
        await valid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
              },
              type: 'unsorted',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > JSXElement',
              },
              type: 'alphabetical',
            },
          ],
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
          `,
        })

        await invalid({
          options: [
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: 'JSXElement',
              },
              type: 'alphabetical',
            },
            {
              ...options,
              useConfigurationIf: {
                matchesAstSelector: '* > JSXElement',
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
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
                matchesAstSelector: 'JSXElement',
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
              messageId: 'unexpectedJSXPropsOrder',
            },
          ],
          output: dedent`
            let Component = () => (
              <Element
                a="a"
                b="b"
              />
            )
          `,
          code: dedent`
            let Component = () => (
              <Element
                b="b"
                a="a"
              />
            )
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

    it('sorts jsx props', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              c="c"
              b="bb"
            >
              Value
            </Element>
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('sorts jsx props with namespaced names', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
              d:e="d"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
              d:e="d"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              d:e="d"
              b="bb"
              c="c"
            />
          )
        `,
        errors: [
          {
            data: {
              left: 'd:e',
              right: 'b',
            },
            messageId: 'unexpectedJSXPropsOrder',
          },
        ],
        options: [options],
      })
    })

    it('preserves spread elements between jsx props groups', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              d
              e="e"
              f="f"
              {...data}
              a="a"
              b="b"
              c="c"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'd', left: 'e' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          let Component = () => (
            <Element
              d
              e="e"
              f="f"
              {...data}
              a="a"
              b="b"
              c="c"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              e="e"
              d
              f="f"
              {...data}
              b="b"
              a="a"
              c="c"
            />
          )
        `,
        options: [options],
      })
    })

    it('positions shorthand props according to group configuration', async () => {
      let shorthandOptions = {
        ...options,
        groups: ['unknown', 'shorthand-prop'],
      }

      await valid({
        code: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        options: [shorthandOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'shorthand-prop',
              rightGroup: 'unknown',
              left: 'aaaaaa',
              right: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              aaaaaa
              b="b"
              c="c"
              d="d"
            />
          )
        `,
        options: [shorthandOptions],
      })
    })

    it('positions multiline props according to group configuration', async () => {
      let multilineOptions = {
        ...options,
        groups: ['multiline-prop', 'unknown'],
      }

      await valid({
        code: dedent`
          <Element
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        options: [multilineOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'multiline-prop',
              leftGroup: 'unknown',
              right: 'd',
              left: 'c',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        code: dedent`
          <Element
            a="aaa"
            b="bb"
            c="c"
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
          />
        `,
        options: [multilineOptions],
      })
    })

    it('matches props using regex patterns in custom groups', async () => {
      await valid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
          },
        ],
        code: dedent`
          <Element
            iHaveFooInMyName="iHaveFooInMyName"
            meTooIHaveFoo="meTooIHaveFoo"
            a="a"
            b="b"
          />
        `,
      })
    })

    it('ignores special characters when trimming', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          <Element
            $a
            b="b"
            $c
          />
        `,
      })
    })

    it('groups props by shorthand modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'shorthandElements',
              leftGroup: 'unknown',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'shorthandElements',
                modifiers: ['shorthand'],
              },
            ],
            groups: ['shorthandElements', 'unknown'],
          },
        ],
        output: dedent`
          <Element
            a
            b="b"
          />
        `,
        code: dedent`
          <Element
            b="b"
            a
          />
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups props by element name pattern - %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'shorthandsStartingWithHello',
                  modifiers: ['shorthand'],
                  elementNamePattern,
                },
              ],
              groups: ['shorthandsStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'shorthandsStartingWithHello',
                right: 'helloShorthand',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          output: dedent`
            <Element
              helloShorthand
              a="a"
              b="b"
            />
          `,
          code: dedent`
            <Element
              a="a"
              b="b"
              helloShorthand
            />
          `,
        })
      },
    )

    it.each([
      ['string pattern', 'HELLO'],
      ['array of patterns', ['noMatch', 'HELLO']],
      ['case-insensitive regex', { pattern: 'hello', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'hello', flags: 'i' }]],
    ])(
      'groups props by element value pattern - %s',
      async (_description, elementValuePattern) => {
        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'valuesStartingWithHello',
                leftGroup: 'unknown',
                right: 'z',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          options: [
            {
              customGroups: [
                {
                  groupName: 'valuesStartingWithHello',
                  elementValuePattern,
                },
              ],
              groups: ['valuesStartingWithHello', 'unknown'],
            },
          ],
          output: dedent`
            <Element
              z="HELLO_VALUE"
              a="a"
              b
            />
          `,
          code: dedent`
            <Element
              a="a"
              b
              z="HELLO_VALUE"
            />
          `,
        })
      },
    )

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedJSXPropsOrder',
          },
          {
            data: {
              rightGroup: 'reversedShorthandsByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedShorthandsByLineLength',
                modifiers: ['shorthand'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedShorthandsByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          <Element
            dddd
            ccc
            eee
            bb
            ff
            a
            g
            m="m"
            o="o"
            p="p"
          />
        `,
        code: dedent`
          <Element
            a
            bb
            ccc
            dddd
            m="m"
            eee
            ff
            g
            o="o"
            p="p"
          />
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
            messageId: 'unexpectedJSXPropsOrder',
          },
        ],
        output: dedent`
          <Element
            fooBar
            fooZar
          />
        `,
        code: dedent`
          <Element
            fooZar
            fooBar
          />
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedShorthands',
                modifiers: ['shorthand'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedShorthands', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedShorthands',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            b
            a
            d
            e
            c
            m="m"
          />
        `,
        code: dedent`
          <Element
            b
            a
            d
            e
            m="m"
            c
          />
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
                    modifiers: ['shorthand'],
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            cFoo
            foo="foo"
            a
          />
        `,
        code: dedent`
          <Element
            a
            cFoo
            foo="foo"
          />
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
          <Element
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
          />
        `,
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
          <Component
            ab
            a$c
          />
        `,
      })
    })

    it('sorts props according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          <Component
            你好
            世界
            a
            A
            b
            B
          />
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts props within newline-separated groups independently', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'd' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'e' },
          },
        ],
        output: dedent`
          <Component
            a
            d

            c

            b
            e
          />
        `,
        code: dedent`
          <Component
            d
            a

            c

            e
            b
          />
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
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
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
          <Component
            a


           y
          z

              b
          />
        `,
        output: dedent`
          <Component
            a
           b
          y

              z
          />
        `,
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'z', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'y', left: 'z' },
          },
          {
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'y' },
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
              {
                elementNamePattern: 'b',
                groupName: 'b',
              },
            ],
            groups: ['a', 'unknown', 'b'],
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          <Component
            a

           y
          z

              b
          />
        `,
        code: dedent`
          <Component
            a


           z
          y
              b
          />
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          <Component
            a

            b

            c
            d


            e
          />
        `,
        code: dedent`
          <Component
            a
            b


            c

            d


            e
          />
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
                {
                  groupName: 'unusedGroup',
                  elementNamePattern: 'X',
                },
                {
                  elementNamePattern: 'a',
                  groupName: 'a',
                },
                {
                  elementNamePattern: 'b',
                  groupName: 'b',
                },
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
              messageId: 'missedSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a


              b
            />
          `,
          code: dedent`
            <Component
              a
              b
            />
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
              messageId: 'extraSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a
              b
            />
          `,
          code: dedent`
            <Component
              a

              b
            />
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Component
            a // Comment after

            b
            c
          />
        `,
        code: dedent`
          <Component
            b
            a // Comment after

            c
          />
        `,
      })
    })

    it.each([
      ['string pattern', '^[rgb]$'],
      ['array of patterns', ['noMatch', '^[rgb]$']],
      ['case-insensitive regex', { pattern: '^[RGB]$', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: '^[RGB]$', flags: 'i' }]],
    ])(
      'applies configuration when all names match pattern - %s',
      async (_description, allNamesMatchPattern) => {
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
                allNamesMatchPattern,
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
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
            {
              data: {
                rightGroup: 'r',
                leftGroup: 'g',
                right: 'r',
                left: 'g',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          output: dedent`
            <Component
              r
              g
              b
            />
          `,
          code: dedent`
            <Component
              b
              g
              r
            />
          `,
        })
      },
    )

    it.each([
      ['string pattern', '^Component$'],
      ['array of patterns', ['noMatch', '^Component']],
      ['case-insensitive regex', { pattern: '^COMPONENT$', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: '^COMPONENT', flags: 'i' }]],
    ])(
      'applies different configuration based on tag name pattern - %s',
      async (_description, tagMatchesPattern) => {
        let conditionalOptions = [
          {
            useConfigurationIf: {
              tagMatchesPattern,
            },
            type: 'unsorted',
          },
          options,
        ]

        await valid({
          code: dedent`
            <Component
              b
              c
              a
            />
          `,
          options: conditionalOptions,
        })

        await invalid({
          errors: [
            {
              messageId: 'unexpectedJSXPropsOrder',
              data: { right: 'a', left: 'b' },
            },
          ],
          output: dedent`
            <OtherComponent
              a
              b
            />
          `,
          code: dedent`
            <OtherComponent
              b
              a
            />
          `,
          options: conditionalOptions,
        })
      },
    )
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it('sorts jsx props', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              c="c"
              b="bb"
            >
              Value
            </Element>
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [options],
      })
    })

    it('sorts jsx props with namespaced names', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              d:e="d"
              b="bb"
              c="c"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              d:e="d"
              b="bb"
              c="c"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              d:e="d"
              c="c"
            />
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'd:e', left: 'b' },
          },
        ],
        options: [options],
      })
    })

    it('preserves spread elements between jsx props groups', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              e="e"
              f="f"
              d
              {...data}
              a="a"
              b="b"
              c="c"
            />
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              e="e"
              f="f"
              d
              {...data}
              b="b"
              a="a"
              c="c"
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              e="e"
              d
              f="f"
              {...data}
              b="b"
              a="a"
              c="c"
            />
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'f', left: 'd' },
          },
        ],
        options: [options],
      })
    })

    it('positions shorthand props according to group configuration', async () => {
      let shorthandOptions = {
        ...options,
        groups: ['unknown', 'shorthand-prop'],
      }

      await valid({
        code: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        options: [shorthandOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'shorthand-prop',
              rightGroup: 'unknown',
              left: 'aaaaaa',
              right: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          let Component = () => (
            <Element
              b="b"
              c="c"
              d="d"
              aaaaaa
            />
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              aaaaaa
              b="b"
              c="c"
              d="d"
            />
          )
        `,
        options: [shorthandOptions],
      })
    })

    it('positions multiline props according to group configuration', async () => {
      let multilineOptions = {
        ...options,
        groups: ['multiline-prop', 'unknown'],
      }

      await valid({
        code: dedent`
          <Element
            e={{
              f: 'f',
              g: 'g',
            }}
            d={() => {
              fn()
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        options: [multilineOptions],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'multiline-prop',
              leftGroup: 'unknown',
              right: 'd',
              left: 'c',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'e', left: 'd' },
          },
        ],
        output: dedent`
          <Element
            e={{
              f: 'f',
              g: 'g',
            }}
            d={() => {
              fn()
            }}
            a="aaa"
            b="bb"
            c="c"
          />
        `,
        code: dedent`
          <Element
            a="aaa"
            b="bb"
            c="c"
            d={() => {
              fn()
            }}
            e={{
              f: 'f',
              g: 'g',
            }}
          />
        `,
        options: [multilineOptions],
      })
    })

    it('matches props using regex patterns in custom groups', async () => {
      await valid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: '^(?!.*Foo).*$',
                groupName: 'elementsWithoutFoo',
              },
            ],
            groups: ['unknown', 'elementsWithoutFoo'],
          },
        ],
        code: dedent`
          <Element
            iHaveFooInMyName="iHaveFooInMyName"
            meTooIHaveFoo="meTooIHaveFoo"
            a="a"
            b="b"
          />
        `,
      })
    })

    it('ignores special characters when trimming', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          <Element
            b="b"
            $a
            $c
          />
        `,
      })
    })

    it('groups props by shorthand modifier', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'shorthandElements',
              leftGroup: 'unknown',
              right: 'a',
              left: 'b',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'shorthandElements',
                modifiers: ['shorthand'],
              },
            ],
            groups: ['shorthandElements', 'unknown'],
          },
        ],
        output: dedent`
          <Element
            a
            b="b"
          />
        `,
        code: dedent`
          <Element
            b="b"
            a
          />
        `,
      })
    })

    it.each([
      ['string pattern', 'hello'],
      ['array of patterns', ['noMatch', 'hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups props by element name pattern - %s',
      async (_description, elementNamePattern) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  groupName: 'shorthandsStartingWithHello',
                  modifiers: ['shorthand'],
                  elementNamePattern,
                },
              ],
              groups: ['shorthandsStartingWithHello', 'unknown'],
            },
          ],
          errors: [
            {
              data: {
                rightGroup: 'shorthandsStartingWithHello',
                right: 'helloShorthand',
                leftGroup: 'unknown',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          output: dedent`
            <Element
              helloShorthand
              a="a"
              b="b"
            />
          `,
          code: dedent`
            <Element
              a="a"
              b="b"
              helloShorthand
            />
          `,
        })
      },
    )

    it.each([
      ['string pattern', 'HELLO'],
      ['array of patterns', ['noMatch', 'HELLO']],
      ['case-insensitive regex', { pattern: 'hello', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'hello', flags: 'i' }]],
    ])(
      'groups props by element value pattern - %s',
      async (_description, elementValuePattern) => {
        await invalid({
          errors: [
            {
              data: {
                rightGroup: 'valuesStartingWithHello',
                leftGroup: 'unknown',
                right: 'z',
                left: 'b',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          options: [
            {
              customGroups: [
                {
                  groupName: 'valuesStartingWithHello',
                  elementValuePattern,
                },
              ],
              groups: ['valuesStartingWithHello', 'unknown'],
            },
          ],
          output: dedent`
            <Element
              z="HELLO_VALUE"
              a="a"
              b
            />
          `,
          code: dedent`
            <Element
              a="a"
              b
              z="HELLO_VALUE"
            />
          `,
        })
      },
    )

    it('overrides sort type and order for custom groups', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedJSXPropsOrder',
          },
          {
            data: {
              rightGroup: 'reversedShorthandsByLineLength',
              leftGroup: 'unknown',
              right: 'eee',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedShorthandsByLineLength',
                modifiers: ['shorthand'],
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedShorthandsByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          <Element
            dddd
            ccc
            eee
            bb
            ff
            a
            g
            m="m"
            o="o"
            p="p"
          />
        `,
        code: dedent`
          <Element
            a
            bb
            ccc
            dddd
            m="m"
            eee
            ff
            g
            o="o"
            p="p"
          />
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
            messageId: 'unexpectedJSXPropsOrder',
          },
        ],
        output: dedent`
          <Element
            fooBar
            fooZar
          />
        `,
        code: dedent`
          <Element
            fooZar
            fooBar
          />
        `,
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedShorthands',
                modifiers: ['shorthand'],
                type: 'unsorted',
              },
            ],
            groups: ['unsortedShorthands', 'unknown'],
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedShorthands',
              leftGroup: 'unknown',
              right: 'c',
              left: 'm',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            b
            a
            d
            e
            c
            m="m"
          />
        `,
        code: dedent`
          <Element
            b
            a
            d
            e
            m="m"
            c
          />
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
                    modifiers: ['shorthand'],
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Element
            cFoo
            foo="foo"
            a
          />
        `,
        code: dedent`
          <Element
            a
            cFoo
            foo="foo"
          />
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
          <Element
            iHaveFooInMyName
            meTooIHaveFoo
            a
            b
          />
        `,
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
          <Component
            abcd
            a$c
          />
        `,
      })
    })

    it('sorts props according to locale-specific rules', async () => {
      await valid({
        code: dedent`
          <Component
            你好
            世界
            a
            A
            b
            B
          />
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it('sorts props within newline-separated groups independently', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'aaaaa', left: 'dd' },
            messageId: 'unexpectedJSXPropsOrder',
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bbbb', left: 'e' },
          },
        ],
        output: dedent`
          <Component
            aaaaa
            dd

            ccc

            bbbb
            e
          />
        `,
        code: dedent`
          <Component
            dd
            aaaaa

            ccc

            e
            bbbb
          />
        `,
        options: [
          {
            ...options,
            partitionByNewLine: true,
          },
        ],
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
            messageId: 'extraSpacingBetweenJSXPropsMembers',
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bbb', left: 'z' },
          },
        ],
        code: dedent`
          <Component
            aaaa


           yy
          z

              bbb
          />
        `,
        output: dedent`
          <Component
            aaaa
           bbb
          yy

              z
          />
        `,
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: 'aaaa',
              right: 'z',
            },
            messageId: 'extraSpacingBetweenJSXPropsMembers',
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'yy', left: 'z' },
          },
          {
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'bbb', left: 'yy' },
          },
        ],
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'aaaa',
                groupName: 'a',
              },
              {
                elementNamePattern: 'bbb',
                groupName: 'b',
              },
            ],
            groups: ['a', 'unknown', 'b'],
            newlinesBetween: 1,
          },
        ],
        output: dedent`
          <Component
            aaaa

           yy
          z

              bbb
          />
        `,
        code: dedent`
          <Component
            aaaa


           z
          yy
              bbb
          />
        `,
      })
    })

    it('applies inline newline settings between specific groups', async () => {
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
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenJSXPropsMembers',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          <Component
            a

            b

            c
            d


            e
          />
        `,
        code: dedent`
          <Component
            a
            b


            c

            d


            e
          />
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
                {
                  groupName: 'unusedGroup',
                  elementNamePattern: 'X',
                },
                {
                  elementNamePattern: 'a',
                  groupName: 'a',
                },
                {
                  elementNamePattern: 'b',
                  groupName: 'b',
                },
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
              messageId: 'missedSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a


              b
            />
          `,
          code: dedent`
            <Component
              a
              b
            />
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
              messageId: 'extraSpacingBetweenJSXPropsMembers',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            <Component
              a
              b
            />
          `,
          code: dedent`
            <Component
              a

              b
            />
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
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Component
            a // Comment after

            b
            c
          />
        `,
        code: dedent`
          <Component
            b
            a // Comment after

            c
          />
        `,
      })
    })

    it.each([
      ['string pattern', '^[rgb]$'],
      ['array of patterns', ['noMatch', '^[rgb]$']],
      ['case-insensitive regex', { pattern: '^[RGB]$', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: '^[RGB]$', flags: 'i' }]],
    ])(
      'applies configuration when all names match pattern - %s',
      async (_description, allNamesMatchPattern) => {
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
                allNamesMatchPattern,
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
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
            {
              data: {
                rightGroup: 'r',
                leftGroup: 'g',
                right: 'r',
                left: 'g',
              },
              messageId: 'unexpectedJSXPropsGroupOrder',
            },
          ],
          output: dedent`
            <Component
              r
              g
              b
            />
          `,
          code: dedent`
            <Component
              b
              g
              r
            />
          `,
        })
      },
    )

    it.each([
      ['string pattern', '^Component$'],
      ['array of patterns', ['noMatch', '^Component']],
      ['case-insensitive regex', { pattern: '^COMPONENT$', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: '^COMPONENT', flags: 'i' }]],
    ])(
      'applies different configuration based on tag name pattern - %s',
      async (_description, tagMatchesPattern) => {
        let conditionalOptions = [
          {
            useConfigurationIf: {
              tagMatchesPattern,
            },
            type: 'unsorted',
          },
          options,
        ]

        await valid({
          code: dedent`
            <Component
              b
              c
              a
            />
          `,
          options: conditionalOptions,
        })

        await invalid({
          errors: [
            {
              messageId: 'unexpectedJSXPropsOrder',
              data: { right: 'aa', left: 'b' },
            },
          ],
          output: dedent`
            <OtherComponent
              aa
              b
            />
          `,
          code: dedent`
            <OtherComponent
              b
              aa
            />
          `,
          options: conditionalOptions,
        })
      },
    )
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

    it('sorts jsx props', async () => {
      await valid({
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          let Component = () => (
            <Element
              a="aaa"
              b="bb"
              c="c"
            >
              Value
            </Element>
          )
        `,
        code: dedent`
          let Component = () => (
            <Element
              a="aaa"
              c="c"
              b="bb"
            >
              Value
            </Element>
          )
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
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
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          <Component
            aa
            bb
            a
            b
          />
        `,
        code: dedent`
          <Component
            b
            bb
            a
            aa
          />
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
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'bb', left: 'b' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'aa', left: 'a' },
          },
        ],
        output: dedent`
          <Component
            aa
            bb
            a
            b
          />
        `,
        code: dedent`
          <Component
            b
            bb
            a
            aa
          />
        `,
      })
    })
  })

  describe('unsorted', () => {
    let options = {
      type: 'unsorted',
      order: 'asc',
    } as const

    it('allows mixed prop order when type is unsorted', async () => {
      await valid({
        code: dedent`
          <Component
            b
            c
            a
          />
        `,
        options: [options],
      })
    })

    it('groups props by pattern while preserving order within groups', async () => {
      await invalid({
        options: [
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
        ],
        errors: [
          {
            data: {
              rightGroup: 'b',
              leftGroup: 'a',
              right: 'ba',
              left: 'aa',
            },
            messageId: 'unexpectedJSXPropsGroupOrder',
          },
        ],
        output: dedent`
          <Component
            ba
            bb
            ab
            aa
          />
        `,
        code: dedent`
          <Component
            ab
            aa
            ba
            bb
          />
        `,
      })
    })

    it('adds newlines between groups when newlinesBetween is 1', async () => {
      await invalid({
        options: [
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
            newlinesBetween: 1,
            groups: ['b', 'a'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenJSXPropsMembers',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          <Component
            b

            a
          />
        `,
        code: dedent`
          <Component
            b
            a
          />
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
          let Component = () => (
            <Element
              a="a"
              b="b"
              c="c"
            />
          )
        `,
      )

      await valid({
        code: dedent`
          const Component = (
            <Element
              link1="value"
              link10="value"
              link2="value"
            />
          )
        `,
        options: [{}],
      })
    })

    it('ignores elements without props', async () => {
      await valid(
        dedent`
          let Component = () => (
            <Element />
          )
        `,
      )
    })

    it('ignores elements with single prop', async () => {
      await valid(
        dedent`
          let Component = () => (
            <Element a="a" />
          )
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
          <Element
            ccc="ccc"
            bb="bb"
            a="a"
          />
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          <Element
            a="a"
            bb="bb"
            ccc="ccc"
          />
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
            <Element
              a="a"
              bb="bb"
              ccc="ccc"
            />
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          <Element
            a="a"
            bb="bb"
            ccc="ccc"
          />
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('ignores props disabled with eslint-disable-next-line', async () => {
      await valid({
        code: dedent`
          <Element
            b="b"
            c="c"
            // eslint-disable-next-line
            a="a"
          />
        `,
      })
    })

    it('sorts props with eslint-disable-line comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          <Element
            b="b"
            c="c"
            a="a" // eslint-disable-line
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            a="a" // eslint-disable-line
          />
        `,
        options: [{}],
      })
    })

    it('handles multiple eslint-disable-next-line comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          <Element
            b="b"
            c="c"
            // eslint-disable-next-line
            a="a"
            d="d"
          />
        `,
        code: dedent`
          <Element
            d="d"
            c="c"
            // eslint-disable-next-line
            a="a"
            b="b"
          />
        `,
        options: [{}],
      })
    })

    it('handles block eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            /* eslint-disable-next-line */
            a="a"
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            /* eslint-disable-next-line */
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles inline block eslint-disable-line comments', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          <Element
            b="b"
            c="c"
            a="a" /* eslint-disable-line */
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            a="a" /* eslint-disable-line */
          />
        `,
        options: [{}],
      })
    })

    it('sorts props around eslint-disable/enable block', async () => {
      await invalid({
        output: dedent`
          <Element
            a="a"
            d="d"
            /* eslint-disable */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable */
            e="e"
          />
        `,
        code: dedent`
          <Element
            d="d"
            e="e"
            /* eslint-disable */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable */
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            // eslint-disable-next-line rule-to-test/sort-jsx-props
            a="a"
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            // eslint-disable-next-line rule-to-test/sort-jsx-props
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            a="a" // eslint-disable-line rule-to-test/sort-jsx-props
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            a="a" // eslint-disable-line rule-to-test/sort-jsx-props
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific block eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            /* eslint-disable-next-line rule-to-test/sort-jsx-props */
            a="a"
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            /* eslint-disable-next-line rule-to-test/sort-jsx-props */
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('handles rule-specific inline block eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            a="a" /* eslint-disable-line rule-to-test/sort-jsx-props */
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            a="a" /* eslint-disable-line rule-to-test/sort-jsx-props */
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })
    })

    it('sorts props around rule-specific eslint-disable/enable block', async () => {
      await invalid({
        output: dedent`
          <Element
            a="a"
            d="d"
            /* eslint-disable rule-to-test/sort-jsx-props */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable */
            e="e"
          />
        `,
        code: dedent`
          <Element
            d="d"
            e="e"
            /* eslint-disable rule-to-test/sort-jsx-props */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable */
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            // eslint-disable-next-line rule-to-test/sort-jsx-props -- Pinned.
            a="a"
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            // eslint-disable-next-line rule-to-test/sort-jsx-props -- Pinned.
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          <Element
            b="b"
            c="c"
            a="a" // eslint-disable-line -- Pinned.
          />
        `,
        code: dedent`
          <Element
            c="c"
            b="b"
            a="a" // eslint-disable-line -- Pinned.
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          <Element
            a="a"
            d="d"
            /* eslint-disable rule-to-test/sort-jsx-props -- Pinned. */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-jsx-props -- Done. */
            e="e"
          />
        `,
        code: dedent`
          <Element
            d="d"
            e="e"
            /* eslint-disable rule-to-test/sort-jsx-props -- Pinned. */
            c="c"
            b="b"
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-jsx-props -- Done. */
            a="a"
          />
        `,
        errors: [
          {
            messageId: 'unexpectedJSXPropsOrder',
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
                messageId: 'unexpectedJSXPropsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              <Element
                a="a"
                b="b"
              />
            `,
            code: dedent`
              <Element
                b="b"
                a="a"
              />
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              <Element
                a="a"
                b="b"
              />
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
