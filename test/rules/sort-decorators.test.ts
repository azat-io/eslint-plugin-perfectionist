import type { TestCaseError } from 'eslint-vitest-rule-tester'
import type { RuleTester } from 'oxlint/plugins-dev'

import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it } from 'vitest'
import dedent from 'dedent'

import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import { Alphabet } from '../../utils/alphabet'
import rule from '../../rules/sort-decorators'

describe('sort-decorators', () => {
  let { invalid, valid } = createRuleTester({
    parser: typescriptParser,
    name: 'sort-decorators',
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('sorts decorators', async () => {
      await valid({
        code: dedent`
          @A
          class Class {

            @A
            property

            @A
            accessor field

            @A
            method(
              @A
              parameter) {}

          }
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          @A
          @B()
          @C
          class Class {

            @A @B() C
            property

            @A @B() C
            accessor field

            @A @B() C
            method(
              @A @B() @C
              parameter) {}

          }
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          @A @B() @C
          class Class {

            @A @B() @C
            property

            @A @B() @C
            accessor field

            @A @B() @C
            method(
              @A
              @B()
              @C
              parameter) {}

          }
        `,
        code: dedent`
          @A @C @B()
          class Class {

            @A @C @B()
            property

            @A @C @B()
            accessor field

            @A @C @B()
            method(
              @A
              @C
              @B()
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [options],
      })
    })

    it('preserves decorator documentation comments', async () => {
      await invalid({
        output: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          /**
           * Comment A
           */
          @A
          @B
          /* Comment C */
          @C
          // Comment D
          @D
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            property

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              /**
               * Comment A
               */
              @A
              @B
              /* Comment C */
              @C
              // Comment D
              @D
              parameter) {}

          }
        `,
        code: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          @B
          /**
           * Comment A
           */
          @A
          // Comment D
          @D
          /* Comment C */
          @C
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            property

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              @B
              /**
               * Comment A
               */
              @A
              // Comment D
              @D
              /* Comment C */
              @C
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'C', left: 'D' },
          },
        ]),
        options: [options],
      })
    })

    it('sorts decorators with inline comments', async () => {
      await invalid({
        output: dedent`
          @A // Comment A
          @B // Comment B
          class Class {

            @A // Comment A
            @B // Comment B
            property

            @A // Comment A
            @B // Comment B
            accessor field

            @A // Comment A
            @B // Comment B
            method(
              @A // Comment A
              @B // Comment B
              parameter) {}

          }
        `,
        code: dedent`
          @B // Comment B
          @A // Comment A
          class Class {

            @B // Comment B
            @A // Comment A
            property

            @B // Comment B
            @A // Comment A
            accessor field

            @B // Comment B
            @A // Comment A
            method(
              @B // Comment B
              @A // Comment A
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [options],
      })
    })

    it('handles JSDoc comments before decorators correctly', async () => {
      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            // A
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            // A
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            /**
             * A
             */
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            /**
             * A
             */
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @B()
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Not aJSDoc comment
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            @B()
            // Not aJSDoc comment
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })
    })

    it('allows overriding options in groups', async () => {
      await invalid({
        output: dedent`
          @B

          @A
          class Class {

            @B

            @A
            property

            @B

            @A
            accessor field

            @B

            @A
            method(
              @B

              @A
              parameter) {}

          }
        `,
        code: dedent`
          @A
          @B
          class Class {

            @A
            @B
            property

            @A
            @B
            accessor field

            @A
            @B
            method(
              @A
              @B
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'A' },
          },
          {
            messageId: 'missedSpacingBetweenDecorators',
            data: { right: 'B', left: 'A' },
          },
        ]),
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
      })
    })

    it.each([
      ['string pattern', 'Hello'],
      ['array of patterns', ['noMatch', 'Hello']],
      ['case-insensitive regex', { pattern: 'HELLO', flags: 'i' }],
      ['regex in array', ['noMatch', { pattern: 'HELLO', flags: 'i' }]],
    ])(
      'groups elements by name pattern - %s',
      async (_, elementNamePattern) => {
        await invalid({
          output: dedent`
            @HelloDecorator
            @A
            @B
            class Class {

              @HelloDecorator
              @A
              @B
              property

              @HelloDecorator
              @A
              @B
              accessor field

              @HelloDecorator
              @A
              @B
              method(
                @HelloDecorator
                @A
                @B
                parameter) {}

            }
          `,
          code: dedent`
            @A
            @B
            @HelloDecorator
            class Class {

              @A
              @B
              @HelloDecorator
              property

              @A
              @B
              @HelloDecorator
              accessor field

              @A
              @B
              @HelloDecorator
              method(
                @A
                @B
                @HelloDecorator
                parameter) {}

            }
          `,
          errors: duplicate5Times([
            {
              data: {
                rightGroup: 'decoratorsContainingHello',
                right: 'HelloDecorator',
                leftGroup: 'unknown',
                left: 'B',
              },
              messageId: 'unexpectedDecoratorsGroupOrder',
            },
          ]),
          options: [
            {
              customGroups: [
                {
                  groupName: 'decoratorsContainingHello',
                  elementNamePattern,
                },
              ],
              groups: ['decoratorsContainingHello', 'unknown'],
            },
          ],
        })
      },
    )

    it('overrides sort type and order for specific groups', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'reversedContainingFooByLineLength',
              leftGroup: 'unknown',
              right: 'aFoo',
              left: 'p',
            },
            messageId: 'unexpectedDecoratorsGroupOrder',
          },
          {
            data: {
              rightGroup: 'reversedContainingFooByLineLength',
              leftGroup: 'unknown',
              right: 'bbFoo',
              left: 'oo',
            },
            messageId: 'unexpectedDecoratorsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedContainingFooByLineLength',
                elementNamePattern: 'Foo',
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedContainingFooByLineLength', 'unknown'],
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          @bbFoo
          @aFoo
          @oo
          @p
          class Class {}
        `,
        code: dedent`
          @p
          @aFoo
          @oo
          @bbFoo
          class Class {}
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
        output: dedent`
          @fooBar
          @fooZar
          class Class {

            @fooBar
            @fooZar
            property

            @fooBar
            @fooZar
            accessor field

            @fooBar
            @fooZar
            method(
              @fooBar
              @fooZar
              parameter) {}

          }
        `,
        code: dedent`
          @fooZar
          @fooBar
          class Class {

            @fooZar
            @fooBar
            property

            @fooZar
            @fooBar
            accessor field

            @fooZar
            @fooBar
            method(
              @fooZar
              @fooBar
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            data: { right: 'fooBar', left: 'fooZar' },
            messageId: 'unexpectedDecoratorsOrder',
          },
        ]),
      })
    })

    it('preserves original order for unsorted groups', async () => {
      await invalid({
        output: dedent`
          @bFoo
          @aFoo
          @dFoo
          @eFoo
          @cFoo
          @m
          class Class {

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @cFoo
            @m
            property

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @cFoo
            @m
            accessor field

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @cFoo
            @m
            method(
              @bFoo
              @aFoo
              @dFoo
              @eFoo
              @cFoo
              @m
              parameter) {}

          }
        `,
        code: dedent`
          @bFoo
          @aFoo
          @dFoo
          @eFoo
          @m
          @cFoo
          class Class {

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @m
            @cFoo
            property

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @m
            @cFoo
            accessor field

            @bFoo
            @aFoo
            @dFoo
            @eFoo
            @m
            @cFoo
            method(
              @bFoo
              @aFoo
              @dFoo
              @eFoo
              @m
              @cFoo
              parameter) {}

          }
        `,
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedContainingFoo',
                elementNamePattern: 'Foo',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedContainingFoo', 'unknown'],
          },
        ],
        errors: duplicate5Times([
          {
            data: {
              rightGroup: 'unsortedContainingFoo',
              leftGroup: 'unknown',
              right: 'cFoo',
              left: 'm',
            },
            messageId: 'unexpectedDecoratorsGroupOrder',
          },
        ]),
      })
    })

    it('supports negative regex patterns in custom groups', async () => {
      await valid({
        code: dedent`
          @iHaveFooInMyName
          @meTooIHaveFoo
          @a
          @b
          class Class {

            @iHaveFooInMyName
            @meTooIHaveFoo
            @a
            @b
            property

            @iHaveFooInMyName
            @meTooIHaveFoo
            @a
            @b
            accessor field

            @iHaveFooInMyName
            @meTooIHaveFoo
            @a
            @b
            method(
              @iHaveFooInMyName
              @meTooIHaveFoo
              @a
              @b
              parameter) {}

          }
        `,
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
      })
    })

    it('removes newlines between and inside groups by default when "newlinesBetween" is 0', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenDecorators',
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
            @a


           @y
          @z

              @b
          class Class {}
        `,
        output: dedent`
            @a
           @b
          @y
              @z
          class Class {}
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
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
            @a


           @y
          @z

              @b
          class Class {}
        `,
        output: dedent`
          @a


           @b
          @y
              @z
          class Class {}
        `,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          @a
          /* docs

           * more
           */
          @b
          class Class {}
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          /* docs

           * more
           */
          @a
          @b
          class Class {}
        `,
        code: dedent`
          @b
          /* docs

           * more
           */
          @a
          class Class {}
        `,
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenDecorators',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          @a /* docs
           * more
           */

          @b
          class Class {}
        `,
        code: dedent`
          @a /* docs
           * more
           */
          @b
          class Class {}
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          @a
          /* docs

           * more
           */
          @b
          class Class {}
        `,
        code: dedent`
          @a
          /* docs

           * more
           */

          @b
          class Class {}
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
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'y', left: 'a' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
            @a


           @y
          @z

              @b
          class Class {}
        `,
        output: dedent`
            @a
           @b
          @y

              @z
          class Class {}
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
        errors: [
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'z', left: 'a' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'y', left: 'z' },
          },
          {
            messageId: 'missedSpacingBetweenDecorators',
            data: { right: 'b', left: 'y' },
          },
        ],
        output: dedent`
            @a

           @y
          @z

              @b
          class Class {}
        `,
        code: dedent`
            @a


           @z
          @y
              @b
          class Class {}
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
            messageId: 'missedSpacingBetweenDecorators',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'c', left: 'b' },
          },
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'd', left: 'c' },
          },
        ],
        output: dedent`
          @a

          @b

          @c
          @d


          @e
          class Class {}
        `,
        code: dedent`
          @a
          @b


          @c

          @d


          @e
          class Class {}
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
              messageId: 'missedSpacingBetweenDecorators',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            @a


            @b
            class Class {}
          `,
          code: dedent`
            @a
            @b
            class Class {}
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
              messageId: 'extraSpacingBetweenDecorators',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            @a
            @b
            class Class {}
          `,
          code: dedent`
            @a

            @b
            class Class {}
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
            @a

            @b
            class Class {}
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
            @a
            @b
            class Class {}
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
            messageId: 'unexpectedDecoratorsGroupOrder',
          },
        ],
        output: dedent`
          @a // Comment after

          @b
          @c
          class Class {}
        `,
        code: dedent`
          @b
          @a // Comment after

          @c
          class Class {}
        `,
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          @a /* a */
          @b /* b */
          class Class {}
        `,
        code: dedent`
          @b /* b */
          @a /* a */
          class Class {}
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          @a
          @b // b
           class Class {}
        `,
        code: dedent`
          @b // b
          @a class Class {}
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          @a // a
          @b // b
          @c // c
          class Class {}
        `,
        code: dedent`
          @a // a
          @c // c
          @b // b
          class Class {}
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          @a /* comment
           */
          @b
          class Class {}
        `,
        code: dedent`
          @b /* comment
           */
          @a
          class Class {}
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
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          @a

          // Partition comment

          @b
          @c
          class Class {}
        `,
        code: dedent`
          @a

          // Partition comment

          @c
          @b
          class Class {}
        `,
      })
    })

    it('allows to use newlinesInside: 1', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '.*',
                groupName: 'group1',
                newlinesInside: 1,
              },
            ],
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenDecorators',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          @a

          @b
          class Class {}
        `,
        code: dedent`
          @a
          @b
          class Class {}
        `,
      })
    })

    it('allows to use newlinesInside: 0', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '.*',
                groupName: 'group1',
                newlinesInside: 0,
              },
            ],
            type: 'alphabetical',
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenDecorators',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          @a
          @b
          class Class {}
        `,
        code: dedent`
          @a

          @b
          class Class {}
        `,
      })
    })

    it('sorts within newline-separated partitions', async () => {
      await invalid({
        output: dedent`
          @a
          @d

          @c

          @b
          @e
          class Class {

            @a
            @d

            @c

            @b
            @e
            property

            @a
            @d

            @c

            @b
            @e
            accessor field

            @a
            @d

            @c

            @b
            @e
            method(
              @a
              @d

              @c

              @b
              @e
              parameter) {}

          }
        `,
        code: dedent`
          @d
          @a

          @c

          @e
          @b
          class Class {

            @d
            @a

            @c

            @e
            @b
            property

            @d
            @a

            @c

            @e
            @b
            accessor field

            @d
            @a

            @c

            @e
            @b
            method(
              @d
              @a

              @c

              @e
              @b
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'd' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'b', left: 'e' },
          },
        ]),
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
          // Ignore this comment

          // A4
          // A3
          /*
           * A2
           */
          // A1
          @a

          /**
           * Ignore this comment as well
           */

          // B1
          @b
          class Class {}
        `,
        code: dedent`
          // Ignore this comment

          // B1
          @b

          /**
           * Ignore this comment as well
           */

          // A4
          // A3
          /*
           * A2
           */
          // A1
          @a
          class Class {}
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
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
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          /* a */ @a
          @b
          class Class {}
        `,
        code: dedent`
          @b
          /* a */ @a
          class Class {}
        `,
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          @Bbb
          @Cc
          @D
          // Part: B
          @Aaaa
          @E
          // Part: C
          // Not partition comment
          @Fff
          @Gg()
          class Class {

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            property

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            accessor field

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            method(
              // Part: A
              // Not partition comment
              @Bbb
              @Cc
              @D
              // Part: B
              @Aaaa
              @E
              // Part: C
              // Not partition comment
              @Fff
              @Gg()
              parameter) {}

          }
        `,
        code: dedent`
          // Part: A
          @Cc
          @D
          // Not partition comment
          @Bbb
          // Part: B
          @Aaaa
          @E
          // Part: C
          @Gg()
          // Not partition comment
          @Fff
          class Class {

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            property

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            accessor field

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            method(
              // Part: A
              @Cc
              @D
              // Not partition comment
              @Bbb
              // Part: B
              @Aaaa
              @E
              // Part: C
              @Gg()
              // Not partition comment
              @Fff
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bbb', left: 'D' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Fff', left: 'Gg' },
          },
        ]),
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
          @c
          // Comment A
          // Part: A
          @a
          /** Comment B */
          @b
          class Class {}
        `,
        code: dedent`
          @c
          // Comment A
          // Part: A
          /** Comment B */
          @b
          @a
          class Class {}
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [{ ...options, partitionByComment: '^Part' }],
      })
    })

    it('treats every comment as partition boundary when set to true', async () => {
      await valid({
        code: dedent`
          // Comment
          @bb
          // Other comment
          @a
          class Class {

            // Comment
            @bb
            // Other comment
            @a
            property

            // Comment
            @bb
            // Other comment
            @a
            accessor field

            // Comment
            @bb
            // Other comment
            @a
            method(
              // Comment
              @bb
              // Other comment
              @a
              parameter) {}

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
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @Bb
          @C
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @Bb
              @C
              /* Other */
              @E
              parameter) {}

          }
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @C
          @Bb
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @C
              @Bb
              /* Other */
              @E
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bb', left: 'C' },
          },
        ]),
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
          @E
          @F
          // I am a partition comment because I don't have f o o
          @A
          @B
          class Class {

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            property

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            accessor field

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            method(
              @E
              @F
              // I am a partition comment because I don't have f o o
              @A
              @B
              parameter) {}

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
        output: dedent`
          /* Comment */
          @A
          @B
          class Class {

            /* Comment */
            @A
            @B
            property

            /* Comment */
            @A
            @B
            accessor field

            /* Comment */
            @A
            @B
            method(
              /* Comment */
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          /* Comment */
          @A
          class Class {

            @B
            /* Comment */
            @A
            property

            @B
            /* Comment */
            @A
            accessor field

            @B
            /* Comment */
            @A
            method(
              @B
              /* Comment */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          // Comment
          @A
          class Class {

            @B
            // Comment
            @A
            property

            @B
            // Comment
            @A
            accessor field

            @B
            // Comment
            @A
            method(
              @B
              // Comment
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          // B
          @B
          // A
          @A
          class Class {

            @C
            // B
            @B
            // A
            @A
            property

            @C
            // B
            @B
            // A
            @A
            accessor field

            @C
            // B
            @B
            // A
            @A
            method(
              @C
              // B
              @B
              // A
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          @B
          // I am a partition comment because I don't have f o o
          @A
          class Class {

            @B
            // I am a partition comment because I don't have f o o
            @A
            property

            @B
            // I am a partition comment because I don't have f o o
            @A
            accessor field

            @B
            // I am a partition comment because I don't have f o o
            @A
            method(
              @B
              // I am a partition comment because I don't have f o o
              @A
              parameter) {}
          }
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
        output: dedent`
          // Comment
          @A
          @B
          class Class {

            // Comment
            @A
            @B
            property

            // Comment
            @A
            @B
            accessor field

            // Comment
            @A
            @B
            method(
              // Comment
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          // Comment
          @A
          class Class {

            @B
            // Comment
            @A
            property

            @B
            // Comment
            @A
            accessor field

            @B
            // Comment
            @A
            method(
              @B
              // Comment
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          /* Comment */
          @A
          class Class {

            @B
            /* Comment */
            @A
            property

            @B
            /* Comment */
            @A
            accessor field

            @B
            /* Comment */
            @A
            method(
              @B
              /* Comment */
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          /* B */
          @B
          /* A */
          @A
          class Class {

            @C
            /* B */
            @B
            /* A */
            @A
            property

            @C
            /* B */
            @B
            /* A */
            @A
            accessor field

            @C
            /* B */
            @B
            /* A */
            @A
            method(
              @C
              /* B */
              @B
              /* A */
              @A
              parameter) {}
          }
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
          @B
          /* I am a partition comment because I don't have f o o */
          @A
          class Class {

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            property

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            accessor field

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            method(
              @B
              /* I am a partition comment because I don't have f o o */
              @A
              parameter) {}
          }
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

    it('sorts decorators with special character trimming', async () => {
      await valid({
        code: dedent`

          @_A
          @B
          @_C
          class Class {

            @_A
            @B
            @_C
            property

            @_A
            @B
            @_C
            accessor field

            @_A
            @B
            @_C
            method(
              @_A
              @B
              @_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('sorts decorators with special character removal', async () => {
      await valid({
        code: dedent`

          @AB
          @A_C
          class Class {

            @AB
            @A_C
            property

            @AB
            @A_C
            accessor field

            @AB
            @A_C
            method(
              @AB
              @A_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
      })
    })

    it('sorts decorators according to locale-specific rules', async () => {
      await valid({
        code: dedent`

          @你好
          @世界
          @a
          @A
          @b
          @B
          class Class {

            @你好
            @世界
            @a
            @A
            @b
            @B
            property

            @你好
            @世界
            @a
            @A
            @b
            @B
            accessor field

            @你好
            @世界
            @a
            @A
            @b
            @B
            method(
              @你好
              @世界
              @a
              @A
              @b
              @B
              parameter) {}

          }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })
  })

  describe('natural', () => {
    let options = {
      type: 'natural',
      order: 'asc',
    } as const

    it('sorts decorators', async () => {
      await valid({
        code: dedent`
          @A
          class Class {

            @A
            property

            @A
            accessor field

            @A
            method(
              @A
              parameter) {}

          }
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          @A
          @B()
          @C
          class Class {

            @A @B() C
            property

            @A @B() C
            accessor field

            @A @B() C
            method(
              @A @B() @C
              parameter) {}

          }
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          @A @B() @C
          class Class {

            @A @B() @C
            property

            @A @B() @C
            accessor field

            @A @B() @C
            method(
              @A
              @B()
              @C
              parameter) {}

          }
        `,
        code: dedent`
          @A @C @B()
          class Class {

            @A @C @B()
            property

            @A @C @B()
            accessor field

            @A @C @B()
            method(
              @A
              @C
              @B()
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [options],
      })
    })

    it('preserves decorator documentation comments', async () => {
      await invalid({
        output: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          /**
           * Comment A
           */
          @A
          @B
          /* Comment C */
          @C
          // Comment D
          @D
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            property

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @A
            @B
            /* Comment C */
            @C
            // Comment D
            @D
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              /**
               * Comment A
               */
              @A
              @B
              /* Comment C */
              @C
              // Comment D
              @D
              parameter) {}

          }
        `,
        code: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          @B
          /**
           * Comment A
           */
          @A
          // Comment D
          @D
          /* Comment C */
          @C
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            property

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            @B
            /**
             * Comment A
             */
            @A
            // Comment D
            @D
            /* Comment C */
            @C
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              @B
              /**
               * Comment A
               */
              @A
              // Comment D
              @D
              /* Comment C */
              @C
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'C', left: 'D' },
          },
        ]),
        options: [options],
      })
    })

    it('sorts decorators with inline comments', async () => {
      await invalid({
        output: dedent`
          @A // Comment A
          @B // Comment B
          class Class {

            @A // Comment A
            @B // Comment B
            property

            @A // Comment A
            @B // Comment B
            accessor field

            @A // Comment A
            @B // Comment B
            method(
              @A // Comment A
              @B // Comment B
              parameter) {}

          }
        `,
        code: dedent`
          @B // Comment B
          @A // Comment A
          class Class {

            @B // Comment B
            @A // Comment A
            property

            @B // Comment B
            @A // Comment A
            accessor field

            @B // Comment B
            @A // Comment A
            method(
              @B // Comment B
              @A // Comment A
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [options],
      })
    })

    it('handles JSDoc comments before decorators correctly', async () => {
      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            // A
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            // A
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            /**
             * A
             */
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            /**
             * A
             */
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @B()
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Not aJSDoc comment
            @A()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            @B()
            // Not aJSDoc comment
            @A()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          @Bbb
          @Cc
          @D
          // Part: B
          @Aaaa
          @E
          // Part: C
          // Not partition comment
          @Fff
          @Gg()
          class Class {

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            property

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            accessor field

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fff
            @Gg()
            method(
              // Part: A
              // Not partition comment
              @Bbb
              @Cc
              @D
              // Part: B
              @Aaaa
              @E
              // Part: C
              // Not partition comment
              @Fff
              @Gg()
              parameter) {}

          }
        `,
        code: dedent`
          // Part: A
          @Cc
          @D
          // Not partition comment
          @Bbb
          // Part: B
          @Aaaa
          @E
          // Part: C
          @Gg()
          // Not partition comment
          @Fff
          class Class {

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            property

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            accessor field

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fff
            method(
              // Part: A
              @Cc
              @D
              // Not partition comment
              @Bbb
              // Part: B
              @Aaaa
              @E
              // Part: C
              @Gg()
              // Not partition comment
              @Fff
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bbb', left: 'D' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Fff', left: 'Gg' },
          },
        ]),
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
          // Comment
          @bb
          // Other comment
          @a
          class Class {

            // Comment
            @bb
            // Other comment
            @a
            property

            // Comment
            @bb
            // Other comment
            @a
            accessor field

            // Comment
            @bb
            // Other comment
            @a
            method(
              // Comment
              @bb
              // Other comment
              @a
              parameter) {}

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
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @Bb
          @C
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @Bb
              @C
              /* Other */
              @E
              parameter) {}

          }
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @C
          @Bb
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @C
              @Bb
              /* Other */
              @E
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bb', left: 'C' },
          },
        ]),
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
          @E
          @F
          // I am a partition comment because I don't have f o o
          @A
          @B
          class Class {

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            property

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            accessor field

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            method(
              @E
              @F
              // I am a partition comment because I don't have f o o
              @A
              @B
              parameter) {}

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
        output: dedent`
          /* Comment */
          @A
          @B
          class Class {

            /* Comment */
            @A
            @B
            property

            /* Comment */
            @A
            @B
            accessor field

            /* Comment */
            @A
            @B
            method(
              /* Comment */
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          /* Comment */
          @A
          class Class {

            @B
            /* Comment */
            @A
            property

            @B
            /* Comment */
            @A
            accessor field

            @B
            /* Comment */
            @A
            method(
              @B
              /* Comment */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          // Comment
          @A
          class Class {

            @B
            // Comment
            @A
            property

            @B
            // Comment
            @A
            accessor field

            @B
            // Comment
            @A
            method(
              @B
              // Comment
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          // B
          @B
          // A
          @A
          class Class {

            @C
            // B
            @B
            // A
            @A
            property

            @C
            // B
            @B
            // A
            @A
            accessor field

            @C
            // B
            @B
            // A
            @A
            method(
              @C
              // B
              @B
              // A
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          @B
          // I am a partition comment because I don't have f o o
          @A
          class Class {

            @B
            // I am a partition comment because I don't have f o o
            @A
            property

            @B
            // I am a partition comment because I don't have f o o
            @A
            accessor field

            @B
            // I am a partition comment because I don't have f o o
            @A
            method(
              @B
              // I am a partition comment because I don't have f o o
              @A
              parameter) {}
          }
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
        output: dedent`
          // Comment
          @A
          @B
          class Class {

            // Comment
            @A
            @B
            property

            // Comment
            @A
            @B
            accessor field

            // Comment
            @A
            @B
            method(
              // Comment
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          // Comment
          @A
          class Class {

            @B
            // Comment
            @A
            property

            @B
            // Comment
            @A
            accessor field

            @B
            // Comment
            @A
            method(
              @B
              // Comment
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          /* Comment */
          @A
          class Class {

            @B
            /* Comment */
            @A
            property

            @B
            /* Comment */
            @A
            accessor field

            @B
            /* Comment */
            @A
            method(
              @B
              /* Comment */
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          /* B */
          @B
          /* A */
          @A
          class Class {

            @C
            /* B */
            @B
            /* A */
            @A
            property

            @C
            /* B */
            @B
            /* A */
            @A
            accessor field

            @C
            /* B */
            @B
            /* A */
            @A
            method(
              @C
              /* B */
              @B
              /* A */
              @A
              parameter) {}
          }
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
          @B
          /* I am a partition comment because I don't have f o o */
          @A
          class Class {

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            property

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            accessor field

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            method(
              @B
              /* I am a partition comment because I don't have f o o */
              @A
              parameter) {}
          }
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

    it('sorts decorators with special character trimming', async () => {
      await valid({
        code: dedent`

          @_A
          @B
          @_C
          class Class {

            @_A
            @B
            @_C
            property

            @_A
            @B
            @_C
            accessor field

            @_A
            @B
            @_C
            method(
              @_A
              @B
              @_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('sorts decorators with special character removal', async () => {
      await valid({
        code: dedent`

          @AB
          @A_C
          class Class {

            @AB
            @A_C
            property

            @AB
            @A_C
            accessor field

            @AB
            @A_C
            method(
              @AB
              @A_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
      })
    })

    it('sorts decorators according to locale-specific rules', async () => {
      await valid({
        code: dedent`

          @你好
          @世界
          @a
          @A
          @b
          @B
          class Class {

            @你好
            @世界
            @a
            @A
            @b
            @B
            property

            @你好
            @世界
            @a
            @A
            @b
            @B
            accessor field

            @你好
            @世界
            @a
            @A
            @b
            @B
            method(
              @你好
              @世界
              @a
              @A
              @b
              @B
              parameter) {}

          }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })
  })

  describe('line-length', () => {
    let options = {
      type: 'line-length',
      order: 'desc',
    } as const

    it('sorts decorators', async () => {
      await valid({
        code: dedent`
          @A
          class Class {

            @A
            property

            @A
            accessor field

            @A
            method(
              @A
              parameter) {}

          }
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          @AAA
          @B()
          @C
          class Class {

            @AAA @B() C
            property

            @AAA @B() C
            accessor field

            @AAA @B() C
            method(
              @AAA @B() @C
              parameter) {}

          }
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          @AAA @B() @C
          class Class {

            @AAA @B() @C
            property

            @AAA @B() @C
            accessor field

            @AAA @B() @C
            method(
              @AAA
              @B()
              @C
              parameter) {}

          }
        `,
        code: dedent`
          @AAA @C @B()
          class Class {

            @AAA @C @B()
            property

            @AAA @C @B()
            accessor field

            @AAA @C @B()
            method(
              @AAA
              @C
              @B()
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [options],
      })
    })

    it('preserves decorator documentation comments', async () => {
      await invalid({
        output: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          /**
           * Comment A
           */
          @AAAA
          @BBB
          /* Comment C */
          @CC
          // Comment D
          @D
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @AAAA
            @BBB
            /* Comment C */
            @CC
            // Comment D
            @D
            property

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @AAAA
            @BBB
            /* Comment C */
            @CC
            // Comment D
            @D
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            /**
             * Comment A
             */
            @AAAA
            @BBB
            /* Comment C */
            @CC
            // Comment D
            @D
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              /**
               * Comment A
               */
              @AAAA
              @BBB
              /* Comment C */
              @CC
              // Comment D
              @D
              parameter) {}

          }
        `,
        code: dedent`
          /**
           * JSDoc comment that shouldn't move
           */
          @BBB
          /**
           * Comment A
           */
          @AAAA
          // Comment D
          @D
          /* Comment C */
          @CC
          class Class {

            /**
             * JSDoc comment that shouldn't move
             */
            @BBB
            /**
             * Comment A
             */
            @AAAA
            // Comment D
            @D
            /* Comment C */
            @CC
            property

            /**
             * JSDoc comment that shouldn't move
             */
            @BBB
            /**
             * Comment A
             */
            @AAAA
            // Comment D
            @D
            /* Comment C */
            @CC
            accessor field

            /**
             * JSDoc comment that shouldn't move
             */
            @BBB
            /**
             * Comment A
             */
            @AAAA
            // Comment D
            @D
            /* Comment C */
            @CC
            method(
              /**
               * JSDoc comment that shouldn't move
               */
              @BBB
              /**
               * Comment A
               */
              @AAAA
              // Comment D
              @D
              /* Comment C */
              @CC
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AAAA', left: 'BBB' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'CC', left: 'D' },
          },
        ]),
        options: [options],
      })
    })

    it('sorts decorators with inline comments', async () => {
      await invalid({
        output: dedent`
          @AA // Comment A
          @B // Comment B
          class Class {

            @AA // Comment A
            @B // Comment B
            property

            @AA // Comment A
            @B // Comment B
            accessor field

            @AA // Comment A
            @B // Comment B
            method(
              @AA // Comment A
              @B // Comment B
              parameter) {}

          }
        `,
        code: dedent`
          @B // Comment B
          @AA // Comment A
          class Class {

            @B // Comment B
            @AA // Comment A
            property

            @B // Comment B
            @AA // Comment A
            accessor field

            @B // Comment B
            @AA // Comment A
            method(
              @B // Comment B
              @AA // Comment A
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ]),
        options: [options],
      })
    })

    it('handles JSDoc comments before decorators correctly', async () => {
      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            // A
            @AA()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            // A
            @AA()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            /**
             * A
             */
            @AA()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Should not move
            /**
             * JSDoc comment
             */
            @B()
            /**
             * A
             */
            @AA()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @AA()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            // Shouldn't move
            /** JSDoc comment */
            @B()
            @AA()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })

      await invalid({
        output: dedent`
          class Class {
            // Not aJSDoc comment
            @AA()
            @B()
            foo: number;
          }
        `,
        code: dedent`
          class Class {
            @B()
            // Not aJSDoc comment
            @AA()
            foo: number;
          }
        `,
        errors: [
          {
            messageId: 'unexpectedDecoratorsOrder',
          },
        ],
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          @Bbb
          @Cc
          @D
          // Part: B
          @Aaaa
          @E
          // Part: C
          // Not partition comment
          @Fffff
          @Gg()
          class Class {

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fffff
            @Gg()
            property

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fffff
            @Gg()
            accessor field

            // Part: A
            // Not partition comment
            @Bbb
            @Cc
            @D
            // Part: B
            @Aaaa
            @E
            // Part: C
            // Not partition comment
            @Fffff
            @Gg()
            method(
              // Part: A
              // Not partition comment
              @Bbb
              @Cc
              @D
              // Part: B
              @Aaaa
              @E
              // Part: C
              // Not partition comment
              @Fffff
              @Gg()
              parameter) {}

          }
        `,
        code: dedent`
          // Part: A
          @Cc
          @D
          // Not partition comment
          @Bbb
          // Part: B
          @Aaaa
          @E
          // Part: C
          @Gg()
          // Not partition comment
          @Fffff
          class Class {

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fffff
            property

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fffff
            accessor field

            // Part: A
            @Cc
            @D
            // Not partition comment
            @Bbb
            // Part: B
            @Aaaa
            @E
            // Part: C
            @Gg()
            // Not partition comment
            @Fffff
            method(
              // Part: A
              @Cc
              @D
              // Not partition comment
              @Bbb
              // Part: B
              @Aaaa
              @E
              // Part: C
              @Gg()
              // Not partition comment
              @Fffff
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bbb', left: 'D' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Fffff', left: 'Gg' },
          },
        ]),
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
          // Comment
          @bb
          // Other comment
          @a
          class Class {

            // Comment
            @bb
            // Other comment
            @a
            property

            // Comment
            @bb
            // Other comment
            @a
            accessor field

            // Comment
            @bb
            // Other comment
            @a
            method(
              // Comment
              @bb
              // Other comment
              @a
              parameter) {}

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
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @Bb
          @C
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @Bb
            @C
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @Bb
              @C
              /* Other */
              @E
              parameter) {}

          }
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          @D
          // Part: B
          @Aaa
          @C
          @Bb
          /* Other */
          @E
          class Class {

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            property

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            accessor field

            /* Partition Comment */
            // Part: A
            @D
            // Part: B
            @Aaa
            @C
            @Bb
            /* Other */
            @E
            method(
              /* Partition Comment */
              // Part: A
              @D
              // Part: B
              @Aaa
              @C
              @Bb
              /* Other */
              @E
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'Bb', left: 'C' },
          },
        ]),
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
          @E
          @F
          // I am a partition comment because I don't have f o o
          @A
          @B
          class Class {

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            property

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            accessor field

            @E
            @F
            // I am a partition comment because I don't have f o o
            @A
            @B
            method(
              @E
              @F
              // I am a partition comment because I don't have f o o
              @A
              @B
              parameter) {}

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
        output: dedent`
          /* Comment */
          @AA
          @B
          class Class {

            /* Comment */
            @AA
            @B
            property

            /* Comment */
            @AA
            @B
            accessor field

            /* Comment */
            @AA
            @B
            method(
              /* Comment */
              @AA
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          /* Comment */
          @AA
          class Class {

            @B
            /* Comment */
            @AA
            property

            @B
            /* Comment */
            @AA
            accessor field

            @B
            /* Comment */
            @AA
            method(
              @B
              /* Comment */
              @AA
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('uses line comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          // Comment
          @A
          class Class {

            @B
            // Comment
            @A
            property

            @B
            // Comment
            @A
            accessor field

            @B
            // Comment
            @A
            method(
              @B
              // Comment
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: true,
            },
          },
        ],
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          // B
          @B
          // A
          @A
          class Class {

            @C
            // B
            @B
            // A
            @A
            property

            @C
            // B
            @B
            // A
            @A
            accessor field

            @C
            // B
            @B
            // A
            @A
            method(
              @C
              // B
              @B
              // A
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['A', 'B'],
            },
          },
        ],
      })
    })

    it('supports regex patterns for line comments', async () => {
      await valid({
        code: dedent`
          @B
          // I am a partition comment because I don't have f o o
          @A
          class Class {

            @B
            // I am a partition comment because I don't have f o o
            @A
            property

            @B
            // I am a partition comment because I don't have f o o
            @A
            accessor field

            @B
            // I am a partition comment because I don't have f o o
            @A
            method(
              @B
              // I am a partition comment because I don't have f o o
              @A
              parameter) {}
          }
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
        output: dedent`
          // Comment
          @AA
          @B
          class Class {

            // Comment
            @AA
            @B
            property

            // Comment
            @AA
            @B
            accessor field

            // Comment
            @AA
            @B
            method(
              // Comment
              @AA
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          // Comment
          @AA
          class Class {

            @B
            // Comment
            @AA
            property

            @B
            // Comment
            @AA
            accessor field

            @B
            // Comment
            @AA
            method(
              @B
              // Comment
              @AA
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AA', left: 'B' },
          },
        ]),
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('uses block comments as partition boundaries', async () => {
      await valid({
        code: dedent`
          @B
          /* Comment */
          @A
          class Class {

            @B
            /* Comment */
            @A
            property

            @B
            /* Comment */
            @A
            accessor field

            @B
            /* Comment */
            @A
            method(
              @B
              /* Comment */
              @A
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            partitionByComment: {
              block: true,
            },
          },
        ],
      })
    })

    it('matches specific block comment patterns', async () => {
      await valid({
        code: dedent`
          @C
          /* B */
          @B
          /* A */
          @A
          class Class {

            @C
            /* B */
            @B
            /* A */
            @A
            property

            @C
            /* B */
            @B
            /* A */
            @A
            accessor field

            @C
            /* B */
            @B
            /* A */
            @A
            method(
              @C
              /* B */
              @B
              /* A */
              @A
              parameter) {}
          }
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
          @B
          /* I am a partition comment because I don't have f o o */
          @A
          class Class {

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            property

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            accessor field

            @B
            /* I am a partition comment because I don't have f o o */
            @A
            method(
              @B
              /* I am a partition comment because I don't have f o o */
              @A
              parameter) {}
          }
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

    it('sorts decorators with special character trimming', async () => {
      await valid({
        code: dedent`

          @_AAA
          @BBB
          @_C
          class Class {

            @_AAA
            @BBB
            @_C
            property

            @_AAA
            @BBB
            @_C
            accessor field

            @_AAA
            @BBB
            @_C
            method(
              @_AAA
              @BBB
              @_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
      })
    })

    it('sorts decorators with special character removal', async () => {
      await valid({
        code: dedent`

          @ABC
          @A_C
          class Class {

            @ABC
            @A_C
            property

            @ABC
            @A_C
            accessor field

            @ABC
            @A_C
            method(
              @ABC
              @A_C
              parameter) {}

          }
        `,
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
      })
    })

    it('sorts decorators according to locale-specific rules', async () => {
      await valid({
        code: dedent`

          @你好
          @世界
          @a
          @A
          @b
          @B
          class Class {

            @你好
            @世界
            @a
            @A
            @b
            @B
            property

            @你好
            @世界
            @a
            @A
            @b
            @B
            accessor field

            @你好
            @世界
            @a
            @A
            @b
            @B
            method(
              @你好
              @世界
              @a
              @A
              @b
              @B
              parameter) {}

          }
        `,
        options: [{ ...options, locales: 'zh-CN' }],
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

    it('sorts decorators', async () => {
      await valid({
        code: dedent`
          @A
          class Class {

            @A
            property

            @A
            accessor field

            @A
            method(
              @A
              parameter) {}

          }
        `,
        options: [options],
      })

      await valid({
        code: dedent`
          @A
          @B()
          @C
          class Class {

            @A @B() C
            property

            @A @B() C
            accessor field

            @A @B() C
            method(
              @A @B() @C
              parameter) {}

          }
        `,
        options: [options],
      })

      await invalid({
        output: dedent`
          @A @B() @C
          class Class {

            @A @B() @C
            property

            @A @B() @C
            accessor field

            @A @B() @C
            method(
              @A
              @B()
              @C
              parameter) {}

          }
        `,
        code: dedent`
          @A @C @B()
          class Class {

            @A @C @B()
            property

            @A @C @B()
            accessor field

            @A @C @B()
            method(
              @A
              @C
              @B()
              parameter) {}

          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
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
        output: dedent`
          @AA
          @BB
          @A
          @B
          class Class {

            @AA
            @BB
            @A
            @B
            property

            @AA
            @BB
            @A
            @B
            accessor field

            @AA
            @BB
            @A
            @B
            method(
              @AA
              @BB
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          @BB
          @A
          @AA
          class Class {

            @B
            @BB
            @A
            @AA
            property

            @B
            @BB
            @A
            @AA
            accessor field

            @B
            @BB
            @A
            @AA
            method(
              @B
              @BB
              @A
              @AA
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'A',
                groupName: 'A',
              },
              {
                elementNamePattern: 'B',
                groupName: 'B',
              },
            ],
            groups: [['A', 'B'], 'unknown'],
          },
        ],
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'BB', left: 'B' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AA', left: 'A' },
          },
        ]),
      })
    })

    it('fallback sorts by subgroup order through overriding groups option', async () => {
      await invalid({
        output: dedent`
          @AA
          @BB
          @A
          @B
          class Class {

            @AA
            @BB
            @A
            @B
            property

            @AA
            @BB
            @A
            @B
            accessor field

            @AA
            @BB
            @A
            @B
            method(
              @AA
              @BB
              @A
              @B
              parameter) {}
          }
        `,
        code: dedent`
          @B
          @BB
          @A
          @AA
          class Class {

            @B
            @BB
            @A
            @AA
            property

            @B
            @BB
            @A
            @AA
            accessor field

            @B
            @BB
            @A
            @AA
            method(
              @B
              @BB
              @A
              @AA
              parameter) {}
          }
        `,
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: 'A',
                groupName: 'A',
              },
              {
                elementNamePattern: 'B',
                groupName: 'B',
              },
            ],
            groups: [{ group: ['A', 'B'], newlinesInside: 0 }, 'unknown'],
          },
        ],
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'BB', left: 'B' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'AA', left: 'A' },
          },
        ]),
      })
    })
  })

  describe('unsorted', () => {
    let options = {
      type: 'unsorted',
      order: 'asc',
    } as const

    it('accepts decorators in any order when sorting is disabled', async () => {
      await valid({
        code: dedent`
          @B
          @C
          @A
          class Class {

            @B
            @C
            @A
            property

            @B
            @C
            @A
            accessor field

            @B
            @C
            @A
            method(
              @B
              @C
              @A
              parameter) {}
          }
        `,
        options: [options],
      })
    })
  })

  describe('misc', () => {
    it('validates the JSON schema', async () => {
      await expect(
        validateRuleJsonSchema(rule.meta.schema),
      ).resolves.not.toThrow()
    })

    it('defaults to alphabetical ascending order', async () => {
      await valid({
        code: dedent`
          @AA
          @B
          @EEE
          @F
          class Class {
          }
        `,
      })
    })

    it('allows disabling decorator sorting on classes', async () => {
      await valid({
        options: [
          {
            sortOnClasses: false,
          },
        ],
        code: dedent`
          @B
          @A
          class Class {}
        `,
      })
    })

    it('allows disabling decorator sorting on accessors', async () => {
      await valid({
        code: dedent`
          class Class {

            @B
            @A
            accessor field

          }
        `,
        options: [
          {
            sortOnAccessors: false,
          },
        ],
      })
    })

    it('allows disabling decorator sorting on properties', async () => {
      await valid({
        code: dedent`
          class Class {

            @B
            @A
            property

          }
        `,
        options: [
          {
            sortOnProperties: false,
          },
        ],
      })
    })

    it('allows disabling decorator sorting on methods', async () => {
      await valid({
        code: dedent`
          class Class {

            @B
            @A
            method() {}

          }
        `,
        options: [
          {
            sortOnMethods: false,
          },
        ],
      })
    })

    it('allows disabling decorator sorting on parameters', async () => {
      await valid({
        code: dedent`
          class Class {

            method(
              @B
              @A
              parameter) {}

          }
        `,
        options: [
          {
            sortOnParameters: false,
          },
        ],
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
          @CCC
          @BB
          @A
          class Class {

            @CCC
            @BB
            @A
            property

            @CCC
            @BB
            @A
            accessor field

            @CCC
            @BB
            @A
            method(
              @CCC
              @BB
              @A
              parameter) {}
          }
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          @A
          @BB
          @CCC
          class Class {

            @A
            @BB
            @CCC
            property

            @A
            @BB
            @CCC
            accessor field

            @A
            @BB
            @CCC
            method(
              @A
              @BB
              @CCC
              parameter) {}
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
            @A
            @BB
            @CCC
            class Class {

              @A
              @BB
              @CCC
              property

              @A
              @BB
              @CCC
              accessor field

              @A
              @BB
              @CCC
              method(
                @A
                @BB
                @CCC
                parameter) {}
            }
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          @A
          @BB
          @CCC
          class Class {

            @A
            @BB
            @CCC
            property

            @A
            @BB
            @CCC
            accessor field

            @A
            @BB
            @CCC
            method(
              @A
              @BB
              @CCC
              parameter) {}
          }
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('sorts decorators with eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          @A // eslint-disable-line
          class Class {

            @B
            @C
            @A // eslint-disable-line
            property

            @B
            @C
            @A // eslint-disable-line
            accessor field

            @B
            @C
            @A // eslint-disable-line
            method(
              @B
              @C
              @A // eslint-disable-line
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          @A // eslint-disable-line
          class Class {

            @C
            @B
            @A // eslint-disable-line
            property

            @C
            @B
            @A // eslint-disable-line
            accessor field

            @C
            @B
            @A // eslint-disable-line
            method(
              @C
              @B
              @A // eslint-disable-line
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with eslint-disable-line comments and partitions', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          @A // eslint-disable-line
          @D
          class Class {

            @B
            @C
            @A // eslint-disable-line
            @D
            property

            @B
            @C
            @A // eslint-disable-line
            @D
            accessor field

            @B
            @C
            @A // eslint-disable-line
            @D
            method(
              @B
              @C
              @A // eslint-disable-line
              @D
              parameter) {}
          }
        `,
        code: dedent`
          @D
          @C
          @A // eslint-disable-line
          @B
          class Class {

            @D
            @C
            @A // eslint-disable-line
            @B
            property

            @D
            @C
            @A // eslint-disable-line
            @B
            accessor field

            @D
            @C
            @A // eslint-disable-line
            @B
            method(
              @D
              @C
              @A // eslint-disable-line
              @B
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'C', left: 'D' },
          },
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'A' },
          },
        ]),
        options: [
          {
            partitionByComment: true,
          },
        ],
      })
    })

    it('sorts decorators with eslint-disable-next-line block comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          /* eslint-disable-next-line */
          @A
          class Class {

            @B
            @C
            /* eslint-disable-next-line */
            @A
            property

            @B
            @C
            /* eslint-disable-next-line */
            @A
            accessor field

            @B
            @C
            /* eslint-disable-next-line */
            @A
            method(
              @B
              @C
              /* eslint-disable-next-line */
              @A
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          /* eslint-disable-next-line */
          @A
          class Class {

            @C
            @B
            /* eslint-disable-next-line */
            @A
            property

            @C
            @B
            /* eslint-disable-next-line */
            @A
            accessor field

            @C
            @B
            /* eslint-disable-next-line */
            @A
            method(
              @C
              @B
              /* eslint-disable-next-line */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with inline eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          @A /* eslint-disable-line */
          class Class {

            @B
            @C
            @A /* eslint-disable-line */
            property

            @B
            @C
            @A /* eslint-disable-line */
            accessor field

            @B
            @C
            @A /* eslint-disable-line */
            method(
              @B
              @C
              @A /* eslint-disable-line */
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          @A /* eslint-disable-line */
          class Class {

            @C
            @B
            @A /* eslint-disable-line */
            property

            @C
            @B
            @A /* eslint-disable-line */
            accessor field

            @C
            @B
            @A /* eslint-disable-line */
            method(
              @C
              @B
              @A /* eslint-disable-line */
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with rule-specific eslint-disable-next-line comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          // eslint-disable-next-line rule-to-test/sort-decorators
          @A
          class Class {

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            property

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            accessor field

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            method(
              @B
              @C
              // eslint-disable-next-line rule-to-test/sort-decorators
              @A
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          // eslint-disable-next-line rule-to-test/sort-decorators
          @A
          class Class {

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            property

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            accessor field

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators
            @A
            method(
              @C
              @B
              // eslint-disable-next-line rule-to-test/sort-decorators
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with eslint-disable/enable block comments', async () => {
      await invalid({
        output: dedent`
          @A
          @D
          /* eslint-disable */
          @C
          @B
          // Shouldn't move
          /* eslint-enable */
          @E
          class Class {

            @A
            @D
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            property

            @A
            @D
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            accessor field

            @A
            @D
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            method(
              @A
              @D
              /* eslint-disable */
              @C
              @B
              // Shouldn't move
              /* eslint-enable */
              @E
              parameter) {}
          }
        `,
        code: dedent`
          @D
          @E
          /* eslint-disable */
          @C
          @B
          // Shouldn't move
          /* eslint-enable */
          @A
          class Class {

            @D
            @E
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            property

            @D
            @E
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            accessor field

            @D
            @E
            /* eslint-disable */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            method(
              @D
              @E
              /* eslint-disable */
              @C
              @B
              // Shouldn't move
              /* eslint-enable */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with rule-specific eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          @A // eslint-disable-line rule-to-test/sort-decorators
          class Class {

            @B
            @C
            @A // eslint-disable-line rule-to-test/sort-decorators
            property

            @B
            @C
            @A // eslint-disable-line rule-to-test/sort-decorators
            accessor field

            @B
            @C
            @A // eslint-disable-line rule-to-test/sort-decorators
            method(
              @B
              @C
              @A // eslint-disable-line rule-to-test/sort-decorators
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          @A // eslint-disable-line rule-to-test/sort-decorators
          class Class {

            @C
            @B
            @A // eslint-disable-line rule-to-test/sort-decorators
            property

            @C
            @B
            @A // eslint-disable-line rule-to-test/sort-decorators
            accessor field

            @C
            @B
            @A // eslint-disable-line rule-to-test/sort-decorators
            method(
              @C
              @B
              @A // eslint-disable-line rule-to-test/sort-decorators
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with rule-specific eslint-disable-next-line block comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          /* eslint-disable-next-line rule-to-test/sort-decorators */
          @A
          class Class {

            @B
            @C
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            property

            @B
            @C
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            accessor field

            @B
            @C
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            method(
              @B
              @C
              /* eslint-disable-next-line rule-to-test/sort-decorators */
              @A
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          /* eslint-disable-next-line rule-to-test/sort-decorators */
          @A
          class Class {

            @C
            @B
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            property

            @C
            @B
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            accessor field

            @C
            @B
            /* eslint-disable-next-line rule-to-test/sort-decorators */
            @A
            method(
              @C
              @B
              /* eslint-disable-next-line rule-to-test/sort-decorators */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with inline rule-specific eslint-disable-line comments', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          @A /* eslint-disable-line rule-to-test/sort-decorators */
          class Class {

            @B
            @C
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            property

            @B
            @C
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            accessor field

            @B
            @C
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            method(
              @B
              @C
              @A /* eslint-disable-line rule-to-test/sort-decorators */
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          @A /* eslint-disable-line rule-to-test/sort-decorators */
          class Class {

            @C
            @B
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            property

            @C
            @B
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            accessor field

            @C
            @B
            @A /* eslint-disable-line rule-to-test/sort-decorators */
            method(
              @C
              @B
              @A /* eslint-disable-line rule-to-test/sort-decorators */
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })
    })

    it('sorts decorators with rule-specific eslint-disable/enable blocks', async () => {
      await invalid({
        output: dedent`
          @A
          @D
          /* eslint-disable rule-to-test/sort-decorators */
          @C
          @B
          // Shouldn't move
          /* eslint-enable */
          @E
          class Class {

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            property

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            accessor field

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @E
            method(
              @A
              @D
              /* eslint-disable rule-to-test/sort-decorators */
              @C
              @B
              // Shouldn't move
              /* eslint-enable */
              @E
              parameter) {}
          }
        `,
        code: dedent`
          @D
          @E
          /* eslint-disable rule-to-test/sort-decorators */
          @C
          @B
          // Shouldn't move
          /* eslint-enable */
          @A
          class Class {

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            property

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            accessor field

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators */
            @C
            @B
            // Shouldn't move
            /* eslint-enable */
            @A
            method(
              @D
              @E
              /* eslint-disable rule-to-test/sort-decorators */
              @C
              @B
              // Shouldn't move
              /* eslint-enable */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [{}],
      })
    })

    it('preserves decorator order with eslint-disable-next-line comments', async () => {
      await valid({
        code: dedent`
          @B
          @C
          // eslint-disable-next-line
          @A
          class Class {

            @B
            @C
            // eslint-disable-next-line
            @A
            property

            @B
            @C
            // eslint-disable-next-line
            @A
            accessor field

            @B
            @C
            // eslint-disable-next-line
            @A
            method(
              @B
              @C
              // eslint-disable-next-line
              @A
              parameter) {}
          }
        `,
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          @B
          @C
          // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
          @A
          class Class {

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            property

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            accessor field

            @B
            @C
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            method(
              @B
              @C
              // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
              @A
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
          @A
          class Class {

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            property

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            accessor field

            @C
            @B
            // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
            @A
            method(
              @C
              @B
              // eslint-disable-next-line rule-to-test/sort-decorators -- Pinned.
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })

      await invalid({
        output: dedent`
          @B
          @C
          @A // eslint-disable-line -- Pinned.
          class Class {

            @B
            @C
            @A // eslint-disable-line -- Pinned.
            property

            @B
            @C
            @A // eslint-disable-line -- Pinned.
            accessor field

            @B
            @C
            @A // eslint-disable-line -- Pinned.
            method(
              @B
              @C
              @A // eslint-disable-line -- Pinned.
              parameter) {}
          }
        `,
        code: dedent`
          @C
          @B
          @A // eslint-disable-line -- Pinned.
          class Class {

            @C
            @B
            @A // eslint-disable-line -- Pinned.
            property

            @C
            @B
            @A // eslint-disable-line -- Pinned.
            accessor field

            @C
            @B
            @A // eslint-disable-line -- Pinned.
            method(
              @C
              @B
              @A // eslint-disable-line -- Pinned.
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'B', left: 'C' },
          },
        ]),
        options: [{}],
      })

      await invalid({
        output: dedent`
          @A
          @D
          /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
          @C
          @B
          // Shouldn't move
          /* eslint-enable rule-to-test/sort-decorators -- Done. */
          @E
          class Class {

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @E
            property

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @E
            accessor field

            @A
            @D
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @E
            method(
              @A
              @D
              /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
              @C
              @B
              // Shouldn't move
              /* eslint-enable rule-to-test/sort-decorators -- Done. */
              @E
              parameter) {}
          }
        `,
        code: dedent`
          @D
          @E
          /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
          @C
          @B
          // Shouldn't move
          /* eslint-enable rule-to-test/sort-decorators -- Done. */
          @A
          class Class {

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @A
            property

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @A
            accessor field

            @D
            @E
            /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
            @C
            @B
            // Shouldn't move
            /* eslint-enable rule-to-test/sort-decorators -- Done. */
            @A
            method(
              @D
              @E
              /* eslint-disable rule-to-test/sort-decorators -- Pinned. */
              @C
              @B
              // Shouldn't move
              /* eslint-enable rule-to-test/sort-decorators -- Done. */
              @A
              parameter) {}
          }
        `,
        errors: duplicate5Times([
          {
            messageId: 'unexpectedDecoratorsOrder',
            data: { right: 'A', left: 'B' },
          },
        ]),
        options: [{}],
      })
    })

    describe('oxlint', () => {
      oxlintRuleTester.run('supports oxlint', {
        invalid: [
          {
            output: dedent`
              @A
              @B
              class Foo {

                @A
                @B
                property

                @A
                @B
                accessor field

                @A
                @B
                method(
                  @A
                  @B
                  parameter) {}
              }
            `,
            code: dedent`
              @B
              @A
              class Foo {

                @B
                @A
                property

                @B
                @A
                accessor field

                @B
                @A
                method(
                  @B
                  @A
                  parameter) {}
              }
            `,
            errors: duplicate5Times([
              {
                messageId: 'unexpectedDecoratorsOrder',
                data: { right: 'A', left: 'B' },
              },
            ]) as RuleTester.Error[],
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              @A
              @B
              class Foo {

                @A
                @B
                property

                @A
                @B
                accessor field

                @A
                @B
                method(
                  @A
                  @B
                  parameter) {}
              }
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})

function duplicate5Times(
  errors: TestCaseError<
    | 'unexpectedDecoratorsGroupOrder'
    | 'missedSpacingBetweenDecorators'
    | 'unexpectedDecoratorsOrder'
  >[],
): TestCaseError<
  | 'unexpectedDecoratorsGroupOrder'
  | 'missedSpacingBetweenDecorators'
  | 'unexpectedDecoratorsOrder'
>[] {
  return Array.from({ length: 5 }, () => errors).flat()
}
