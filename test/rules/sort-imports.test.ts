import type {
  RuleListener,
  RuleContext,
} from '@typescript-eslint/utils/ts-eslint'

import { createRuleTester } from 'eslint-vitest-rule-tester'
import typescriptParser from '@typescript-eslint/parser'
import { describe, expect, it, vi } from 'vitest'
import { fileURLToPath } from 'node:url'
import dedent from 'dedent'

import type { Options } from '../../rules/sort-imports/types'
import type { MessageId } from '../../rules/sort-imports'

import { mockReadClosestTsConfigByPathWith } from './mock-read-closest-ts-config-by-path-with'
import * as getTypescriptImportUtilities from '../../utils/tsconfig/get-typescript-import'
import { validateRuleJsonSchema } from '../utils/validate-rule-json-schema'
import { buildOxlintRuleTester } from './build-oxlint-rule-tester'
import { Alphabet } from '../../utils/alphabet'
import rule from '../../rules/sort-imports'

describe('sort-imports', () => {
  let { invalid, valid } = createRuleTester({
    parser: typescriptParser,
    name: 'sort-imports',
    rule,
  })
  let oxlintRuleTester = buildOxlintRuleTester(rule)

  describe('alphabetical', () => {
    let options = {
      type: 'alphabetical',
      order: 'asc',
    } as const

    it('sorts imports by module name', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        code: dedent`
          import { b1 } from 'b'
          import { a1, a2 } from 'a'
        `,
        options: [options],
      })
    })

    it('groups and sorts imports by type and source', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e1 } from 'e/a'
          import { e2 } from 'e/b'
          import fs from 'fs'
          import path from 'path'

          import type { I } from '~/i'

          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import type { D } from './d'
          import type { H } from './index.d.ts'

          import a from '.'
          import h from '../../h'
          import { j } from '../j'
          import { K, L, M } from '../k'
          import './style.css'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: 'e/a', left: 'e/b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'type-internal',
              leftGroup: 'value-internal',
              right: '~/i',
              left: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './d', left: '~/i' },
          },
          {
            data: {
              rightGroup: 'value-builtin',
              leftGroup: 'type-sibling',
              left: './d',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: { right: '../../h', left: '../f' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'value-parent',
              rightGroup: 'type-index',
              right: './index.d.ts',
              left: '../../h',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'type-import',
              leftGroup: 'value-index',
              right: 't',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './style.css', left: 't' },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e1 } from 'e/a'
          import { e2 } from 'e/b'
          import fs from 'fs'
          import path from 'path'

          import type { I } from '~/i'

          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import type { D } from './d'
          import type { H } from './index.d.ts'

          import a from '.'
          import h from '../../h'
          import './style.css'
          import { j } from '../j'
          import { K, L, M } from '../k'
        `,
        code: dedent`
          import { c1, c2, c3, c4 } from 'c'
          import { e2 } from 'e/b'
          import { e1 } from 'e/a'
          import path from 'path'

          import { b1, b2 } from '~/b'
          import type { I } from '~/i'
          import type { D } from './d'
          import fs from 'fs'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import h from '../../h'
          import type { H } from './index.d.ts'

          import a from '.'
          import type { T } from 't'
          import './style.css'
          import { j } from '../j'
          import { K, L, M } from '../k'
        `,
        options: [options],
      })
    })

    it('sorts imports without spacing between groups when configured', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { b1, b2 } from '~/b'
          import { c1, c2, c3 } from '~/c'
          import d from '.'
          import { e1, e2, e3 } from '../../e'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-index',
              right: 'a',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'type-import',
              left: '~/c',
              right: 't',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'value-internal',
              leftGroup: 'value-parent',
              left: '../../e',
              right: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import d from '.'
          import { a1, a2, a3 } from 'a'
          import { c1, c2, c3 } from '~/c'

          import type { T } from 't'
          import { e1, e2, e3 } from '../../e'

          import { b1, b2 } from '~/b'
        `,
        output: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { b1, b2 } from '~/b'
          import { c1, c2, c3 } from '~/c'
          import d from '.'
          import { e1, e2, e3 } from '../../e'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })
    })

    it('removes extra spacing between import groups', async () => {
      await valid({
        code: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/d', left: '~/c' },
          },
        ],
        code: dedent`
          import { A } from 'a'


          import b from '~/b'
          import c from '~/c'

          import d from '~/d'
        `,
        output: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })
    })

    it('handles TypeScript import-equals syntax correctly', async () => {
      await valid({
        code: dedent`
          import type T = require("T")

          import { A } from 'a'
          import c = require('c/c')

          import { B } from '../b'

          import log = console.log
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../b', left: 'a' },
          },
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'value-external',
              left: 'console.log',
              right: 'c/c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import type T = require("T")

          import { A } from 'a'
          import c = require('c/c')

          import { B } from '../b'

          import log = console.log
        `,
        code: dedent`
          import type T = require("T")

          import { A } from 'a'
          import { B } from '../b'

          import log = console.log
          import c = require('c/c')
        `,
        options: [options],
      })
    })

    it('groups all type imports together when specific type groups not configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'
          import type { U } from '~/u'
          import type { V } from 'v'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              left: '../t',
              right: '~/u',
            },
            messageId: 'extraSpacingBetweenImports',
          },
          {
            data: {
              left: '~/u',
              right: 'v',
            },
            messageId: 'extraSpacingBetweenImports',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'

          import type { U } from '~/u'

          import type { V } from 'v'
        `,
        output: dedent`
          import type { T } from '../t'
          import type { U } from '~/u'
          import type { V } from 'v'
        `,
      })
    })

    it('preserves inline comments during sorting', async () => {
      await valid({
        code: dedent`
          import { a } from 'a'
          import { b1, b2 } from 'b' // Comment
          import { c } from 'c'
        `,
        options: [options],
      })
    })

    it('ignores comments when calculating spacing between imports', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          // @ts-expect-error missing types
          import { t } from 't'
        `,
        options: [options],
      })
    })

    it('stops grouping imports when other statements appear between them', async () => {
      await valid({
        code: dedent`
          import type { V } from 'v'

          export type { U } from 'u'

          import type { T1, T2 } from 't'
        `,
        options: [options],
      })
    })

    it('groups style imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'

          import styles from '../s.css'
          import './t.css'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'style'],
          },
        ],
      })
    })

    it('groups side-effect imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { A } from '../a'
          import { b } from './b'

          import '../c.js'
          import './d'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'side-effect'],
          },
        ],
      })
    })

    it('groups builtin types separately from other type imports', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['type-builtin', 'type-import'],
          },
        ],
        code: dedent`
          import type { Server } from 'http'

          import type { a } from 'a'
        `,
      })
    })

    it('handles imports with semicolons correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './index', left: 'a' },
          },
        ],
        output: dedent`
          import a from 'a';

          import b from './index';
        `,
        code: dedent`
          import a from 'a';
          import b from './index';
        `,
        options: [options],
      })
    })

    it('removes extra spacing and sorts imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: './b', left: 'a' },
          },
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-sibling',
              left: './b',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import { a } from 'a'


          import { b } from './b'



          import { c } from 'c'
        `,
        output: dedent`
          import { a } from 'a'
          import { c } from 'c'

          import { b } from './b'
        `,
        options: [options],
      })
    })

    it('marks submodule imports as internal by default', async () => {
      await valid({
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '#c', left: '#b' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: '#b', left: '#c' },
          },
        ],
        output: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'
          import c from '#c'
          import { b1, b2 } from '#b'

          import { d } from '../d'
        `,
        options: [options],
      })
    })

    it('recognizes Bun built-in modules when configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        code: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'external',
              rightGroup: 'builtin',
              right: 'bun:test',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        output: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
        code: dedent`
          import { a } from 'a'
          import { expect } from 'bun:test'
        `,
      })
    })

    it('sorts CommonJS require imports by module name', async () => {
      await valid({
        code: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        code: dedent`
          const { b1 } = require('b')
          const { a1, a2 } = require('a')
        `,
        options: [options],
      })
    })

    it('adds a safety semicolon when the statement after the imports starts with a computed member access', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          const a = require('a');
          const b = require('b');
          [1].forEach(element => element)
        `,
        code: dedent`
          const b = require('b')
          const a = require('a');
          [1].forEach(element => element)
        `,
        options: [options],
      })
    })

    it('groups and sorts CommonJS require imports by type and source', async () => {
      await valid({
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e1 } = require('e/a')
          const { e2 } = require('e/b')
          const fs = require('fs')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const a = require('.')
          const h = require('../../h')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: 'e/a', left: 'e/b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'value-builtin',
              left: '~/b',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: {
              left: '../../h',
              right: '.',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: '../../h',
              right: '.',
            },
            messageId: 'extraSpacingBetweenImports',
          },
        ],
        output: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e1 } = require('e/a')
          const { e2 } = require('e/b')
          const fs = require('fs')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const a = require('.')
          const h = require('../../h')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e2 } = require('e/b')
          const { e1 } = require('e/a')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const fs = require('fs')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const h = require('../../h')

          const a = require('.')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        options: [options],
      })
    })

    it('preserves side-effect import order when sorting disabled', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import a from 'aaaa'

          import 'bbb'
          import './cc'
          import '../d'
        `,
      })

      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'side-effect',
              rightGroup: 'external',
              left: 'bbb',
              right: 'e',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaaa', left: 'e' },
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../d', left: 'aaaa' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        output: dedent`
          import a from 'aaaa'
          import e from 'e'

          import './cc'
          import 'bbb'
          import '../d'
        `,
        code: dedent`
          import './cc'
          import 'bbb'
          import e from 'e'
          import a from 'aaaa'
          import '../d'
        `,
      })
    })

    it('sorts side-effect imports when sorting enabled', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'c' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaa', left: 'bb' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import 'aaa'
          import 'bb'
          import 'c'
        `,
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })
    })

    it('preserves original order when side-effect imports are not grouped', async () => {
      await invalid({
        errors: [
          {
            data: { right: './b-side-effect', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import a from "./a";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
      })
    })

    it('groups side-effect imports together without sorting them', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'unknown'],
          },
        ],
      })
    })

    it('groups side-effect and style imports together in same group without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: [['side-effect', 'side-effect-style'], 'unknown'],
          },
        ],
      })
    })

    it('separates side-effect and style imports into distinct groups without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './g-side-effect.css', left: './b-side-effect' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'side-effect-style',
              left: './g-side-effect.css',
              rightGroup: 'side-effect',
              right: './a-side-effect',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import './b-side-effect'
          import './a-side-effect'

          import "./z-side-effect.scss";
          import "./g-side-effect.css";

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('groups style side-effect imports separately without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './b-side-effect.scss',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './b-side-effect.scss',
              right: './g-side-effect',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './a-side-effect.css',
              left: './g-side-effect',
              leftGroup: 'unknown',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect.css',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect";
          import './b-side-effect.scss'
          import './a-side-effect.css'

          import "./g-side-effect";
          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect";
          import b from "./b";
          import './b-side-effect.scss'
          import "./g-side-effect";
          import './a-side-effect.css'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('ignores fallback sorting for side-effect imports', async () => {
      await valid({
        options: [
          {
            groups: ['side-effect', 'side-effect-style'],
            fallbackSort: { type: 'alphabetical' },
          },
        ],
        code: dedent`
          import 'b';
          import 'a';

          import 'b.css';
          import 'a.css';
        `,
      })
    })

    it('handles special characters with trim option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          import '_a'
          import 'b'
          import '_c'
        `,
      })
    })

    it('handles special characters with remove option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          import 'ab'
          import 'a_c'
        `,
      })
    })

    it('supports locale-specific sorting', async () => {
      await valid({
        code: dedent`
          import '你好'
          import '世界'
          import 'a'
          import 'A'
          import 'b'
          import 'B'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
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
            newlinesBetween: 'ignore',
            groups: ['a', 'unknown'],
            newlinesInside: 0,
          },
        ],
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'b', left: 'z' },
          },
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'z' },
          },
        ],
        code: dedent`
            import { a } from 'a'


           import { y } from 'y'
          import { z } from 'z'

              import { b } from 'b'
        `,
        output: dedent`
          import { a } from 'a'


           import { b } from 'b'
          import { y } from 'y'
              import { z } from 'z'
        `,
      })
    })

    it('ignores blank lines inside block comments', async () => {
      await valid({
        code: dedent`
          import { a } from 'a'
          /* docs

           * more
           */
          import { b } from 'b'
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })

      await invalid({
        output: dedent`
          /* docs

           * more
           */
          import { a } from 'a'
          import { b } from 'b'
        `,
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        code: dedent`
          import { b } from 'b'
          /* docs

           * more
           */
          import { a } from 'a'
        `,
        options: [{ ...options, partitionByNewLine: true }],
      })
    })

    it('does not change block comments when fixing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a' /* docs
           * more
           */

          import { b } from 'b'
        `,
        code: dedent`
          import { a } from 'a' /* docs
           * more
           */
          import { b } from 'b'
        `,
        options: [{ ...options, newlinesInside: 1 }],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a'
          /* docs

           * more
           */
          import { b } from 'b'
        `,
        code: dedent`
          import { a } from 'a'
          /* docs

           * more
           */

          import { b } from 'b'
        `,
        options: [{ ...options, newlinesInside: 0 }],
      })
    })

    it('ignores block comment markers inside line comments when removing newlines', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: './b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a' // See /* docs

          /* docs */
          import { b } from './b'
        `,
        code: dedent`
          import { a } from 'a' // See /* docs

          /* docs */

          import { b } from './b'
        `,
        options: [options],
      })
    })

    it.each([['removes newlines with 0 option', 0]])(
      '%s',
      async (_description, newlinesBetween) => {
        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/y', left: 'a' },
            },
            {
              data: { right: '~/b', left: '~/z' },
              messageId: 'unexpectedImportsOrder',
            },
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/b', left: '~/z' },
            },
          ],
          code: dedent`
              import { A } from 'a'


             import y from '~/y'
            import z from '~/z'

                import b from '~/b'
          `,
          output: dedent`
              import { A } from 'a'
             import b from '~/b'
            import y from '~/y'
                import z from '~/z'
          `,
          options: [
            {
              ...options,
              newlinesBetween,
            },
          ],
        })
      },
    )

    it.each([
      ['enforces spacing when global option is 2 and group option is 0', 2, 0],
      [
        'enforces spacing when global option is 2 and group option is ignore',
        2,
        'ignore',
      ],
      ['enforces spacing when global option is 0 and group option is 2', 0, 2],
      [
        'enforces spacing when global option is ignore and group option is 2',
        'ignore',
        2,
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import { a } from 'a';


            import { b } from 'b';
          `,
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it.each([
      [
        'removes spacing when 0 option exists between groups regardless of global setting 1',
        1,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 2',
        2,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting ignore',
        'ignore',
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 0',
        0,
      ],
    ])('%s', async (_description, globalNewlinesBetween) => {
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
              {
                elementNamePattern: 'c',
                groupName: 'c',
              },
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
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a';
          import { b } from 'b';
        `,
        code: dedent`
          import { a } from 'a';

          import { b } from 'b';
        `,
      })
    })

    it.each([
      [
        'preserves existing spacing when ignore and 0 options are combined',
        'ignore',
        0,
      ],
      [
        'preserves existing spacing when 0 and ignore options are combined',
        0,
        'ignore',
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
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
          code: dedent`
            import { a } from 'a';

            import { b } from 'b';
          `,
        })

        await valid({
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
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'external',
              right: './a',
              left: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import { a } from './a' // Comment after

          import { b } from 'b'
          import { c } from 'c'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from './a' // Comment after

          import { c } from 'c'
        `,
        options: [
          {
            groups: ['unknown', 'external'],
            newlinesBetween: 1,
          },
        ],
      })
    })

    it('keeps trailing comments attached when elements are reordered', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from 'a' /* a */
          import { b } from 'b' /* b */
        `,
        code: dedent`
          import { b } from 'b' /* b */
          import { a } from 'a' /* a */
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from 'a'
          import { b } from 'b' // b
        `,
        code: dedent`
          import { b } from 'b' // b
          import { a } from 'a'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'b', left: 'c' },
          },
        ],
        output: dedent`
          import { a } from 'a' // a
          import { b } from 'b' // b
          import { c } from 'c' // c
        `,
        code: dedent`
          import { a } from 'a' // a
          import { c } from 'c' // c
          import { b } from 'b' // b
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import a from 'a' /* comment
          */
          import b from 'b'
        `,
        code: dedent`
          import b from 'b' /* comment
          */
          import a from 'a'
        `,
        options: [options],
      })
    })

    it.each([
      ['preserves partition boundaries regardless of newlinesBetween 0', 0],
    ])('%s', async (_description, newlinesBetween) => {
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
            newlinesBetween,
          },
        ],
        output: dedent`
          import a from 'a';

          // Partition comment

          import { b } from './b';
          import { c } from './c';
        `,
        code: dedent`
          import a from 'a';

          // Partition comment

          import { c } from './c';
          import { b } from './b';
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
      })
    })

    it('sorts inline imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "a"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "a"
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "a"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "a";
        `,
        options: [options],
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './organisms',
              right: './atoms',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: './second-folder',
              right: './folder',
            },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import * as atoms from "./atoms";
          import * as organisms from "./organisms";
          import * as shared from "./shared";

          import { Named } from './folder';
          import { AnotherNamed } from './second-folder';
        `,
        code: dedent`
          import * as organisms from "./organisms";
          import * as atoms from "./atoms";
          import * as shared from "./shared";

          import { AnotherNamed } from './second-folder';
          import { Named } from './folder';
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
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
          import { a } from 'a'

          /**
           * Ignore this comment as well
           */

          // B1
          import { b } from 'b'
        `,
        code: dedent`
          // Ignore this comment

          // B1
          import { b } from 'b'

          /**
           * Ignore this comment as well
           */

          // A4
          // A3
          /*
           * A2
           */
          // A1
          import { a } from 'a'
        `,
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [
          { ...options, newlinesBetween: 'ignore', newlinesInside: 'ignore' },
        ],
      })
    })

    it('moves comments before an element on the same line', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          /* a */ import { a } from 'a'
          /* b */ import { b } from 'b'
        `,
        code: dedent`
          /* b */ import { b } from 'b'
          /* a */ import { a } from 'a'
        `,
        options: [options],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          import bbb from './bbb';
          import cc from './cc';
          import d from './d';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          // Not partition comment
          import fff from './fff';
          import gg from './gg';
        `,
        code: dedent`
          // Part: A
          import cc from './cc';
          import d from './d';
          // Not partition comment
          import bbb from './bbb';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          import gg from './gg';
          // Not partition comment
          import fff from './fff';
        `,
        errors: [
          {
            data: { right: './bbb', left: './d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: './fff', left: './gg' },
            messageId: 'unexpectedImportsOrder',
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
          import { c } from 'c'
          // Comment A
          // Part: A
          import { a } from 'a'
          /** Comment B */
          import { b } from 'b'
        `,
        code: dedent`
          import { c } from 'c'
          // Comment A
          // Part: A
          /** Comment B */
          import { b } from 'b'
          import { a } from 'a'
        `,
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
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
          import bb from './bb';
          // Other comment
          import a from './a';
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
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import bb from './bb'
          import c from './c'
          /* Other */
          import e from './e'
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import c from './c'
          import bb from './bb'
          /* Other */
          import e from './e'
        `,
        errors: [
          {
            data: { right: './bb', left: './c' },
            messageId: 'unexpectedImportsOrder',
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
          import e from './e'
          import f from './f'
          // I am a partition comment because I don't have f o o
          import a from './a'
          import b from './b'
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
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          /* Comment */
          import a from './a'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          /* Comment */
          import a from './a'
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
          import b from './b'
          // Comment
          import a from './a'
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          import c from './c'
          // b
          import b from './b'
          // a
          import a from './a'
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
          import b from './b'
          // I am a partition comment because I don't have f o o
          import a from './a'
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
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          // Comment
          import a from './a'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          // Comment
          import a from './a'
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
          import b from './b'
          /* Comment */
          import a from './a'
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
          import c from './c'
          /* b */
          import b from './b'
          /* a */
          import a from './a'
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
          import b from './b'
          /* I am a partition comment because I don't have f o o */
          import a from './a'
        `,
      })
    })

    it('supports style imports with query parameters', async () => {
      await valid({
        code: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              right: './b.css?raw',
              rightGroup: 'style',
              left: './a.js',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        code: dedent`
          import a from './a.js'
          import b from './b.css?raw'
          import c from './c.css'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })
    })

    it('prioritizes index types over sibling types', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'type-sibling',
              rightGroup: 'type-index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-index', 'type-sibling'],
          },
        ],
        output: dedent`
          import type b from './index'

          import type a from './a'
        `,
        code: dedent`
          import type a from './a'

          import type b from './index'
        `,
      })
    })

    it('prioritizes index imports over sibling imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'sibling',
              rightGroup: 'index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['index', 'sibling'],
          },
        ],
        output: dedent`
          import b from './index'

          import a from './a'
        `,
        code: dedent`
          import a from './a'

          import b from './index'
        `,
      })
    })

    it('prioritizes style side-effects over generic side-effects', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              leftGroup: 'side-effect',
              right: 'style.css',
              left: 'something',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'side-effect'],
          },
        ],
        output: dedent`
          import 'style.css'

          import 'something'
        `,
        code: dedent`
          import 'something'

          import 'style.css'
        `,
      })
    })

    it('prioritizes side-effects over style imports with default exports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect',
              right: 'something',
              leftGroup: 'style',
              left: 'style.css',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect', 'style'],
          },
        ],
        output: dedent`
          import 'something'

          import style from 'style.css'
        `,
        code: dedent`
          import style from 'style.css'

          import 'something'
        `,
      })
    })

    it('prioritizes style imports over other import types', async () => {
      await invalid({
        options: [
          {
            ...options,
            groups: [
              'style',
              [
                'index',
                'internal',
                'subpath',
                'external',
                'sibling',
                'builtin',
                'parent',
                'tsconfig-path',
              ],
            ],
            tsconfig: { rootDir: '.' },
          },
        ],
        output: dedent`
          import style from 'style.css'

          import a from '../a'
          import b from './b'
          import c from './index'
          import subpath from '#subpath'
          import tsConfigPath from '$path'
          import d from 'd'
          import e from 'timers'
        `,
        code: dedent`
          import a from '../a'
          import b from './b'
          import c from './index'
          import subpath from '#subpath'
          import tsConfigPath from '$path'
          import d from 'd'
          import e from 'timers'

          import style from 'style.css'
        `,
        errors: [
          {
            data: {
              leftGroup: 'builtin',
              rightGroup: 'style',
              right: 'style.css',
              left: 'timers',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        before: () => {
          mockReadClosestTsConfigByPathWith({
            paths: {
              $path: ['./path'],
            },
          })
        },
      })
    })

    it('prioritizes external imports over generic import group', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'import',
              left: './a',
              right: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'import'],
          },
        ],
        output: dedent`
          import b from 'b'

          import a from './a'
        `,
        code: dedent`
          import a from './a'

          import b from 'b'
        `,
      })
    })

    it('prioritizes type imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'type-import',
              right: './types',
              left: './z',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import type { Types } from './types'

          import z = require('./z')
        `,
        code: dedent`
          import z = require('./z')

          import type { Types } from './types'
        `,
      })
    })

    it('prioritizes side-effect imports over value imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-import', 'external', 'value-import'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import "./z"
        `,
      })
    })

    it('prioritizes value imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-import',
              leftGroup: 'external',
              right: 'z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['value-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import z = z

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = z
        `,
      })
    })

    it('prioritizes TypeScript equals imports over require imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'ts-equals-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['ts-equals-import', 'external', 'require-import'],
          },
        ],
        output: dedent`
          import z = require('./z')

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = require('./z')
        `,
      })
    })

    it('prioritizes default imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'default-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['default-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, { z } from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, { z } from "./z"
        `,
      })
    })

    it('prioritizes wildcard imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'wildcard-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['wildcard-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, * as z from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, * as z from "./z"
        `,
      })
    })

    it('prioritizes named imports over named multiline imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'named-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['named-import', 'external', 'multiline-import'],
          },
        ],
        output: dedent`
          import {
            a,
            b,
          } from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import {
            a,
            b,
          } from "./z"
        `,
      })
    })

    it('prioritizes named imports over named singleline imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'named-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['named-import', 'external', 'singleline-import'],
          },
        ],
        output: dedent`
          import { a } from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import { a } from "./z"
        `,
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
            messageId: 'unexpectedImportsOrder',
            data: { right: 'b', left: 'a' },
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import b from 'b'

          import a from 'a'
        `,
        code: dedent`
          import a from 'a'
          import b from 'b'
        `,
      })
    })

    it.each([
      ['filters on element name pattern with string', 'hello'],
      ['filters on element name pattern with array', ['noMatch', 'hello']],
      [
        'filters on element name pattern with regex object',
        { pattern: 'HELLO', flags: 'i' },
      ],
      [
        'filters on element name pattern with array containing regex',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])('%s', async (_description, elementNamePattern) => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'importsStartingWithHello',
              right: 'helloImport',
              leftGroup: 'unknown',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'importsStartingWithHello',
                elementNamePattern,
              },
            ],
            groups: ['importsStartingWithHello', 'unknown'],
          },
        ],
        output: dedent`
          import hello from 'helloImport'

          import a from 'a'
        `,
        code: dedent`
          import a from 'a'

          import hello from 'helloImport'
        `,
      })
    })

    it('sorts custom groups by overriding type and order settings', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'reversedExternalImportsByLineLength',
              leftGroup: 'unknown',
              left: './jjjjj',
              right: 'eee',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedExternalImportsByLineLength',
                selector: 'external',
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedExternalImportsByLineLength', 'unknown'],
            newlinesBetween: 'ignore',
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          import dddd from 'dddd'
          import ccc from 'ccc'
          import eee from 'eee'
          import bb from 'bb'
          import ff from 'ff'
          import a from 'a'
          import g from 'g'
          import h from './h'
          import i from './i'
          import jjjjj from './jjjjj'
        `,
        code: dedent`
          import a from 'a'
          import bb from 'bb'
          import ccc from 'ccc'
          import dddd from 'dddd'
          import jjjjj from './jjjjj'
          import eee from 'eee'
          import ff from 'ff'
          import g from 'g'
          import h from './h'
          import i from './i'
        `,
      })
    })

    it('sorts custom groups using fallback sort settings', async () => {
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
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import fooBar from 'fooBar'
          import fooZar from 'fooZar'
        `,
        code: dedent`
          import fooZar from 'fooZar'
          import fooBar from 'fooBar'
        `,
      })
    })

    it('preserves order for custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedExternalImports',
                selector: 'external',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedExternalImports', 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedExternalImports',
              leftGroup: 'unknown',
              left: './something',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import c from 'c'
          import something from './something'
        `,
        code: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import something from './something'
          import c from 'c'
        `,
      })
    })

    it('sorts custom group blocks with complex selectors', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    selector: 'external',
                  },
                  {
                    selector: 'sibling',
                    modifiers: ['type'],
                  },
                ],
                groupName: 'externalAndTypeSiblingImports',
              },
            ],
            groups: [['externalAndTypeSiblingImports', 'index'], 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'externalAndTypeSiblingImports',
              leftGroup: 'unknown',
              right: './c',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './index', left: 'e' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import type c from './c'
          import type d from './d'
          import i from './index'
          import a from 'a'
          import e from 'e'
          import b from './b'
        `,
        code: dedent`
          import a from 'a'
          import b from './b'
          import type c from './c'
          import type d from './d'
          import e from 'e'
          import i from './index'
        `,
      })
    })

    it.each([['adds spacing inside custom groups when 1 option is used', 1]])(
      '%s',
      async (_description, newlinesInside) => {
        await invalid({
          options: [
            {
              customGroups: [
                {
                  selector: 'external',
                  groupName: 'group1',
                  newlinesInside,
                },
              ],
              groups: ['group1'],
            },
          ],
          errors: [
            {
              messageId: 'missedSpacingBetweenImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import a from 'a'

            import b from 'b'
          `,
          code: dedent`
            import a from 'a'
            import b from 'b'
          `,
        })
      },
    )

    it.each([
      ['removes spacing inside custom groups when 0 option is used', 0],
    ])('%s', async (_description, newlinesInside) => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                selector: 'external',
                groupName: 'group1',
                newlinesInside,
              },
            ],
            type: 'alphabetical',
            groups: ['group1'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import a from 'a'
          import b from 'b'
        `,
        code: dedent`
          import a from 'a'

          import b from 'b'
        `,
      })
    })

    function testDependencyDetection(
      useExperimentalDependencyDetection: boolean,
    ): void {
      describe(`experimental dependency detection: ${useExperimentalDependencyDetection}`, () => {
        it('ignores dependencies in require', async () => {
          await valid({
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            code: dedent`
              import { a } from "a";
              import b = require("a")
            `,
          })
        })

        it('ignores dependencies in variable declarations', async () => {
          await valid({
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            code: dedent`
              const { a } = require('b')
              const { b } = require('b')
            `,
          })
        })

        it('detects TypeScript import-equals dependencies', async () => {
          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            output: dedent`
              import { aImport } from "b";
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;
              import { aImport } from "b";
            `,
          })

          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            output: dedent`
              import * as aImport from "b";
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;
              import * as aImport from "b";
            `,
          })

          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            output: dedent`
              import aImport from "b";
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;
              import aImport from "b";
            `,
          })

          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            output: dedent`
              import aImport = require("b")
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;
              import aImport = require("b")
            `,
          })
        })

        it('handles circular dependencies between import aliases and renamed specifiers', async () => {
          await valid({
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                groups: ['unknown'],
              },
            ],
            code: dedent`
              import { a as b, c as d } from 'a'
              import a = b.e
              import c = d.e
            `,
          })
        })

        it('prioritizes dependencies over group configuration', async () => {
          await valid({
            options: [
              {
                ...options,
                customGroups: [
                  {
                    groupName: 'importsStartingWithA',
                    elementNamePattern: '^a',
                  },
                  {
                    groupName: 'importsStartingWithB',
                    elementNamePattern: '^b',
                  },
                ],
                groups: ['importsStartingWithA', 'importsStartingWithB'],
                useExperimentalDependencyDetection,
              },
            ],
            code: dedent`
              import aImport from "b";
              import a = aImport.a1.a2;
            `,
          })

          await invalid({
            options: [
              {
                ...options,
                customGroups: [
                  {
                    groupName: 'importsStartingWithA',
                    elementNamePattern: '^a',
                  },
                  {
                    groupName: 'importsStartingWithB',
                    elementNamePattern: '^b',
                  },
                ],
                groups: ['importsStartingWithA', 'importsStartingWithB'],
                useExperimentalDependencyDetection,
              },
            ],
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
              {
                data: {
                  left: 'aImport.a1.a2',
                  right: 'b',
                },
                messageId: 'missedSpacingBetweenImports',
              },
            ],
            output: dedent`
              import aImport from "b";
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;
              import aImport from "b";
            `,
          })
        })

        it('prioritizes dependencies over partition comments', async () => {
          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                partitionByComment: '^Part',
              },
            ],
            output: dedent`
              import aImport from "b";

              // Part: 1
              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;

              // Part: 1
              import aImport from "b";
            `,
          })
        })

        it('prioritizes dependencies over newline-based partitions', async () => {
          await invalid({
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                newlinesBetween: 'ignore',
                newlinesInside: 'ignore',
                partitionByNewLine: true,
              },
            ],
            errors: [
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            output: dedent`
              import aImport from "b";

              import a = aImport.a1.a2;
            `,
            code: dedent`
              import a = aImport.a1.a2;

              import aImport from "b";
            `,
          })
        })

        it('prioritizes content separation over dependencies', async () => {
          await invalid({
            errors: [
              {
                data: { nodeDependentOnRight: 'yImport.y1.y2', right: 'z' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
              {
                data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
                messageId: 'unexpectedImportsDependencyOrder',
              },
            ],
            output: dedent`
              import f = fImport.f1.f2;

              import yImport from "z";

              import y = yImport.y1.y2;

              export { something } from "something";

              import aImport from "b";

              import a = aImport.a1.a2;

              import fImport from "g";
            `,
            code: dedent`
              import f = fImport.f1.f2;

              import y = yImport.y1.y2;

              import yImport from "z";

              export { something } from "something";

              import a = aImport.a1.a2;

              import aImport from "b";

              import fImport from "g";
            `,
            options: [
              {
                ...options,
                useExperimentalDependencyDetection,
                newlinesBetween: 'ignore',
                newlinesInside: 'ignore',
                partitionByNewLine: true,
              },
            ],
          })
        })
      })
    }
    testDependencyDetection(true)
    testDependencyDetection(false)

    it('ignores shebang comments when sorting imports', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          import { a } from 'a'
          import { b } from 'b'
        `,
        code: dedent`
          #!/usr/bin/node
          import { b } from 'b'
          import { a } from 'a'
        `,
        options: [options],
      })
    })

    it('treats @ symbol pattern as internal imports', async () => {
      await invalid({
        options: [
          {
            ...options,
            groups: ['external', 'internal'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '@/a', left: 'b' },
          },
        ],
        output: dedent`
          import { b } from 'b'

          import { a } from '@/a'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from '@/a'
        `,
      })
    })

    it('reports missing comments above import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above a', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { missedCommentAbove: 'Comment above b', right: './b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'Comment above a', group: ['external'] },
              { commentAbove: 'Comment above b', group: 'unknown' },
            ],
          },
        ],
        output: dedent`
          // Comment above a
          import { a } from "a";

          // Comment above b
          import { b } from "./b";
        `,
        code: dedent`
          import { a } from "a";

          import { b } from "./b";
        `,
      })
    })

    it('reports missing comments for single import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'unknown' }],
          },
        ],
        output: dedent`
          // Comment above
          import { a } from "a";
        `,
        code: dedent`
          import { a } from "a";
        `,
      })
    })

    it('ignores shebangs and top-level comments when adding group comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'b' },
            messageId: 'missedCommentAboveImport',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above
          import a from "a";
          import b from "b";
        `,
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'external' }],
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          import b from "b";
          import a from "a";
        `,
      })
    })

    it.each([
      [
        'detects existing line comment with extra spaces',
        '//   Comment above  ',
      ],
      [
        'detects existing line comment with different case',
        '//   comment above  ',
      ],
      [
        'detects existing block comment with standard format',
        dedent`
          /**
           * Comment above
           */
        `,
      ],
      [
        'detects existing block comment with surrounding text',
        dedent`
          /**
           * Something before
           * CoMmEnT ABoVe
           * Something after
           */
        `,
      ],
    ])('%s', async (_description, comment) => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'external',
              { commentAbove: 'Comment above', group: 'unknown' },
            ],
          },
        ],
        code: dedent`
          import a from "a";

          ${comment}
          import b from "./b";
        `,
      })
    })

    it('removes and repositions invalid auto-added comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal', right: '~/d' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { right: '~/c', left: '~/d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'sibling',
              leftGroup: 'internal',
              right: './b',
              left: '~/c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './b',
              right: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { commentAbove: 'sibling', group: 'sibling' },
              { commentAbove: 'internal', group: 'internal' },
            ],
          },
        ],
        output: dedent`
          // external
          import a from "a";

          // sibling
          import b from './b';

          // internal
          import c from '~/c';
          import d from '~/d';
        `,
        code: dedent`
          import d from '~/d';
          // internal
          import c from '~/c';

          // sibling
          import b from './b';

          // external
          import a from "a";
        `,
      })
    })

    it('handles complex scenarios with multiple error types and comment management', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal or sibling', right: './c' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './c',
              right: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            data: { missedCommentAbove: 'internal or sibling', right: '~/b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above c
          // external
          import c from './c'; // Comment after c
          // Comment above a
          // internal or sibling
          import a from "a"; // Comment after a
          // Comment above b
          // external
          import b from '~/b'; // Comment after b
        `,
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { newlinesBetween: 1 },
              {
                commentAbove: 'internal or sibling',
                group: ['internal', 'sibling'],
              },
            ],
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above a
          // external
          import a from "a"; // Comment after a

          // internal or sibling
          // Comment above c
          import c from './c'; // Comment after c
          // Comment above b
          import b from '~/b'; // Comment after b
        `,
      })
    })

    it('sorts imports by specifier names when sortBy is "specifier"', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'foo3', left: 'foo2' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo4', left: 'foo3' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo7', left: 'foo6' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo8', left: 'foo7' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo10', left: 'foo9' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo11', left: 'foo10' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo14', left: 'foo13' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import 'foo4'
          import {} from 'foo11';
          const {} = require('foo12')
          const [] = require('foo14')
          import a from 'foo8'
          import { c, m } from 'foo7'
          import { default as d } from 'foo1'
          import e = Foo.e
          import * as f from 'foo5'
          const { ...g } = require('foo3')
          import h from 'foo2'
          const [i] = require('foo13')
          const j = require('foo6')
          import { b as k } from 'foo10'
          const { a: l } = require('foo9')
        `,
        code: dedent`
          import { default as d } from 'foo1'
          import h from 'foo2'
          const { ...g } = require('foo3')
          import 'foo4'
          import e = Foo.e
          import * as f from 'foo5'
          const j = require('foo6')
          import { c, m } from 'foo7'
          import a from 'foo8'
          const { a: l } = require('foo9')
          import { b as k } from 'foo10'
          import {} from 'foo11';
          const {} = require('foo12')
          const [i] = require('foo13')
          const [] = require('foo14')
        `,
        options: [
          {
            ...options,
            sortSideEffects: true,
            sortBy: 'specifier',
            groups: ['unknown'],
          },
        ],
      })
    })
  })

  describe('natural', () => {
    let options = {
      type: 'natural',
      order: 'asc',
    } as const

    it('sorts imports by module name', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        code: dedent`
          import { b1 } from 'b'
          import { a1, a2 } from 'a'
        `,
        options: [options],
      })
    })

    it('groups and sorts imports by type and source', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e1 } from 'e/a'
          import { e2 } from 'e/b'
          import fs from 'fs'
          import path from 'path'

          import type { I } from '~/i'

          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import type { D } from './d'
          import type { H } from './index.d.ts'

          import a from '.'
          import h from '../../h'
          import { j } from '../j'
          import { K, L, M } from '../k'
          import './style.css'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: 'e/a', left: 'e/b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'type-internal',
              leftGroup: 'value-internal',
              right: '~/i',
              left: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './d', left: '~/i' },
          },
          {
            data: {
              rightGroup: 'value-builtin',
              leftGroup: 'type-sibling',
              left: './d',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: { right: '../../h', left: '../f' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'value-parent',
              rightGroup: 'type-index',
              right: './index.d.ts',
              left: '../../h',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'type-import',
              leftGroup: 'value-index',
              right: 't',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './style.css', left: 't' },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e1 } from 'e/a'
          import { e2 } from 'e/b'
          import fs from 'fs'
          import path from 'path'

          import type { I } from '~/i'

          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import type { D } from './d'
          import type { H } from './index.d.ts'

          import a from '.'
          import h from '../../h'
          import './style.css'
          import { j } from '../j'
          import { K, L, M } from '../k'
        `,
        code: dedent`
          import { c1, c2, c3, c4 } from 'c'
          import { e2 } from 'e/b'
          import { e1 } from 'e/a'
          import path from 'path'

          import { b1, b2 } from '~/b'
          import type { I } from '~/i'
          import type { D } from './d'
          import fs from 'fs'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import h from '../../h'
          import type { H } from './index.d.ts'

          import a from '.'
          import type { T } from 't'
          import './style.css'
          import { j } from '../j'
          import { K, L, M } from '../k'
        `,
        options: [options],
      })
    })

    it('sorts imports without spacing between groups when configured', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { b1, b2 } from '~/b'
          import { c1, c2, c3 } from '~/c'
          import d from '.'
          import { e1, e2, e3 } from '../../e'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-index',
              right: 'a',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'type-import',
              left: '~/c',
              right: 't',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'value-internal',
              leftGroup: 'value-parent',
              left: '../../e',
              right: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import d from '.'
          import { a1, a2, a3 } from 'a'
          import { c1, c2, c3 } from '~/c'

          import type { T } from 't'
          import { e1, e2, e3 } from '../../e'

          import { b1, b2 } from '~/b'
        `,
        output: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { b1, b2 } from '~/b'
          import { c1, c2, c3 } from '~/c'
          import d from '.'
          import { e1, e2, e3 } from '../../e'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })
    })

    it('removes extra spacing between import groups', async () => {
      await valid({
        code: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/d', left: '~/c' },
          },
        ],
        code: dedent`
          import { A } from 'a'


          import b from '~/b'
          import c from '~/c'

          import d from '~/d'
        `,
        output: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })
    })

    it('handles TypeScript import-equals syntax correctly', async () => {
      await valid({
        code: dedent`
          import type T = require("T")

          import { A } from 'a'
          import c = require('c/c')

          import { B } from '../b'

          import log = console.log
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../b', left: 'a' },
          },
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'value-external',
              left: 'console.log',
              right: 'c/c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import type T = require("T")

          import { A } from 'a'
          import c = require('c/c')

          import { B } from '../b'

          import log = console.log
        `,
        code: dedent`
          import type T = require("T")

          import { A } from 'a'
          import { B } from '../b'

          import log = console.log
          import c = require('c/c')
        `,
        options: [options],
      })
    })

    it('groups all type imports together when specific type groups not configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'
          import type { V } from 'v'
          import type { U } from '~/u'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              left: '../t',
              right: '~/u',
            },
            messageId: 'extraSpacingBetweenImports',
          },
          {
            data: {
              left: '~/u',
              right: 'v',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: '~/u',
              right: 'v',
            },
            messageId: 'extraSpacingBetweenImports',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'

          import type { U } from '~/u'

          import type { V } from 'v'
        `,
        output: dedent`
          import type { T } from '../t'
          import type { V } from 'v'
          import type { U } from '~/u'
        `,
      })
    })

    it('preserves inline comments during sorting', async () => {
      await valid({
        code: dedent`
          import { a } from 'a'
          import { b1, b2 } from 'b' // Comment
          import { c } from 'c'
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import a from 'a' /* comment
          */
          import b from 'b'
        `,
        code: dedent`
          import b from 'b' /* comment
          */
          import a from 'a'
        `,
        options: [options],
      })
    })

    it('ignores comments when calculating spacing between imports', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          // @ts-expect-error missing types
          import { t } from 't'
        `,
        options: [options],
      })
    })

    it('stops grouping imports when other statements appear between them', async () => {
      await valid({
        code: dedent`
          import type { V } from 'v'

          export type { U } from 'u'

          import type { T1, T2 } from 't'
        `,
        options: [options],
      })
    })

    it('groups style imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'

          import styles from '../s.css'
          import './t.css'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'style'],
          },
        ],
      })
    })

    it('groups side-effect imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { A } from '../a'
          import { b } from './b'

          import '../c.js'
          import './d'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'side-effect'],
          },
        ],
      })
    })

    it('groups builtin types separately from other type imports', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['type-builtin', 'type-import'],
          },
        ],
        code: dedent`
          import type { Server } from 'http'

          import type { a } from 'a'
        `,
      })
    })

    it('handles imports with semicolons correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './index', left: 'a' },
          },
        ],
        output: dedent`
          import a from 'a';

          import b from './index';
        `,
        code: dedent`
          import a from 'a';
          import b from './index';
        `,
        options: [options],
      })
    })

    it('removes extra spacing and sorts imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: './b', left: 'a' },
          },
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-sibling',
              left: './b',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import { a } from 'a'


          import { b } from './b'



          import { c } from 'c'
        `,
        output: dedent`
          import { a } from 'a'
          import { c } from 'c'

          import { b } from './b'
        `,
        options: [options],
      })
    })

    it('marks submodule imports as internal by default', async () => {
      await valid({
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '#c', left: '#b' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: '#b', left: '#c' },
          },
        ],
        output: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'
          import c from '#c'
          import { b1, b2 } from '#b'

          import { d } from '../d'
        `,
        options: [options],
      })
    })

    it('recognizes Bun built-in modules when configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        code: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'external',
              rightGroup: 'builtin',
              right: 'bun:test',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        output: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
        code: dedent`
          import { a } from 'a'
          import { expect } from 'bun:test'
        `,
      })
    })

    it('sorts CommonJS require imports by module name', async () => {
      await valid({
        code: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        code: dedent`
          const { b1 } = require('b')
          const { a1, a2 } = require('a')
        `,
        options: [options],
      })
    })

    it('groups and sorts CommonJS require imports by type and source', async () => {
      await valid({
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e1 } = require('e/a')
          const { e2 } = require('e/b')
          const fs = require('fs')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const a = require('.')
          const h = require('../../h')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: { right: 'e/a', left: 'e/b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'value-builtin',
              left: '~/b',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: {
              left: '../../h',
              right: '.',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: '../../h',
              right: '.',
            },
            messageId: 'extraSpacingBetweenImports',
          },
        ],
        output: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e1 } = require('e/a')
          const { e2 } = require('e/b')
          const fs = require('fs')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const a = require('.')
          const h = require('../../h')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e2 } = require('e/b')
          const { e1 } = require('e/a')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const fs = require('fs')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const h = require('../../h')

          const a = require('.')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        options: [options],
      })
    })

    it('preserves side-effect import order when sorting disabled', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import a from 'aaaa'

          import 'bbb'
          import './cc'
          import '../d'
        `,
      })

      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'side-effect',
              rightGroup: 'external',
              left: 'bbb',
              right: 'e',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaaa', left: 'e' },
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../d', left: 'aaaa' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        output: dedent`
          import a from 'aaaa'
          import e from 'e'

          import './cc'
          import 'bbb'
          import '../d'
        `,
        code: dedent`
          import './cc'
          import 'bbb'
          import e from 'e'
          import a from 'aaaa'
          import '../d'
        `,
      })
    })

    it('sorts side-effect imports when sorting enabled', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'c' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaa', left: 'bb' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import 'aaa'
          import 'bb'
          import 'c'
        `,
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })
    })

    it('preserves original order when side-effect imports are not grouped', async () => {
      await invalid({
        errors: [
          {
            data: { right: './b-side-effect', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import a from "./a";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
      })
    })

    it('groups side-effect imports together without sorting them', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'unknown'],
          },
        ],
      })
    })

    it('groups side-effect and style imports together in same group without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: [['side-effect', 'side-effect-style'], 'unknown'],
          },
        ],
      })
    })

    it('separates side-effect and style imports into distinct groups without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './g-side-effect.css', left: './b-side-effect' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'side-effect-style',
              left: './g-side-effect.css',
              rightGroup: 'side-effect',
              right: './a-side-effect',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import './b-side-effect'
          import './a-side-effect'

          import "./z-side-effect.scss";
          import "./g-side-effect.css";

          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('groups style side-effect imports separately without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './b-side-effect.scss',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './b-side-effect.scss',
              right: './g-side-effect',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './a-side-effect.css',
              left: './g-side-effect',
              leftGroup: 'unknown',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect.css',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect";
          import './b-side-effect.scss'
          import './a-side-effect.css'

          import "./g-side-effect";
          import a from "./a";
          import b from "./b";
        `,
        code: dedent`
          import "./z-side-effect";
          import b from "./b";
          import './b-side-effect.scss'
          import "./g-side-effect";
          import './a-side-effect.css'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('ignores fallback sorting for side-effect imports', async () => {
      await valid({
        options: [
          {
            groups: ['side-effect', 'side-effect-style'],
            fallbackSort: { type: 'alphabetical' },
          },
        ],
        code: dedent`
          import 'b';
          import 'a';

          import 'b.css';
          import 'a.css';
        `,
      })
    })

    it('handles special characters with trim option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          import '_a'
          import 'b'
          import '_c'
        `,
      })
    })

    it('handles special characters with remove option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          import 'ab'
          import 'a_c'
        `,
      })
    })

    it('supports locale-specific sorting', async () => {
      await valid({
        code: dedent`
          import '你好'
          import '世界'
          import 'a'
          import 'A'
          import 'b'
          import 'B'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it.each([['removes newlines with 0 option', 0]])(
      '%s',
      async (_description, newlinesBetween) => {
        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/y', left: 'a' },
            },
            {
              data: { right: '~/b', left: '~/z' },
              messageId: 'unexpectedImportsOrder',
            },
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/b', left: '~/z' },
            },
          ],
          code: dedent`
              import { A } from 'a'


             import y from '~/y'
            import z from '~/z'

                import b from '~/b'
          `,
          output: dedent`
              import { A } from 'a'
             import b from '~/b'
            import y from '~/y'
                import z from '~/z'
          `,
          options: [
            {
              ...options,
              newlinesBetween,
            },
          ],
        })
      },
    )

    it.each([
      ['enforces spacing when global option is 2 and group option is 0', 2, 0],
      [
        'enforces spacing when global option is 2 and group option is ignore',
        2,
        'ignore',
      ],
      ['enforces spacing when global option is 0 and group option is 2', 0, 2],
      [
        'enforces spacing when global option is ignore and group option is 2',
        'ignore',
        2,
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import { a } from 'a';


            import { b } from 'b';
          `,
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it.each([
      [
        'removes spacing when 0 option exists between groups regardless of global setting 1',
        1,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 2',
        2,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting ignore',
        'ignore',
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 0',
        0,
      ],
    ])('%s', async (_description, globalNewlinesBetween) => {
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
              {
                elementNamePattern: 'c',
                groupName: 'c',
              },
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
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a';
          import { b } from 'b';
        `,
        code: dedent`
          import { a } from 'a';

          import { b } from 'b';
        `,
      })
    })

    it.each([
      [
        'preserves existing spacing when ignore and 0 options are combined',
        'ignore',
        0,
      ],
      [
        'preserves existing spacing when 0 and ignore options are combined',
        0,
        'ignore',
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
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
          code: dedent`
            import { a } from 'a';

            import { b } from 'b';
          `,
        })

        await valid({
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
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'external',
              right: './a',
              left: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import { a } from './a' // Comment after

          import { b } from 'b'
          import { c } from 'c'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from './a' // Comment after

          import { c } from 'c'
        `,
        options: [
          {
            groups: ['unknown', 'external'],
            newlinesBetween: 1,
          },
        ],
      })
    })

    it.each([
      ['preserves partition boundaries regardless of newlinesBetween 0', 0],
    ])('%s', async (_description, newlinesBetween) => {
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
            newlinesBetween,
          },
        ],
        output: dedent`
          import a from 'a';

          // Partition comment

          import { b } from './b';
          import { c } from './c';
        `,
        code: dedent`
          import a from 'a';

          // Partition comment

          import { c } from './c';
          import { b } from './b';
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
      })
    })

    it('sorts inline imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "a"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "a"
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "a"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "a";
        `,
        options: [options],
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './organisms',
              right: './atoms',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: './second-folder',
              right: './folder',
            },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import * as atoms from "./atoms";
          import * as organisms from "./organisms";
          import * as shared from "./shared";

          import { Named } from './folder';
          import { AnotherNamed } from './second-folder';
        `,
        code: dedent`
          import * as organisms from "./organisms";
          import * as atoms from "./atoms";
          import * as shared from "./shared";

          import { AnotherNamed } from './second-folder';
          import { Named } from './folder';
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          import bbb from './bbb';
          import cc from './cc';
          import d from './d';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          // Not partition comment
          import fff from './fff';
          import gg from './gg';
        `,
        code: dedent`
          // Part: A
          import cc from './cc';
          import d from './d';
          // Not partition comment
          import bbb from './bbb';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          import gg from './gg';
          // Not partition comment
          import fff from './fff';
        `,
        errors: [
          {
            data: { right: './bbb', left: './d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: './fff', left: './gg' },
            messageId: 'unexpectedImportsOrder',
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
          // Comment
          import bb from './bb';
          // Other comment
          import a from './a';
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
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import bb from './bb'
          import c from './c'
          /* Other */
          import e from './e'
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import c from './c'
          import bb from './bb'
          /* Other */
          import e from './e'
        `,
        errors: [
          {
            data: { right: './bb', left: './c' },
            messageId: 'unexpectedImportsOrder',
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
          import e from './e'
          import f from './f'
          // I am a partition comment because I don't have f o o
          import a from './a'
          import b from './b'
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
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          /* Comment */
          import a from './a'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          /* Comment */
          import a from './a'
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
          import b from './b'
          // Comment
          import a from './a'
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          import c from './c'
          // b
          import b from './b'
          // a
          import a from './a'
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
          import b from './b'
          // I am a partition comment because I don't have f o o
          import a from './a'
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
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          // Comment
          import a from './a'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          // Comment
          import a from './a'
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
          import b from './b'
          /* Comment */
          import a from './a'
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
          import c from './c'
          /* b */
          import b from './b'
          /* a */
          import a from './a'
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
          import b from './b'
          /* I am a partition comment because I don't have f o o */
          import a from './a'
        `,
      })
    })

    it('supports style imports with query parameters', async () => {
      await valid({
        code: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              right: './b.css?raw',
              rightGroup: 'style',
              left: './a.js',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        code: dedent`
          import a from './a.js'
          import b from './b.css?raw'
          import c from './c.css'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })
    })

    it('prioritizes index types over sibling types', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'type-sibling',
              rightGroup: 'type-index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-index', 'type-sibling'],
          },
        ],
        output: dedent`
          import type b from './index'

          import type a from './a'
        `,
        code: dedent`
          import type a from './a'

          import type b from './index'
        `,
      })
    })

    it('prioritizes index imports over sibling imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'sibling',
              rightGroup: 'index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['index', 'sibling'],
          },
        ],
        output: dedent`
          import b from './index'

          import a from './a'
        `,
        code: dedent`
          import a from './a'

          import b from './index'
        `,
      })
    })

    it('prioritizes style side-effects over generic side-effects', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              leftGroup: 'side-effect',
              right: 'style.css',
              left: 'something',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'side-effect'],
          },
        ],
        output: dedent`
          import 'style.css'

          import 'something'
        `,
        code: dedent`
          import 'something'

          import 'style.css'
        `,
      })
    })

    it('prioritizes side-effects over style imports with default exports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect',
              right: 'something',
              leftGroup: 'style',
              left: 'style.css',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect', 'style'],
          },
        ],
        output: dedent`
          import 'something'

          import style from 'style.css'
        `,
        code: dedent`
          import style from 'style.css'

          import 'something'
        `,
      })
    })

    it('prioritizes style imports over other import types', async () => {
      await invalid({
        options: [
          {
            ...options,
            groups: [
              'style',
              [
                'index',
                'internal',
                'subpath',
                'external',
                'sibling',
                'builtin',
                'parent',
                'tsconfig-path',
              ],
            ],
            tsconfig: { rootDir: '.' },
          },
        ],
        errors: [
          {
            data: { right: '#subpath', left: './index' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              leftGroup: 'builtin',
              rightGroup: 'style',
              right: 'style.css',
              left: 'timers',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import style from 'style.css'

          import subpath from '#subpath'
          import tsConfigPath from '$path'
          import a from '../a'
          import b from './b'
          import c from './index'
          import d from 'd'
          import e from 'timers'
        `,
        code: dedent`
          import a from '../a'
          import b from './b'
          import c from './index'
          import subpath from '#subpath'
          import tsConfigPath from '$path'
          import d from 'd'
          import e from 'timers'

          import style from 'style.css'
        `,
        before: () => {
          mockReadClosestTsConfigByPathWith({
            paths: {
              $path: ['./path'],
            },
          })
        },
      })
    })

    it('prioritizes external imports over generic import group', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'import',
              left: './a',
              right: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'import'],
          },
        ],
        output: dedent`
          import b from 'b'

          import a from './a'
        `,
        code: dedent`
          import a from './a'

          import b from 'b'
        `,
      })
    })

    it('prioritizes type imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'type-import',
              right: './types',
              left: './z',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import type { Types } from './types'

          import z = require('./z')
        `,
        code: dedent`
          import z = require('./z')

          import type { Types } from './types'
        `,
      })
    })

    it('prioritizes side-effect imports over value imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-import', 'external', 'value-import'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import "./z"
        `,
      })
    })

    it('prioritizes value imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-import',
              leftGroup: 'external',
              right: 'z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['value-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import z = z

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = z
        `,
      })
    })

    it('prioritizes TypeScript equals imports over require imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'ts-equals-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['ts-equals-import', 'external', 'require-import'],
          },
        ],
        output: dedent`
          import z = require('./z')

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = require('./z')
        `,
      })
    })

    it('prioritizes default imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'default-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['default-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, { z } from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, { z } from "./z"
        `,
      })
    })

    it('prioritizes wildcard imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'wildcard-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['wildcard-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, * as z from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, * as z from "./z"
        `,
      })
    })

    it.each([
      ['filters on element name pattern with string', 'hello'],
      ['filters on element name pattern with array', ['noMatch', 'hello']],
      [
        'filters on element name pattern with regex object',
        { pattern: 'HELLO', flags: 'i' },
      ],
      [
        'filters on element name pattern with array containing regex',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])('%s', async (_description, elementNamePattern) => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'importsStartingWithHello',
              right: 'helloImport',
              leftGroup: 'unknown',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'importsStartingWithHello',
                elementNamePattern,
              },
            ],
            groups: ['importsStartingWithHello', 'unknown'],
          },
        ],
        output: dedent`
          import hello from 'helloImport'

          import a from 'a'
        `,
        code: dedent`
          import a from 'a'

          import hello from 'helloImport'
        `,
      })
    })

    it('sorts custom groups by overriding type and order settings', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'reversedExternalImportsByLineLength',
              leftGroup: 'unknown',
              left: './jjjjj',
              right: 'eee',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedExternalImportsByLineLength',
                selector: 'external',
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedExternalImportsByLineLength', 'unknown'],
            newlinesBetween: 'ignore',
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          import dddd from 'dddd'
          import ccc from 'ccc'
          import eee from 'eee'
          import bb from 'bb'
          import ff from 'ff'
          import a from 'a'
          import g from 'g'
          import h from './h'
          import i from './i'
          import jjjjj from './jjjjj'
        `,
        code: dedent`
          import a from 'a'
          import bb from 'bb'
          import ccc from 'ccc'
          import dddd from 'dddd'
          import jjjjj from './jjjjj'
          import eee from 'eee'
          import ff from 'ff'
          import g from 'g'
          import h from './h'
          import i from './i'
        `,
      })
    })

    it('sorts custom groups using fallback sort settings', async () => {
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
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import fooBar from 'fooBar'
          import fooZar from 'fooZar'
        `,
        code: dedent`
          import fooZar from 'fooZar'
          import fooBar from 'fooBar'
        `,
      })
    })

    it('preserves order for custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedExternalImports',
                selector: 'external',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedExternalImports', 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedExternalImports',
              leftGroup: 'unknown',
              left: './something',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import c from 'c'
          import something from './something'
        `,
        code: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import something from './something'
          import c from 'c'
        `,
      })
    })

    it('sorts custom group blocks with complex selectors', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    selector: 'external',
                  },
                  {
                    selector: 'sibling',
                    modifiers: ['type'],
                  },
                ],
                groupName: 'externalAndTypeSiblingImports',
              },
            ],
            groups: [['externalAndTypeSiblingImports', 'index'], 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'externalAndTypeSiblingImports',
              leftGroup: 'unknown',
              right: './c',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './index', left: 'e' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import type c from './c'
          import type d from './d'
          import i from './index'
          import a from 'a'
          import e from 'e'
          import b from './b'
        `,
        code: dedent`
          import a from 'a'
          import b from './b'
          import type c from './c'
          import type d from './d'
          import e from 'e'
          import i from './index'
        `,
      })
    })

    it('detects TypeScript import-equals dependencies', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import { aImport } from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import { aImport } from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import * as aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import * as aImport from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import aImport = require("b")
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport = require("b")
        `,
      })
    })

    it('prioritizes dependencies over group configuration', async () => {
      await valid({
        options: [
          {
            ...options,
            customGroups: [
              {
                groupName: 'importsStartingWithA',
                elementNamePattern: '^a',
              },
              {
                groupName: 'importsStartingWithB',
                elementNamePattern: '^b',
              },
            ],
            groups: ['importsStartingWithA', 'importsStartingWithB'],
          },
        ],
        code: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
      })

      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                groupName: 'importsStartingWithA',
                elementNamePattern: '^a',
              },
              {
                groupName: 'importsStartingWithB',
                elementNamePattern: '^b',
              },
            ],
            groups: ['importsStartingWithA', 'importsStartingWithB'],
          },
        ],
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
          {
            data: {
              left: 'aImport.a1.a2',
              right: 'b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport from "b";
        `,
      })
    })

    it('prioritizes dependencies over partition comments', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import aImport from "b";

          // Part: 1
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;

          // Part: 1
          import aImport from "b";
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })
    })

    it('prioritizes dependencies over newline-based partitions', async () => {
      await invalid({
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import aImport from "b";

          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;

          import aImport from "b";
        `,
      })
    })

    it('prioritizes content separation over dependencies', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'yImport.y1.y2', right: 'z' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import f = fImport.f1.f2;

          import yImport from "z";

          import y = yImport.y1.y2;

          export { something } from "something";

          import aImport from "b";

          import a = aImport.a1.a2;

          import fImport from "g";
        `,
        code: dedent`
          import f = fImport.f1.f2;

          import y = yImport.y1.y2;

          import yImport from "z";

          export { something } from "something";

          import a = aImport.a1.a2;

          import aImport from "b";

          import fImport from "g";
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('ignores shebang comments when sorting imports', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          import { a } from 'a'
          import { b } from 'b'
        `,
        code: dedent`
          #!/usr/bin/node
          import { b } from 'b'
          import { a } from 'a'
        `,
        options: [options],
      })
    })

    it('treats @ symbol pattern as internal imports', async () => {
      await invalid({
        options: [
          {
            ...options,
            groups: ['external', 'internal'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '@/a', left: 'b' },
          },
        ],
        output: dedent`
          import { b } from 'b'

          import { a } from '@/a'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from '@/a'
        `,
      })
    })

    it('reports missing comments above import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above a', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { missedCommentAbove: 'Comment above b', right: './b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'Comment above a', group: ['external'] },
              { commentAbove: 'Comment above b', group: 'unknown' },
            ],
          },
        ],
        output: dedent`
          // Comment above a
          import { a } from "a";

          // Comment above b
          import { b } from "./b";
        `,
        code: dedent`
          import { a } from "a";

          import { b } from "./b";
        `,
      })
    })

    it('reports missing comments for single import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'unknown' }],
          },
        ],
        output: dedent`
          // Comment above
          import { a } from "a";
        `,
        code: dedent`
          import { a } from "a";
        `,
      })
    })

    it('ignores shebangs and top-level comments when adding group comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'b' },
            messageId: 'missedCommentAboveImport',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above
          import a from "a";
          import b from "b";
        `,
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'external' }],
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          import b from "b";
          import a from "a";
        `,
      })
    })

    it.each([
      [
        'detects existing line comment with extra spaces',
        '//   Comment above  ',
      ],
      [
        'detects existing line comment with different case',
        '//   comment above  ',
      ],
      [
        'detects existing block comment with standard format',
        dedent`
          /**
           * Comment above
           */
        `,
      ],
      [
        'detects existing block comment with surrounding text',
        dedent`
          /**
           * Something before
           * CoMmEnT ABoVe
           * Something after
           */
        `,
      ],
    ])('%s', async (_description, comment) => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'external',
              { commentAbove: 'Comment above', group: 'unknown' },
            ],
          },
        ],
        code: dedent`
          import a from "a";

          ${comment}
          import b from "./b";
        `,
      })
    })

    it('removes and repositions invalid auto-added comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal', right: '~/d' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { right: '~/c', left: '~/d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'sibling',
              leftGroup: 'internal',
              right: './b',
              left: '~/c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './b',
              right: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { commentAbove: 'sibling', group: 'sibling' },
              { commentAbove: 'internal', group: 'internal' },
            ],
          },
        ],
        output: dedent`
          // external
          import a from "a";

          // sibling
          import b from './b';

          // internal
          import c from '~/c';
          import d from '~/d';
        `,
        code: dedent`
          import d from '~/d';
          // internal
          import c from '~/c';

          // sibling
          import b from './b';

          // external
          import a from "a";
        `,
      })
    })

    it('handles complex scenarios with multiple error types and comment management', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal or sibling', right: './c' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './c',
              right: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            data: { missedCommentAbove: 'internal or sibling', right: '~/b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above c
          // external
          import c from './c'; // Comment after c
          // Comment above a
          // internal or sibling
          import a from "a"; // Comment after a
          // Comment above b
          // external
          import b from '~/b'; // Comment after b
        `,
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { newlinesBetween: 1 },
              {
                commentAbove: 'internal or sibling',
                group: ['internal', 'sibling'],
              },
            ],
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above a
          // external
          import a from "a"; // Comment after a

          // internal or sibling
          // Comment above c
          import c from './c'; // Comment after c
          // Comment above b
          import b from '~/b'; // Comment after b
        `,
      })
    })

    it('sorts imports by specifier names when sortBy is "specifier"', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'foo3', left: 'foo2' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo4', left: 'foo3' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo7', left: 'foo6' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo8', left: 'foo7' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo10', left: 'foo9' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo11', left: 'foo10' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo14', left: 'foo13' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import 'foo4'
          import {} from 'foo11';
          const {} = require('foo12')
          const [] = require('foo14')
          import a from 'foo8'
          import { c, m } from 'foo7'
          import { default as d } from 'foo1'
          import e = Foo.e
          import * as f from 'foo5'
          const { ...g } = require('foo3')
          import h from 'foo2'
          const [i] = require('foo13')
          const j = require('foo6')
          import { b as k } from 'foo10'
          const { a: l } = require('foo9')
        `,
        code: dedent`
          import { default as d } from 'foo1'
          import h from 'foo2'
          const { ...g } = require('foo3')
          import 'foo4'
          import e = Foo.e
          import * as f from 'foo5'
          const j = require('foo6')
          import { c, m } from 'foo7'
          import a from 'foo8'
          const { a: l } = require('foo9')
          import { b as k } from 'foo10'
          import {} from 'foo11';
          const {} = require('foo12')
          const [i] = require('foo13')
          const [] = require('foo14')
        `,
        options: [
          {
            ...options,
            sortSideEffects: true,
            sortBy: 'specifier',
            groups: ['unknown'],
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

    it('sorts imports by module name', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        code: dedent`
          import { b1 } from 'b'
          import { a1, a2 } from 'a'
        `,
        options: [options],
      })
    })

    it('groups and sorts imports by type and source', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e1 } from 'e/a'
          import { e2 } from 'e/b'
          import path from 'path'
          import fs from 'fs'

          import type { I } from '~/i'

          import { i1, i2, i3 } from '~/i'
          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'

          import type { H } from './index.d.ts'
          import type { F } from '../f'
          import type { D } from './d'
          import type { A } from '.'

          import { K, L, M } from '../k'
          import { j } from '../j'
          import h from '../../h'
          import './style.css'
          import a from '.'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'type-internal',
              leftGroup: 'value-internal',
              right: '~/i',
              left: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './d', left: '~/i' },
          },
          {
            data: {
              rightGroup: 'value-builtin',
              leftGroup: 'type-sibling',
              left: './d',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: { right: '~/i', left: '~/c' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: '../f', left: '.' },
          },
          {
            data: { right: '../../h', left: '../f' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'value-parent',
              rightGroup: 'type-index',
              right: './index.d.ts',
              left: '../../h',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'type-import',
              leftGroup: 'value-index',
              right: 't',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './style.css', left: 't' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              left: './style.css',
              right: '../j',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: '../k', left: '../j' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import type { T } from 't'

          import { c1, c2, c3, c4 } from 'c'
          import { e2 } from 'e/b'
          import { e1 } from 'e/a'
          import path from 'path'
          import fs from 'fs'

          import type { I } from '~/i'

          import { i1, i2, i3 } from '~/i'
          import { b1, b2 } from '~/b'
          import { c1 } from '~/c'

          import type { H } from './index.d.ts'
          import type { F } from '../f'
          import type { D } from './d'
          import type { A } from '.'

          import { K, L, M } from '../k'
          import { j } from '../j'
          import './style.css'
          import h from '../../h'
          import a from '.'
        `,
        code: dedent`
          import { c1, c2, c3, c4 } from 'c'
          import { e2 } from 'e/b'
          import { e1 } from 'e/a'
          import path from 'path'

          import { b1, b2 } from '~/b'
          import type { I } from '~/i'
          import type { D } from './d'
          import fs from 'fs'
          import { c1 } from '~/c'
          import { i1, i2, i3 } from '~/i'

          import type { A } from '.'
          import type { F } from '../f'
          import h from '../../h'
          import type { H } from './index.d.ts'

          import a from '.'
          import type { T } from 't'
          import './style.css'
          import { j } from '../j'
          import { K, L, M } from '../k'
        `,
        options: [options],
      })
    })

    it('sorts imports without spacing between groups when configured', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { c1, c2, c3 } from '~/c'
          import { b1, b2 } from '~/b'
          import { e1, e2, e3 } from '../../e'
          import d from '.'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-index',
              right: 'a',
              left: '.',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'type-import',
              left: '~/c',
              right: 't',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'value-internal',
              leftGroup: 'value-parent',
              left: '../../e',
              right: '~/b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import d from '.'
          import { a1, a2, a3 } from 'a'
          import { c1, c2, c3 } from '~/c'

          import type { T } from 't'
          import { e1, e2, e3 } from '../../e'

          import { b1, b2 } from '~/b'
        `,
        output: dedent`
          import type { T } from 't'
          import { a1, a2, a3 } from 'a'
          import { c1, c2, c3 } from '~/c'
          import { b1, b2 } from '~/b'
          import { e1, e2, e3 } from '../../e'
          import d from '.'
        `,
        options: [
          {
            ...options,
            newlinesBetween: 0,
          },
        ],
      })
    })

    it('removes extra spacing between import groups', async () => {
      await valid({
        code: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '~/d', left: '~/c' },
          },
        ],
        code: dedent`
          import { A } from 'a'


          import b from '~/b'
          import c from '~/c'

          import d from '~/d'
        `,
        output: dedent`
          import { A } from 'a'

          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        options: [options],
      })
    })

    it('handles TypeScript import-equals syntax correctly', async () => {
      await valid({
        code: dedent`
          import type T = require("T")

          import c = require('c/c')
          import { A } from 'a'

          import { B } from '../b'

          import log = console.log
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../b', left: 'a' },
          },
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'value-external',
              left: 'console.log',
              right: 'c/c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import type T = require("T")

          import c = require('c/c')
          import { A } from 'a'

          import { B } from '../b'

          import log = console.log
        `,
        code: dedent`
          import type T = require("T")

          import { A } from 'a'
          import { B } from '../b'

          import log = console.log
          import c = require('c/c')
        `,
        options: [options],
      })
    })

    it('groups all type imports together when specific type groups not configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'
          import type { U } from '~/u'
          import type { V } from 'v'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              left: '../t',
              right: '~/u',
            },
            messageId: 'extraSpacingBetweenImports',
          },
          {
            data: {
              left: '~/u',
              right: 'v',
            },
            messageId: 'extraSpacingBetweenImports',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'type',
              ['builtin', 'external'],
              'internal',
              ['parent', 'sibling', 'index'],
            ],
          },
        ],
        code: dedent`
          import type { T } from '../t'

          import type { U } from '~/u'

          import type { V } from 'v'
        `,
        output: dedent`
          import type { T } from '../t'
          import type { U } from '~/u'
          import type { V } from 'v'
        `,
      })
    })

    it('preserves inline comments during sorting', async () => {
      await valid({
        code: dedent`
          import { b1, b2 } from 'b' // Comment
          import { a } from 'a'
          import { c } from 'c'
        `,
        options: [options],
      })
    })

    it('keeps multiline trailing block comments anchored when sorting', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaa', left: 'b' },
          },
        ],
        output: dedent`
          import aaa from 'aaa' /* comment
          */
          import b from 'b'
        `,
        code: dedent`
          import b from 'b' /* comment
          */
          import aaa from 'aaa'
        `,
        options: [options],
      })
    })

    it('ignores comments when calculating spacing between imports', async () => {
      await valid({
        code: dedent`
          import type { T } from 't'

          // @ts-expect-error missing types
          import { t } from 't'
        `,
        options: [options],
      })
    })

    it('stops grouping imports when other statements appear between them', async () => {
      await valid({
        code: dedent`
          import type { V } from 'v'

          export type { U } from 'u'

          import type { T1, T2 } from 't'
        `,
        options: [options],
      })
    })

    it('groups style imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'

          import styles from '../s.css'
          import './t.css'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'style'],
          },
        ],
      })
    })

    it('groups side-effect imports separately when configured', async () => {
      await valid({
        code: dedent`
          import { A } from '../a'
          import { b } from './b'

          import '../c.js'
          import './d'
        `,
        options: [
          {
            ...options,
            groups: ['unknown', 'side-effect'],
          },
        ],
      })
    })

    it('groups builtin types separately from other type imports', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['type-builtin', 'type-import'],
          },
        ],
        code: dedent`
          import type { Server } from 'http'

          import type { a } from 'a'
        `,
      })
    })

    it('handles imports with semicolons correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: './index', left: 'a' },
          },
        ],
        output: dedent`
          import a from 'a';

          import b from './index';
        `,
        code: dedent`
          import a from 'a';
          import b from './index';
        `,
        options: [options],
      })
    })

    it('removes extra spacing and sorts imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: './b', left: 'a' },
          },
          {
            data: {
              rightGroup: 'value-external',
              leftGroup: 'value-sibling',
              left: './b',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        code: dedent`
          import { a } from 'a'


          import { b } from './b'



          import { c } from 'c'
        `,
        output: dedent`
          import { a } from 'a'
          import { c } from 'c'

          import { b } from './b'
        `,
        options: [options],
      })
    })

    it('supports custom import groups with primary and secondary categories', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                elementNamePattern: ['^t$', '^@a/.+'],
                groupName: 'primary',
              },
              {
                elementNamePattern: '^@b/.+',
                groupName: 'secondary',
                modifiers: ['value'],
              },
            ],
            groups: ['type', 'primary', 'secondary', 'unknown'],
          },
        ],
        errors: [
          {
            messageId: 'extraSpacingBetweenImports',
            data: { right: '@a/a1', left: 't' },
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '@b/b1', left: '@a/a2' },
          },
          {
            data: {
              left: '@b/b3',
              right: 'c',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import type { T } from 't'
          import a1 from '@a/a1'
          import a2 from '@a/a2'

          import b1 from '@b/b1'
          import b2 from '@b/b2'
          import b3 from '@b/b3'

          import { c } from 'c'
        `,
        code: dedent`
          import type { T } from 't'

          import a1 from '@a/a1'
          import a2 from '@a/a2'
          import b1 from '@b/b1'
          import b2 from '@b/b2'
          import b3 from '@b/b3'
          import { c } from 'c'
        `,
      })
    })

    it('marks submodule imports as internal by default', async () => {
      await valid({
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '#c', left: '#b' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: '#b', left: '#c' },
          },
        ],
        output: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'

          import { b1, b2 } from '#b'
          import c from '#c'

          import { d } from '../d'
        `,
        code: dedent`
          import type { T } from 'a'

          import { a } from 'a'

          import type { S } from '#b'
          import c from '#c'
          import { b1, b2 } from '#b'

          import { d } from '../d'
        `,
        options: [options],
      })
    })

    it('recognizes Bun built-in modules when configured', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        code: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'external',
              rightGroup: 'builtin',
              right: 'bun:test',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['builtin', 'external', 'unknown'],
            newlinesBetween: 0,
            environment: 'bun',
          },
        ],
        output: dedent`
          import { expect } from 'bun:test'
          import { a } from 'a'
        `,
        code: dedent`
          import { a } from 'a'
          import { expect } from 'bun:test'
        `,
      })
    })

    it('sorts CommonJS require imports by module name', async () => {
      await valid({
        code: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          const { a1, a2 } = require('a')
          const { b1 } = require('b')
        `,
        code: dedent`
          const { b1 } = require('b')
          const { a1, a2 } = require('a')
        `,
        options: [options],
      })
    })

    it('groups and sorts CommonJS require imports by type and source', async () => {
      await valid({
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e1 } = require('e/a')
          const { e2 } = require('e/b')
          const path = require('path')
          const fs = require('fs')

          const { i1, i2, i3 } = require('~/i')
          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')

          const { K, L, M } = require('../k')
          const { j } = require('../j')
          const h = require('../../h')
          const a = require('.')
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'value-internal',
              rightGroup: 'value-builtin',
              left: '~/b',
              right: 'fs',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/c', left: 'fs' },
          },
          {
            data: { right: '~/i', left: '~/c' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: '../../h',
              right: '.',
            },
            messageId: 'extraSpacingBetweenImports',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: '../j', left: '.' },
          },
          {
            data: { right: '../k', left: '../j' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e2 } = require('e/b')
          const { e1 } = require('e/a')
          const path = require('path')
          const fs = require('fs')

          const { i1, i2, i3 } = require('~/i')
          const { b1, b2 } = require('~/b')
          const { c1 } = require('~/c')

          const { K, L, M } = require('../k')
          const { j } = require('../j')
          const h = require('../../h')
          const a = require('.')
        `,
        code: dedent`
          const { c1, c2, c3, c4 } = require('c')
          const { e2 } = require('e/b')
          const { e1 } = require('e/a')
          const path = require('path')

          const { b1, b2 } = require('~/b')
          const fs = require('fs')
          const { c1 } = require('~/c')
          const { i1, i2, i3 } = require('~/i')

          const h = require('../../h')

          const a = require('.')
          const { j } = require('../j')
          const { K, L, M } = require('../k')
        `,
        options: [options],
      })
    })

    it('preserves side-effect import order when sorting disabled', async () => {
      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import a from 'aaaa'

          import 'bbb'
          import './cc'
          import '../d'
        `,
      })

      await valid({
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'side-effect',
              rightGroup: 'external',
              left: 'bbb',
              right: 'e',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaaa', left: 'e' },
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../d', left: 'aaaa' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: false,
          },
        ],
        output: dedent`
          import a from 'aaaa'
          import e from 'e'

          import './cc'
          import 'bbb'
          import '../d'
        `,
        code: dedent`
          import './cc'
          import 'bbb'
          import e from 'e'
          import a from 'aaaa'
          import '../d'
        `,
      })
    })

    it('sorts side-effect imports when sorting enabled', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'c' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aaa', left: 'bb' },
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'side-effect', 'unknown'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import 'aaa'
          import 'bb'
          import 'c'
        `,
        code: dedent`
          import 'c'
          import 'bb'
          import 'aaa'
        `,
      })
    })

    it('preserves original order when side-effect imports are not grouped', async () => {
      await invalid({
        output: dedent`
          import "./z-side-effect.scss";
          import a from "./aa";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import a from "./aa";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
        `,
        errors: [
          {
            data: { right: './aa', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
      })
    })

    it('groups side-effect imports together without sorting them', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import b from "./b";
          import a from "./a";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'unknown'],
          },
        ],
      })
    })

    it('groups side-effect and style imports together in same group without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect.scss";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'

          import b from "./b";
          import a from "./a";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: [['side-effect', 'side-effect-style'], 'unknown'],
          },
        ],
      })
    })

    it('separates side-effect and style imports into distinct groups without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              left: './z-side-effect.scss',
              right: './b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect',
              right: './b-side-effect',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './g-side-effect.css', left: './b-side-effect' },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              leftGroup: 'side-effect-style',
              left: './g-side-effect.css',
              rightGroup: 'side-effect',
              right: './a-side-effect',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import './b-side-effect'
          import './a-side-effect'

          import "./z-side-effect.scss";
          import "./g-side-effect.css";

          import b from "./b";
          import a from "./a";
        `,
        code: dedent`
          import "./z-side-effect.scss";
          import b from "./b";
          import './b-side-effect'
          import "./g-side-effect.css";
          import './a-side-effect'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect', 'side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('groups style side-effect imports separately without sorting', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './b-side-effect.scss',
              leftGroup: 'unknown',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './b-side-effect.scss',
              right: './g-side-effect',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect-style',
              right: './a-side-effect.css',
              left: './g-side-effect',
              leftGroup: 'unknown',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: './a-side-effect.css',
              right: './a',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import "./z-side-effect";
          import './b-side-effect.scss'
          import './a-side-effect.css'

          import "./g-side-effect";
          import b from "./b";
          import a from "./a";
        `,
        code: dedent`
          import "./z-side-effect";
          import b from "./b";
          import './b-side-effect.scss'
          import "./g-side-effect";
          import './a-side-effect.css'
          import a from "./a";
        `,
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'unknown'],
          },
        ],
      })
    })

    it('ignores fallback sorting for side-effect imports', async () => {
      await valid({
        options: [
          {
            groups: ['side-effect', 'side-effect-style'],
            fallbackSort: { type: 'alphabetical' },
          },
        ],
        code: dedent`
          import 'b';
          import 'a';

          import 'b.css';
          import 'a.css';
        `,
      })
    })

    it('handles special characters with trim option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'trim',
          },
        ],
        code: dedent`
          import '_a'
          import 'b'
          import '_c'
        `,
      })
    })

    it('handles special characters with remove option', async () => {
      await valid({
        options: [
          {
            ...options,
            specialCharacters: 'remove',
          },
        ],
        code: dedent`
          import 'ab'
          import 'a_c'
        `,
      })
    })

    it('supports locale-specific sorting', async () => {
      await valid({
        code: dedent`
          import '你好'
          import '世界'
          import 'a'
          import 'A'
          import 'b'
          import 'B'
        `,
        options: [{ ...options, locales: 'zh-CN' }],
      })
    })

    it.each([['removes newlines with 0 option', 0]])(
      '%s',
      async (_description, newlinesBetween) => {
        await invalid({
          errors: [
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/y', left: 'aaaa' },
            },
            {
              data: { right: '~/bb', left: '~/z' },
              messageId: 'unexpectedImportsOrder',
            },
            {
              messageId: 'extraSpacingBetweenImports',
              data: { right: '~/bb', left: '~/z' },
            },
          ],
          code: dedent`
              import { A } from 'aaaa'


             import y from '~/y'
            import z from '~/z'

                import b from '~/bb'
          `,
          output: dedent`
              import { A } from 'aaaa'
             import b from '~/bb'
            import y from '~/y'
                import z from '~/z'
          `,
          options: [
            {
              ...options,
              newlinesBetween,
            },
          ],
        })
      },
    )

    it.each([
      ['enforces spacing when global option is 2 and group option is 0', 2, 0],
      [
        'enforces spacing when global option is 2 and group option is ignore',
        2,
        'ignore',
      ],
      ['enforces spacing when global option is 0 and group option is 2', 0, 2],
      [
        'enforces spacing when global option is ignore and group option is 2',
        'ignore',
        2,
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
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
              messageId: 'missedSpacingBetweenImports',
              data: { right: 'b', left: 'a' },
            },
          ],
          output: dedent`
            import { a } from 'a';


            import { b } from 'b';
          `,
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it.each([
      [
        'removes spacing when 0 option exists between groups regardless of global setting 1',
        1,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 2',
        2,
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting ignore',
        'ignore',
      ],
      [
        'removes spacing when 0 option exists between groups regardless of global setting 0',
        0,
      ],
    ])('%s', async (_description, globalNewlinesBetween) => {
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
              {
                elementNamePattern: 'c',
                groupName: 'c',
              },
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
            messageId: 'extraSpacingBetweenImports',
            data: { right: 'b', left: 'a' },
          },
        ],
        output: dedent`
          import { a } from 'a';
          import { b } from 'b';
        `,
        code: dedent`
          import { a } from 'a';

          import { b } from 'b';
        `,
      })
    })

    it.each([
      [
        'preserves existing spacing when ignore and 0 options are combined',
        'ignore',
        0,
      ],
      [
        'preserves existing spacing when 0 and ignore options are combined',
        0,
        'ignore',
      ],
    ])(
      '%s',
      async (_description, globalNewlinesBetween, groupNewlinesBetween) => {
        await valid({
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
          code: dedent`
            import { a } from 'a';

            import { b } from 'b';
          `,
        })

        await valid({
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
          code: dedent`
            import { a } from 'a';
            import { b } from 'b';
          `,
        })
      },
    )

    it('preserves inline comments when reordering elements', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'unknown',
              leftGroup: 'external',
              right: './a',
              left: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import { a } from './a' // Comment after

          import { b } from 'b'
          import { c } from 'c'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from './a' // Comment after

          import { c } from 'c'
        `,
        options: [
          {
            groups: ['unknown', 'external'],
            newlinesBetween: 1,
          },
        ],
      })
    })

    it.each([
      ['preserves partition boundaries regardless of newlinesBetween 0', 0],
    ])('%s', async (_description, newlinesBetween) => {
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
            newlinesBetween,
          },
        ],
        output: dedent`
          import a from 'a';

          // Partition comment

          import { b } from './bb';
          import { c } from './c';
        `,
        code: dedent`
          import a from 'a';

          // Partition comment

          import { c } from './c';
          import { b } from './bb';
        `,
        errors: [
          {
            data: { right: './bb', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
      })
    })

    it('sorts inline imports correctly', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "aa"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "aa"
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          import { a } from "aa"; import { b } from "b";
        `,
        code: dedent`
          import { b } from "b"; import { a } from "aa";
        `,
        options: [options],
      })
    })

    it('allows partitioning by new lines', async () => {
      await invalid({
        output: dedent`
          import * as organisms from "./organisms";
          import * as shared from "./shared";
          import * as atoms from "./atoms";

          import { AnotherNamed } from './second-folder';
          import { Named } from './folder';
        `,
        code: dedent`
          import * as organisms from "./organisms";
          import * as atoms from "./atoms";
          import * as shared from "./shared";

          import { AnotherNamed } from './second-folder';
          import { Named } from './folder';
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
        errors: [
          {
            data: { right: './shared', left: './atoms' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
      })
    })

    it('creates partitions based on matching comments', async () => {
      await invalid({
        output: dedent`
          // Part: A
          // Not partition comment
          import bbb from './bbb';
          import cc from './cc';
          import d from './d';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          // Not partition comment
          import fff from './fff';
          import gg from './gg';
        `,
        code: dedent`
          // Part: A
          import cc from './cc';
          import d from './d';
          // Not partition comment
          import bbb from './bbb';
          // Part: B
          import aaaa from './aaaa';
          import e from './e';
          // Part: C
          import gg from './gg';
          // Not partition comment
          import fff from './fff';
        `,
        errors: [
          {
            data: { right: './bbb', left: './d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: './fff', left: './gg' },
            messageId: 'unexpectedImportsOrder',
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
          // Comment
          import bb from './bb';
          // Other comment
          import a from './a';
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
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import bb from './bb'
          import c from './c'
          /* Other */
          import e from './e'
        `,
        code: dedent`
          /* Partition Comment */
          // Part: A
          import d from './d'
          // Part: B
          import aaa from './aaa'
          import c from './c'
          import bb from './bb'
          /* Other */
          import e from './e'
        `,
        errors: [
          {
            data: { right: './bb', left: './c' },
            messageId: 'unexpectedImportsOrder',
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
          import e from './e'
          import f from './f'
          // I am a partition comment because I don't have f o o
          import a from './a'
          import b from './b'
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
            data: { right: './aa', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          /* Comment */
          import a from './aa'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          /* Comment */
          import a from './aa'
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
          import b from './b'
          // Comment
          import a from './a'
        `,
      })
    })

    it('matches specific line comment patterns', async () => {
      await valid({
        options: [
          {
            ...options,
            partitionByComment: {
              line: ['a', 'b'],
            },
          },
        ],
        code: dedent`
          import c from './c'
          // b
          import b from './b'
          // a
          import a from './a'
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
          import b from './b'
          // I am a partition comment because I don't have f o o
          import a from './a'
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
            data: { right: './aa', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          // Comment
          import a from './aa'
          import b from './b'
        `,
        code: dedent`
          import b from './b'
          // Comment
          import a from './aa'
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
          import b from './b'
          /* Comment */
          import a from './a'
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
          import c from './c'
          /* b */
          import b from './b'
          /* a */
          import a from './a'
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
          import b from './bb'
          /* I am a partition comment because I don't have f o o */
          import a from './a'
        `,
      })
    })

    it('supports style imports with query parameters', async () => {
      await valid({
        code: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'unknown',
              right: './b.css?raw',
              rightGroup: 'style',
              left: './a.js',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from './b.css?raw'
          import c from './c.css'

          import a from './a.js'
        `,
        code: dedent`
          import a from './a.js'
          import b from './b.css?raw'
          import c from './c.css'
        `,
        options: [
          {
            ...options,
            groups: ['style', 'unknown'],
          },
        ],
      })
    })

    it('prioritizes index types over sibling types', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'type-sibling',
              rightGroup: 'type-index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-index', 'type-sibling'],
          },
        ],
        output: dedent`
          import type b from './index'

          import type a from './a'
        `,
        code: dedent`
          import type a from './a'

          import type b from './index'
        `,
      })
    })

    it('prioritizes index imports over sibling imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'sibling',
              rightGroup: 'index',
              right: './index',
              left: './a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['index', 'sibling'],
          },
        ],
        output: dedent`
          import b from './index'

          import a from './a'
        `,
        code: dedent`
          import a from './a'

          import b from './index'
        `,
      })
    })

    it('prioritizes style side-effects over generic side-effects', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-style',
              leftGroup: 'side-effect',
              right: 'style.css',
              left: 'something',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-style', 'side-effect'],
          },
        ],
        output: dedent`
          import 'style.css'

          import 'something'
        `,
        code: dedent`
          import 'something'

          import 'style.css'
        `,
      })
    })

    it('prioritizes side-effects over style imports with default exports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect',
              right: 'something',
              leftGroup: 'style',
              left: 'style.css',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect', 'style'],
          },
        ],
        output: dedent`
          import 'something'

          import style from 'style.css'
        `,
        code: dedent`
          import style from 'style.css'

          import 'something'
        `,
      })
    })

    it('prioritizes style imports over other import types', async () => {
      await invalid({
        errors: [
          {
            data: { right: './index', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: '#subpath', left: './index' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: '#subpath',
              right: '$path',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'timers', left: 'd' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              leftGroup: 'builtin',
              rightGroup: 'style',
              right: 'style.css',
              left: 'timers',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              'style',
              [
                'index',
                'internal',
                'subpath',
                'external',
                'sibling',
                'builtin',
                'parent',
                'tsconfig-path',
              ],
            ],
            tsconfig: { rootDir: '.' },
          },
        ],
        output: dedent`
          import style from 'style.css'

          import tsConfigPath from '$path'
          import subpath from '#subpath'
          import c from './index'
          import e from 'timers'
          import a from '../a'
          import b from './b'
          import d from 'd'
        `,
        code: dedent`
          import a from '../a'
          import b from './b'
          import c from './index'
          import subpath from '#subpath'
          import tsConfigPath from '$path'
          import d from 'd'
          import e from 'timers'

          import style from 'style.css'
        `,
        before: () => {
          mockReadClosestTsConfigByPathWith({
            paths: {
              $path: ['./path'],
            },
          })
        },
      })
    })

    it('prioritizes external imports over generic import group', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'import',
              left: './aa',
              right: 'b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['external', 'import'],
          },
        ],
        output: dedent`
          import b from 'b'

          import a from './aa'
        `,
        code: dedent`
          import a from './aa'

          import b from 'b'
        `,
      })
    })

    it('prioritizes type imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              leftGroup: 'ts-equals-import',
              rightGroup: 'type-import',
              right: './types',
              left: './z',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['type-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import type { Types } from './types'

          import z = require('./z')
        `,
        code: dedent`
          import z = require('./z')

          import type { Types } from './types'
        `,
      })
    })

    it('prioritizes side-effect imports over value imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'side-effect-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['side-effect-import', 'external', 'value-import'],
            sortSideEffects: true,
          },
        ],
        output: dedent`
          import "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import "./z"
        `,
      })
    })

    it('prioritizes value imports over TypeScript equals imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'value-import',
              leftGroup: 'external',
              right: 'z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['value-import', 'external', 'ts-equals-import'],
          },
        ],
        output: dedent`
          import z = z

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = z
        `,
      })
    })

    it('prioritizes TypeScript equals imports over require imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'ts-equals-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['ts-equals-import', 'external', 'require-import'],
          },
        ],
        output: dedent`
          import z = require('./z')

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z = require('./z')
        `,
      })
    })

    it('prioritizes default imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'default-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['default-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, { z } from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, { z } from "./z"
        `,
      })
    })

    it('prioritizes wildcard imports over named imports', async () => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'wildcard-import',
              leftGroup: 'external',
              right: './z',
              left: 'f',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['wildcard-import', 'external', 'named-import'],
          },
        ],
        output: dedent`
          import z, * as z from "./z"

          import f from 'f'
        `,
        code: dedent`
          import f from 'f'

          import z, * as z from "./z"
        `,
      })
    })

    it.each([
      ['filters on element name pattern with string', 'hello'],
      ['filters on element name pattern with array', ['noMatch', 'hello']],
      [
        'filters on element name pattern with regex object',
        { pattern: 'HELLO', flags: 'i' },
      ],
      [
        'filters on element name pattern with array containing regex',
        ['noMatch', { pattern: 'HELLO', flags: 'i' }],
      ],
    ])('%s', async (_description, elementNamePattern) => {
      await invalid({
        errors: [
          {
            data: {
              rightGroup: 'importsStartingWithHello',
              right: 'helloImport',
              leftGroup: 'unknown',
              left: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'importsStartingWithHello',
                elementNamePattern,
              },
            ],
            groups: ['importsStartingWithHello', 'unknown'],
          },
        ],
        output: dedent`
          import hello from 'helloImport'

          import a from 'a'
        `,
        code: dedent`
          import a from 'a'

          import hello from 'helloImport'
        `,
      })
    })

    it('sorts custom groups by overriding type and order settings', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'bb', left: 'a' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'ccc', left: 'bb' },
          },
          {
            data: { right: 'dddd', left: 'ccc' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'reversedExternalImportsByLineLength',
              leftGroup: 'unknown',
              left: './jjjjj',
              right: 'eee',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            customGroups: [
              {
                groupName: 'reversedExternalImportsByLineLength',
                selector: 'external',
                type: 'line-length',
                order: 'desc',
              },
            ],
            groups: ['reversedExternalImportsByLineLength', 'unknown'],
            newlinesBetween: 'ignore',
            type: 'alphabetical',
            order: 'asc',
          },
        ],
        output: dedent`
          import dddd from 'dddd'
          import ccc from 'ccc'
          import eee from 'eee'
          import bb from 'bb'
          import ff from 'ff'
          import a from 'a'
          import g from 'g'
          import h from './h'
          import i from './i'
          import jjjjj from './jjjjj'
        `,
        code: dedent`
          import a from 'a'
          import bb from 'bb'
          import ccc from 'ccc'
          import dddd from 'dddd'
          import jjjjj from './jjjjj'
          import eee from 'eee'
          import ff from 'ff'
          import g from 'g'
          import h from './h'
          import i from './i'
        `,
      })
    })

    it('sorts custom groups using fallback sort settings', async () => {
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
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import fooBar from 'fooBar'
          import fooZar from 'fooZar'
        `,
        code: dedent`
          import fooZar from 'fooZar'
          import fooBar from 'fooBar'
        `,
      })
    })

    it('preserves order for custom groups with unsorted type', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                groupName: 'unsortedExternalImports',
                selector: 'external',
                type: 'unsorted',
              },
            ],
            groups: ['unsortedExternalImports', 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'unsortedExternalImports',
              leftGroup: 'unknown',
              left: './something',
              right: 'c',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import c from 'c'
          import something from './something'
        `,
        code: dedent`
          import b from 'b'
          import a from 'a'
          import d from 'd'
          import e from 'e'
          import something from './something'
          import c from 'c'
        `,
      })
    })

    it('sorts custom group blocks with complex selectors', async () => {
      await invalid({
        options: [
          {
            customGroups: [
              {
                anyOf: [
                  {
                    selector: 'external',
                  },
                  {
                    selector: 'sibling',
                    modifiers: ['type'],
                  },
                ],
                groupName: 'externalAndTypeSiblingImports',
              },
            ],
            groups: [['externalAndTypeSiblingImports', 'index'], 'unknown'],
            newlinesBetween: 'ignore',
          },
        ],
        errors: [
          {
            data: {
              rightGroup: 'externalAndTypeSiblingImports',
              leftGroup: 'unknown',
              right: './c',
              left: './b',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: { right: './index', left: 'e' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import type c from './c'
          import type d from './d'
          import i from './index'
          import a from 'a'
          import e from 'e'
          import b from './b'
        `,
        code: dedent`
          import a from 'a'
          import b from './b'
          import type c from './c'
          import type d from './d'
          import e from 'e'
          import i from './index'
        `,
      })
    })

    it('detects TypeScript import-equals dependencies', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import { aImport } from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import { aImport } from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import * as aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import * as aImport from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport from "b";
        `,
      })

      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: ['unknown'],
          },
        ],
        output: dedent`
          import aImport = require("b")
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport = require("b")
        `,
      })
    })

    it('prioritizes dependencies over group configuration', async () => {
      await valid({
        options: [
          {
            ...options,
            customGroups: [
              {
                groupName: 'importsStartingWithA',
                elementNamePattern: '^a',
              },
              {
                groupName: 'importsStartingWithB',
                elementNamePattern: '^b',
              },
            ],
            groups: ['importsStartingWithA', 'importsStartingWithB'],
          },
        ],
        code: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
      })

      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                groupName: 'importsStartingWithA',
                elementNamePattern: '^a',
              },
              {
                groupName: 'importsStartingWithB',
                elementNamePattern: '^b',
              },
            ],
            groups: ['importsStartingWithA', 'importsStartingWithB'],
          },
        ],
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
          {
            data: {
              left: 'aImport.a1.a2',
              right: 'b',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import aImport from "b";
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;
          import aImport from "b";
        `,
      })
    })

    it('prioritizes dependencies over partition comments', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import aImport from "b";

          // Part: 1
          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;

          // Part: 1
          import aImport from "b";
        `,
        options: [
          {
            ...options,
            partitionByComment: '^Part',
          },
        ],
      })
    })

    it('prioritizes dependencies over newline-based partitions', async () => {
      await invalid({
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
        errors: [
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import aImport from "b";

          import a = aImport.a1.a2;
        `,
        code: dedent`
          import a = aImport.a1.a2;

          import aImport from "b";
        `,
      })
    })

    it('prioritizes content separation over dependencies', async () => {
      await invalid({
        errors: [
          {
            data: { nodeDependentOnRight: 'yImport.y1.y2', right: 'z' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
          {
            data: { nodeDependentOnRight: 'aImport.a1.a2', right: 'b' },
            messageId: 'unexpectedImportsDependencyOrder',
          },
        ],
        output: dedent`
          import f = fImport.f1.f2;

          import yImport from "z";

          import y = yImport.y1.y2;

          export { something } from "something";

          import aImport from "b";

          import a = aImport.a1.a2;

          import fImport from "g";
        `,
        code: dedent`
          import f = fImport.f1.f2;

          import y = yImport.y1.y2;

          import yImport from "z";

          export { something } from "something";

          import a = aImport.a1.a2;

          import aImport from "b";

          import fImport from "g";
        `,
        options: [
          {
            ...options,
            newlinesBetween: 'ignore',
            newlinesInside: 'ignore',
            partitionByNewLine: true,
          },
        ],
      })
    })

    it('ignores shebang comments when sorting imports', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          import { a } from 'aa'
          import { b } from 'b'
        `,
        code: dedent`
          #!/usr/bin/node
          import { b } from 'b'
          import { a } from 'aa'
        `,
        options: [options],
      })
    })

    it('treats @ symbol pattern as internal imports', async () => {
      await invalid({
        options: [
          {
            ...options,
            groups: ['external', 'internal'],
            newlinesBetween: 1,
          },
        ],
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '@/a', left: 'b' },
          },
        ],
        output: dedent`
          import { b } from 'b'

          import { a } from '@/a'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from '@/a'
        `,
      })
    })

    it('reports missing comments above import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above a', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { missedCommentAbove: 'Comment above b', right: './b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'Comment above a', group: ['external'] },
              { commentAbove: 'Comment above b', group: 'unknown' },
            ],
          },
        ],
        output: dedent`
          // Comment above a
          import { a } from "a";

          // Comment above b
          import { b } from "./b";
        `,
        code: dedent`
          import { a } from "a";

          import { b } from "./b";
        `,
      })
    })

    it('reports missing comments for single import groups', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'a' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'unknown' }],
          },
        ],
        output: dedent`
          // Comment above
          import { a } from "a";
        `,
        code: dedent`
          import { a } from "a";
        `,
      })
    })

    it('ignores shebangs and top-level comments when adding group comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'Comment above', right: 'b' },
            messageId: 'missedCommentAboveImport',
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'aa', left: 'b' },
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above
          import a from "aa";
          import b from "b";
        `,
        options: [
          {
            ...options,
            groups: [{ commentAbove: 'Comment above', group: 'external' }],
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          import b from "b";
          import a from "aa";
        `,
      })
    })

    it.each([
      [
        'detects existing line comment with extra spaces',
        '//   Comment above  ',
      ],
      [
        'detects existing line comment with different case',
        '//   comment above  ',
      ],
      [
        'detects existing block comment with standard format',
        dedent`
          /**
           * Comment above
           */
        `,
      ],
      [
        'detects existing block comment with surrounding text',
        dedent`
          /**
           * Something before
           * CoMmEnT ABoVe
           * Something after
           */
        `,
      ],
    ])('%s', async (_description, comment) => {
      await valid({
        options: [
          {
            ...options,
            groups: [
              'external',
              { commentAbove: 'Comment above', group: 'unknown' },
            ],
          },
        ],
        code: dedent`
          import a from "a";

          ${comment}
          import b from "./b";
        `,
      })
    })

    it('removes and repositions invalid auto-added comments', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal', right: '~/d' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: { right: '~/cc', left: '~/d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              rightGroup: 'sibling',
              leftGroup: 'internal',
              right: './bbb',
              left: '~/cc',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './bbb',
              right: 'aaaa',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { commentAbove: 'sibling', group: 'sibling' },
              { commentAbove: 'internal', group: 'internal' },
            ],
          },
        ],
        output: dedent`
          // external
          import a from "aaaa";

          // sibling
          import b from './bbb';

          // internal
          import c from '~/cc';
          import d from '~/d';
        `,
        code: dedent`
          import d from '~/d';
          // internal
          import c from '~/cc';

          // sibling
          import b from './bbb';

          // external
          import a from "aaaa";
        `,
      })
    })

    it('handles complex scenarios with multiple error types and comment management', async () => {
      await invalid({
        errors: [
          {
            data: { missedCommentAbove: 'internal or sibling', right: './c' },
            messageId: 'missedCommentAboveImport',
          },
          {
            data: {
              rightGroup: 'external',
              leftGroup: 'sibling',
              left: './c',
              right: 'a',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '~/b', left: 'a' },
          },
          {
            data: { missedCommentAbove: 'internal or sibling', right: '~/b' },
            messageId: 'missedCommentAboveImport',
          },
        ],
        code: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above c
          // external
          import c from './c'; // Comment after c
          // Comment above a
          // internal or sibling
          import a from "a"; // Comment after a
          // Comment above b
          // external
          import b from '~/b'; // Comment after b
        `,
        options: [
          {
            ...options,
            groups: [
              { commentAbove: 'external', group: 'external' },
              { newlinesBetween: 1 },
              {
                commentAbove: 'internal or sibling',
                group: ['internal', 'sibling'],
              },
            ],
            newlinesBetween: 0,
          },
        ],
        output: dedent`
          #!/usr/bin/node
          // Some disclaimer

          // Comment above a
          // external
          import a from "a"; // Comment after a

          // internal or sibling
          // Comment above c
          import c from './c'; // Comment after c
          // Comment above b
          import b from '~/b'; // Comment after b
        `,
      })
    })

    it('handles complex import formatting with line length constraints', async () => {
      await invalid({
        output: dedent`
          import {
            ICantBelieveHowLong,
            ICantHandleHowLong,
            KindaLong,
            Long,
            ThisIsTheLongestEver,
            WowSoLong,
          } from 'app/components/Short';
          import ThereIsTwoOfMe, {
            SoWeShouldSplitUpSinceWeAreInDifferentSections
          } from 'IWillDefinitelyBeSplitUp';
          import Short from 'app/components/LongName';
          import { ThisIsApprox, SeventyNine } from '~CharactersLongAndShouldNotBeSplit';
          import { EvenThoughThisIsLongItShouldNotGetSplitUpAsItThereIsOnlyOne } from 'IWillNotBeSplitUp';
          import EvenThoughThisIsLongItShouldNotBePutOntoAnyNewLinesAsThereIsOnlyOne from 'IWillNotBePutOntoNewLines';
        `,
        code: dedent`
          import { ThisIsApprox, SeventyNine } from '~CharactersLongAndShouldNotBeSplit';
          import { EvenThoughThisIsLongItShouldNotGetSplitUpAsItThereIsOnlyOne } from 'IWillNotBeSplitUp';
          import Short from 'app/components/LongName';
          import {
            ICantBelieveHowLong,
            ICantHandleHowLong,
            KindaLong,
            Long,
            ThisIsTheLongestEver,
            WowSoLong,
          } from 'app/components/Short';
          import EvenThoughThisIsLongItShouldNotBePutOntoAnyNewLinesAsThereIsOnlyOne from 'IWillNotBePutOntoNewLines';
          import ThereIsTwoOfMe, {
            SoWeShouldSplitUpSinceWeAreInDifferentSections
          } from 'IWillDefinitelyBeSplitUp';
        `,
        errors: [
          {
            data: {
              right: 'app/components/LongName',
              left: 'IWillNotBeSplitUp',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: 'app/components/LongName',
              right: 'app/components/Short',
            },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: {
              left: 'IWillNotBePutOntoNewLines',
              right: 'IWillDefinitelyBeSplitUp',
            },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [
          {
            ...options,
            maxLineLength: 80,
            order: 'asc',
          },
        ],
      })
    })

    it('sorts imports by line-length even when sortBy is "specifier"', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'foo3', left: 'foo2' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'Foo.e', left: 'foo4' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo5', left: 'Foo.e' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo6', left: 'foo5' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo7', left: 'foo6' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo9', left: 'foo8' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo11', left: 'foo10' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo12', left: 'foo11' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          const { a: llllllllllll } = require('foo9')
          import { ccc, mmmmmmmmmmmmm } from 'foo7'
          import { bb as kkkkkkkkkkk } from 'foo9'
          import { default as dddd } from 'foo1'
          const { ...ggggggg } = require('foo3')
          const [iiiiiiiii] = require('foo12')
          const jjjjjjjjjj = require('foo6')
          import * as ffffff from 'foo5'
          import hhhhhhhh from 'foo2'
          const {} = require('foo11')
          const [] = require('foo13')
          import {} from 'foo10';
          import eeeee = Foo.e
          import a from 'foo8'
          import 'foo4'
        `,
        code: dedent`
          import { default as dddd } from 'foo1'
          import hhhhhhhh from 'foo2'
          const { ...ggggggg } = require('foo3')
          import 'foo4'
          import eeeee = Foo.e
          import * as ffffff from 'foo5'
          const jjjjjjjjjj = require('foo6')
          import { ccc, mmmmmmmmmmmmm } from 'foo7'
          import a from 'foo8'
          const { a: llllllllllll } = require('foo9')
          import { bb as kkkkkkkkkkk } from 'foo9'
          import {} from 'foo10';
          const {} = require('foo11')
          const [iiiiiiiii] = require('foo12')
          const [] = require('foo13')
        `,
        options: [
          {
            ...options,
            sortSideEffects: true,
            sortBy: 'specifier',
            groups: ['unknown'],
          },
        ],
      })
    })
  })

  describe('type-import-first', () => {
    let options = {
      type: 'alphabetical',
      groups: ['unknown'],
    } as const

    it('does not enforce sorting between two type or value imports', async () => {
      await valid({
        options: [
          {
            ...options,
            type: 'type-import-first',
          },
        ],
        code: dedent`
          import type { Type } from 'b'
          import type { Type } from 'a'
        `,
      })

      await valid({
        options: [
          {
            ...options,
            type: 'type-import-first',
          },
        ],
        code: dedent`
          import { b } from 'b'
          import { a } from 'a'
        `,
      })
    })

    it('sorts type and value imports correctly with fallback sort', async () => {
      await invalid({
        options: [
          {
            ...options,
            fallbackSort: {
              type: 'type-import-first',
              order: 'asc',
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'a' },
          },
        ],
        output: dedent`
          import type { Type } from 'a'
          import { value } from 'a'
        `,
        code: dedent`
          import { value } from 'a'
          import type { Type } from 'a'
        `,
      })

      await invalid({
        options: [
          {
            ...options,
            fallbackSort: {
              type: 'type-import-first',
              order: 'desc',
            },
          },
        ],
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'a' },
          },
        ],
        output: dedent`
          import { value } from 'a'
          import type { Type } from 'a'
        `,
        code: dedent`
          import type { Type } from 'a'
          import { value } from 'a'
        `,
      })
    })

    it('sorts type and value imports correctly with fallback sort in custom groups', async () => {
      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                fallbackSort: {
                  type: 'type-import-first',
                  order: 'asc',
                },
                groupName: 'group',
                selector: 'import',
              },
            ],
            groups: ['group'],
          },
        ],
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'a' },
          },
        ],
        output: dedent`
          import type { Type } from 'a'
          import { value } from 'a'
        `,
        code: dedent`
          import { value } from 'a'
          import type { Type } from 'a'
        `,
      })

      await invalid({
        options: [
          {
            ...options,
            customGroups: [
              {
                fallbackSort: {
                  type: 'type-import-first',
                  order: 'desc',
                },
                groupName: 'group',
                selector: 'import',
              },
            ],
            groups: ['group'],
          },
        ],
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'a' },
          },
        ],
        output: dedent`
          import { value } from 'a'
          import type { Type } from 'a'
        `,
        code: dedent`
          import type { Type } from 'a'
          import { value } from 'a'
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

    it('sorts imports by module name', async () => {
      await valid({
        code: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        options: [options],
      })

      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { a1, a2 } from 'a'
          import { b1 } from 'b'
        `,
        code: dedent`
          import { b1 } from 'b'
          import { a1, a2 } from 'a'
        `,
        options: [options],
      })
    })

    it('sorts imports by specifier names when sortBy is "specifier"', async () => {
      await invalid({
        errors: [
          {
            data: { right: 'foo3', left: 'foo2' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo4', left: 'foo3' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo7', left: 'foo6' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo8', left: 'foo7' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo10', left: 'foo9' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo11', left: 'foo10' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: 'foo14', left: 'foo13' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import 'foo4'
          import {} from 'foo11';
          const {} = require('foo12')
          const [] = require('foo14')
          import a from 'foo8'
          import { c, m } from 'foo7'
          import { default as d } from 'foo1'
          import e = Foo.e
          import * as f from 'foo5'
          const { ...g } = require('foo3')
          import h from 'foo2'
          const [i] = require('foo13')
          const j = require('foo6')
          import { b as k } from 'foo10'
          const { a: l } = require('foo9')
        `,
        code: dedent`
          import { default as d } from 'foo1'
          import h from 'foo2'
          const { ...g } = require('foo3')
          import 'foo4'
          import e = Foo.e
          import * as f from 'foo5'
          const j = require('foo6')
          import { c, m } from 'foo7'
          import a from 'foo8'
          const { a: l } = require('foo9')
          import { b as k } from 'foo10'
          import {} from 'foo11';
          const {} = require('foo12')
          const [i] = require('foo13')
          const [] = require('foo14')
        `,
        options: [
          {
            ...options,
            sortSideEffects: true,
            sortBy: 'specifier',
            groups: ['unknown'],
          },
        ],
      })
    })
  })

  describe('subgroup-order', () => {
    let options = {
      fallbackSort: {
        type: 'subgroup-order',
      },
      type: 'alphabetical',
    }

    it('fallback sorts by subgroup order', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import type { a } from 'a'
          import { a } from 'a'
          import type { b } from 'b'
          import { b } from 'b'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from 'a'
          import type { b } from 'b'
          import type { a } from 'a'
        `,
        options: [
          {
            ...options,
            groups: [['type-import', 'value-import'], 'unknown'],
          },
        ],
      })
    })

    it('fallback sorts by subgroup order through overriding groups option', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        options: [
          {
            ...options,
            groups: [
              { group: ['type-import', 'value-import'], newlinesInside: 0 },
              'unknown',
            ],
          },
        ],
        output: dedent`
          import type { a } from 'a'
          import { a } from 'a'
          import type { b } from 'b'
          import { b } from 'b'
        `,
        code: dedent`
          import { b } from 'b'
          import { a } from 'a'
          import type { b } from 'b'
          import type { a } from 'a'
        `,
      })
    })
  })

  describe('unsorted', () => {
    let options = {
      type: 'unsorted',
      order: 'asc',
    } as const

    it('preserves original order when sorting is disabled', async () => {
      await valid({
        code: dedent`
          import { b } from 'b';
          import { c } from 'c';
          import { a } from 'a';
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

    it('supports combination of predefined and custom groups', async () => {
      await valid({
        options: [
          {
            groups: [
              'side-effect-style',
              'type-external',
              'type-internal',
              'type-builtin',
              'type-sibling',
              'type-parent',
              'side-effect',
              'type-index',
              'internal',
              'external',
              'sibling',
              'unknown',
              'builtin',
              'parent',
              'index',
              'style',
              'type-import',
              'myCustomGroup1',
            ],
            customGroups: [
              {
                groupName: 'myCustomGroup1',
                elementNamePattern: 'x',
                modifiers: ['type'],
              },
            ],
          },
        ],
        code: dedent`
          import type { T } from 't'

          // @ts-expect-error missing types
          import { t } from 't'
        `,
      })
    })

    it('uses alphabetical ascending sorting by default', async () => {
      await valid(dedent`
        import a from '~/a'
        import b from '~/b'
        import c from '~/c'
        import d from '~/d'
      `)

      await valid({
        code: dedent`
          import { log } from './log'
          import { log10 } from './log10'
          import { log1p } from './log1p'
          import { log2 } from './log2'
        `,
        options: [{}],
      })

      await invalid({
        output: dedent`
          import a from '~/a'
          import b from '~/b'
          import c from '~/c'
          import d from '~/d'
        `,
        code: dedent`
          import a from '~/a'
          import c from '~/c'
          import b from '~/b'
          import d from '~/d'
        `,
        errors: [
          {
            data: { right: '~/b', left: '~/c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
      })
    })

    it('preserves order of side-effect imports', async () => {
      await valid(dedent`
        import './index.css'
        import './animate.css'
        import './reset.css'
      `)
    })

    it('recognizes Node.js built-in modules with node: prefix', async () => {
      await valid({
        code: dedent`
          import { writeFile } from 'node:fs/promises'

          import { useEffect } from 'react'
        `,
        options: [
          {
            groups: ['builtin', 'external'],
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              left: 'node:fs/promises',
              right: 'react',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import { writeFile } from 'node:fs/promises'

          import { useEffect } from 'react'
        `,
        code: dedent`
          import { writeFile } from 'node:fs/promises'
          import { useEffect } from 'react'
        `,
        options: [
          {
            groups: ['builtin', 'external'],
          },
        ],
      })
    })

    it('classifies internal pattern side-effects correctly by group priority', async () => {
      await valid({
        code: dedent`
          import { useClient } from '~/hooks/useClient'

          import '~/css/globals.css'

          import '~/data'
        `,
        options: [
          {
            groups: ['internal', 'side-effect-style', 'side-effect'],
          },
        ],
      })

      await invalid({
        errors: [
          {
            data: {
              left: '~/hooks/useClient',
              right: '~/data',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              rightGroup: 'side-effect-style',
              right: '~/css/globals.css',
              leftGroup: 'side-effect',
              left: '~/data',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
        ],
        output: dedent`
          import { useClient } from '~/hooks/useClient'

          import '~/css/globals.css'

          import '~/data'
        `,
        code: dedent`
          import { useClient } from '~/hooks/useClient'
          import '~/data'
          import '~/css/globals.css'
        `,
        options: [
          {
            groups: ['internal', 'side-effect-style', 'side-effect'],
          },
        ],
      })
    })

    it('handles complex projects with many custom groups', async () => {
      await valid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '^~/validators/.+',
                groupName: 'validators',
              },
              {
                elementNamePattern: '^~/composable/.+',
                groupName: 'composable',
              },
              {
                elementNamePattern: '^~/components/.+',
                groupName: 'components',
              },
              {
                elementNamePattern: '^~/services/.+',
                groupName: 'services',
              },
              {
                elementNamePattern: '^~/widgets/.+',
                groupName: 'widgets',
              },
              {
                elementNamePattern: '^~/stores/.+',
                groupName: 'stores',
              },
              {
                elementNamePattern: '^~/logics/.+',
                groupName: 'logics',
              },
              {
                elementNamePattern: '^~/assets/.+',
                groupName: 'assets',
              },
              {
                elementNamePattern: '^~/utils/.+',
                groupName: 'utils',
              },
              {
                elementNamePattern: '^~/pages/.+',
                groupName: 'pages',
              },
              {
                elementNamePattern: '^~/ui/.+',
                groupName: 'ui',
              },
            ],
            groups: [
              ['builtin', 'external'],
              'internal',
              'stores',
              'services',
              'validators',
              'utils',
              'logics',
              'composable',
              'ui',
              'components',
              'pages',
              'widgets',
              'assets',
              'parent',
              'sibling',
              'side-effect',
              'index',
              'style',
              'unknown',
            ],
            type: 'line-length',
          },
        ],
        code: dedent`
          import { useCartStore } from '~/stores/cartStore.ts'
          import { useUserStore } from '~/stores/userStore.ts'

          import { getCart } from '~/services/cartService.ts'

          import { connect } from '~/utils/ws.ts'
          import { formattingDate } from '~/utils/dateTime.ts'

          import { useFetch } from '~/composable/useFetch.ts'
          import { useDebounce } from '~/composable/useDebounce.ts'
          import { useMouseMove } from '~/composable/useMouseMove.ts'

          import ComponentA from '~/components/ComponentA.vue'
          import ComponentB from '~/components/ComponentB.vue'
          import ComponentC from '~/components/ComponentC.vue'

          import CartComponentA from './cart/CartComponentA.vue'
          import CartComponentB from './cart/CartComponentB.vue'
        `,
      })

      await invalid({
        options: [
          {
            customGroups: [
              {
                elementNamePattern: '^~/validators/.+',
                groupName: 'validators',
              },
              {
                elementNamePattern: '^~/composable/.+',
                groupName: 'composable',
              },
              {
                elementNamePattern: '^~/components/.+',
                groupName: 'components',
              },
              {
                elementNamePattern: '^~/services/.+',
                groupName: 'services',
              },
              {
                elementNamePattern: '^~/widgets/.+',
                groupName: 'widgets',
              },
              {
                elementNamePattern: '^~/stores/.+',
                groupName: 'stores',
              },
              {
                elementNamePattern: '^~/logics/.+',
                groupName: 'logics',
              },
              {
                elementNamePattern: '^~/assets/.+',
                groupName: 'assets',
              },
              {
                elementNamePattern: '^~/utils/.+',
                groupName: 'utils',
              },
              {
                elementNamePattern: '^~/pages/.+',
                groupName: 'pages',
              },
              {
                elementNamePattern: '^~/ui/.+',
                groupName: 'ui',
              },
            ],
            groups: [
              ['builtin', 'external'],
              'internal',
              'stores',
              'services',
              'validators',
              'utils',
              'logics',
              'composable',
              'ui',
              'components',
              'pages',
              'widgets',
              'assets',
              'parent',
              'sibling',
              'side-effect',
              'index',
              'style',
              'unknown',
            ],
            type: 'line-length',
          },
        ],
        errors: [
          {
            data: {
              left: './cart/CartComponentB.vue',
              right: '~/utils/ws.ts',
              leftGroup: 'sibling',
              rightGroup: 'utils',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              right: '~/services/cartService.ts',
              rightGroup: 'services',
              left: '~/utils/ws.ts',
              leftGroup: 'utils',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: '~/services/cartService.ts',
              right: '~/stores/userStore.ts',
              leftGroup: 'services',
              rightGroup: 'stores',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              left: '~/stores/userStore.ts',
              right: '~/utils/dateTime.ts',
            },
            messageId: 'missedSpacingBetweenImports',
          },
          {
            data: {
              left: '~/composable/useFetch.ts',
              right: '~/stores/cartStore.ts',
              leftGroup: 'composable',
              rightGroup: 'stores',
            },
            messageId: 'unexpectedImportsGroupOrder',
          },
          {
            data: {
              right: '~/composable/useDebounce.ts',
              left: '~/stores/cartStore.ts',
            },
            messageId: 'missedSpacingBetweenImports',
          },
        ],
        output: dedent`
          import { useUserStore } from '~/stores/userStore.ts'
          import { useCartStore } from '~/stores/cartStore.ts'

          import { getCart } from '~/services/cartService.ts'

          import { connect } from '~/utils/ws.ts'
          import { formattingDate } from '~/utils/dateTime.ts'

          import { useFetch } from '~/composable/useFetch.ts'
          import { useDebounce } from '~/composable/useDebounce.ts'
          import { useMouseMove } from '~/composable/useMouseMove.ts'

          import ComponentA from '~/components/ComponentA.vue'
          import ComponentB from '~/components/ComponentB.vue'
          import ComponentC from '~/components/ComponentC.vue'

          import CartComponentA from './cart/CartComponentA.vue'
          import CartComponentB from './cart/CartComponentB.vue'
        `,
        code: dedent`
          import CartComponentA from './cart/CartComponentA.vue'
          import CartComponentB from './cart/CartComponentB.vue'

          import { connect } from '~/utils/ws.ts'
          import { getCart } from '~/services/cartService.ts'

          import { useUserStore } from '~/stores/userStore.ts'
          import { formattingDate } from '~/utils/dateTime.ts'

          import { useFetch } from '~/composable/useFetch.ts'
          import { useCartStore } from '~/stores/cartStore.ts'
          import { useDebounce } from '~/composable/useDebounce.ts'
          import { useMouseMove } from '~/composable/useMouseMove.ts'

          import ComponentA from '~/components/ComponentA.vue'
          import ComponentB from '~/components/ComponentB.vue'
          import ComponentC from '~/components/ComponentC.vue'
        `,
      })
    })

    it('treats empty named imports as regular imports not side-effects', async () => {
      await valid({
        code: dedent`
          import {} from 'node:os'
          import sqlite from 'node:sqlite'
          import { describe, test } from 'node:test'
          import { c } from 'c'
          import 'node:os'
        `,
        options: [
          {
            groups: ['builtin', 'external', 'side-effect'],
            newlinesBetween: 0,
          },
        ],
      })
    })

    it('ignores dynamic require statements', async () => {
      await valid({
        code: dedent`
          const path = require(path);
          const myFileName = require('the-filename');
          const file = require(path.join(myDir, myFileName));
          const other = require('./other.js');
        `,
        options: [
          {
            groups: ['builtin', 'external', 'side-effect'],
            newlinesBetween: 0,
          },
        ],
      })
    })

    describe('validates compatibility between sortSideEffects and groups configuration', () => {
      function createRule(
        groups: Options[number]['groups'],
        sortSideEffects: boolean = false,
      ): RuleListener {
        return rule.create({
          options: [
            {
              sortSideEffects,
              groups,
            },
          ],
          settings: {},
        } as Readonly<RuleContext<MessageId, Options>>)
      }

      let expectedThrownError =
        "Side effect groups cannot be nested with non side effect groups when 'sortSideEffects' is 'false'."

      it('throws error when side-effect group is nested with non-side-effect groups', () => {
        expect(() =>
          createRule(['external', ['side-effect', 'internal']]),
        ).toThrow(expectedThrownError)
      })

      it('throws error when side-effect-style group is nested with non-side-effect groups', () => {
        expect(() =>
          createRule(['external', ['side-effect-style', 'internal']]),
        ).toThrow(expectedThrownError)
      })

      it('throws error when mixed side-effect groups are nested with non-side-effect groups', () => {
        expect(() =>
          createRule([
            'external',
            ['side-effect-style', 'internal', 'side-effect'],
          ]),
        ).toThrow(expectedThrownError)
      })

      it('allows side-effect groups to be nested together', () => {
        expect(() =>
          createRule(['external', ['side-effect-style', 'side-effect']]),
        ).not.toThrow(expectedThrownError)
      })

      it('allows any group nesting when sortSideEffects is enabled', () => {
        expect(() =>
          createRule(
            ['external', ['side-effect-style', 'internal', 'side-effect']],
            true,
          ),
        ).not.toThrow(expectedThrownError)
      })
    })

    it('classifies TypeScript configured imports as internal', async () => {
      await valid({
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: fileURLToPath(new URL('../../rules/', import.meta.url)),
          })
        },
        options: [
          {
            groups: ['internal', 'unknown'],
            tsconfig: { rootDir: '.' },
          },
        ],
        code: dedent`
          import { x } from 'sort-imports'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('classifies package imports as external', async () => {
      await valid({
        options: [
          {
            groups: ['external', 'unknown'],
            tsconfig: { rootDir: '.' },
          },
        ],
        code: dedent`
          import type { ParsedCommandLine } from 'typescript'

          import { a } from './a';
        `,
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: '.',
          })
        },
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('treats unresolved imports as external by default', async () => {
      await valid({
        options: [
          {
            groups: ['external', 'unknown'],
            tsconfig: { rootDir: '.' },
          },
        ],
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: '.',
          })
        },
        code: dedent`
          import { b } from 'b'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('falls back to basic classification when TypeScript is unavailable', async () => {
      await valid({
        before: () => {
          vi.spyOn(
            getTypescriptImportUtilities,
            'getTypescriptImport',
          ).mockReturnValue(null)
        },
        options: [
          {
            groups: ['external', 'unknown'],
            tsconfig: { rootDir: '.' },
          },
        ],
        code: dedent`
          import { b } from 'b'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('classifies TypeScript configured imports as internal with tsconfig option', async () => {
      await valid({
        options: [
          {
            tsconfig: {
              filename: 'tsconfig.json',
              rootDir: '.',
            },
            groups: ['internal', 'unknown'],
          },
        ],
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: fileURLToPath(new URL('../../rules/', import.meta.url)),
          })
        },
        code: dedent`
          import { x } from 'sort-imports'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('classifies package imports as external with tsconfig option', async () => {
      await valid({
        options: [
          {
            tsconfig: {
              filename: 'tsconfig.json',
              rootDir: '.',
            },
            groups: ['external', 'unknown'],
          },
        ],
        code: dedent`
          import type { ParsedCommandLine } from 'typescript'

          import { a } from './a';
        `,
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: '.',
          })
        },
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('treats unresolved imports as external by default with tsconfig option', async () => {
      await valid({
        options: [
          {
            tsconfig: {
              filename: 'tsconfig.json',
              rootDir: '.',
            },
            groups: ['external', 'unknown'],
          },
        ],
        before: () => {
          mockReadClosestTsConfigByPathWith({
            baseUrl: '.',
          })
        },
        code: dedent`
          import { b } from 'b'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
      })
    })

    it('falls back to basic classification when TypeScript is unavailable with tsconfig option', async () => {
      await valid({
        options: [
          {
            tsconfig: {
              filename: 'tsconfig.json',
              rootDir: '.',
            },
            groups: ['external', 'unknown'],
          },
        ],
        before: () => {
          vi.spyOn(
            getTypescriptImportUtilities,
            'getTypescriptImport',
          ).mockReturnValue(null)
        },
        code: dedent`
          import { b } from 'b'

          import { a } from './a';
        `,
        after: () => {
          vi.resetAllMocks()
        },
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
          import { ccc } from 'ccc'
          import { bb } from 'bb'
          import { a } from 'a'
        `,
        options: [{}],
        settings,
      })

      await valid({
        code: dedent`
          import { a } from 'a'
          import { bb } from 'bb'
          import { ccc } from 'ccc'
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
            import { a } from 'a'
            import { bb } from 'bb'
            import { ccc } from 'ccc'
          `,
          options: [{}],
          settings,
        }),
      ).rejects.toThrow('Invalid value(s) for Perfectionist setting(s): type')

      await valid({
        code: dedent`
          import { a } from 'a'
          import { bb } from 'bb'
          import { ccc } from 'ccc'
        `,
        options: [{ type: 'alphabetical' }],
        settings,
      })
    })

    it('accepts rule-specific values in settings', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'a' },
          },
        ],
        settings: {
          perfectionist: {
            fallbackSort: { type: 'type-import-first' },
          },
        },
        output: dedent`
          import type { Type } from 'a'
          import { value } from 'a'
        `,
        code: dedent`
          import { value } from 'a'
          import type { Type } from 'a'
        `,
        options: [{ groups: ['unknown'] }],
      })
    })

    it('allows partitionByNewLine without newline options', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { c } from 'c'
          import { d } from 'd'

          import { a } from 'a'
          import { b } from 'b'
        `,
        code: dedent`
          import { d } from 'd'
          import { c } from 'c'

          import { b } from 'b'
          import { a } from 'a'
        `,
        options: [{ partitionByNewLine: true }],
      })
    })

    it('allows partitionByNewLine in settings without newline options', async () => {
      await invalid({
        errors: [
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'c', left: 'd' },
          },
          {
            messageId: 'unexpectedImportsOrder',
            data: { right: 'a', left: 'b' },
          },
        ],
        output: dedent`
          import { c } from 'c'
          import { d } from 'd'

          import { a } from 'a'
          import { b } from 'b'
        `,
        code: dedent`
          import { d } from 'd'
          import { c } from 'c'

          import { b } from 'b'
          import { a } from 'a'
        `,
        settings: {
          perfectionist: {
            partitionByNewLine: true,
          },
        },
        options: [{ type: 'alphabetical', order: 'asc' }],
      })
    })

    it('keeps newline defaults when options set partitionByNewLine to undefined', async () => {
      await invalid({
        errors: [
          {
            messageId: 'missedSpacingBetweenImports',
            data: { right: '../b', left: 'a' },
          },
        ],
        settings: {
          perfectionist: {
            partitionByNewLine: true,
          },
        },
        output: dedent`
          import { a } from 'a'

          import { b } from '../b'
        `,
        code: dedent`
          import { a } from 'a'
          import { b } from '../b'
        `,
        options: [{ partitionByNewLine: undefined }],
      })
    })

    it('rejects newline options combined with partitionByNewLine', async () => {
      await expect(
        valid({
          options: [{ partitionByNewLine: true, newlinesBetween: 1 }],
          code: "import { a } from 'a'",
        }),
      ).rejects.toThrow(
        "The 'partitionByNewLine' and 'newlinesBetween' options cannot be used together",
      )
    })

    it('respects ESLint disable comments when sorting imports', async () => {
      await valid({
        code: dedent`
          import { b } from "./b"
          import { c } from "./c"
          // eslint-disable-next-line
          import { a } from "./a"
        `,
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          // eslint-disable-next-line
          import { a } from './a'
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          // eslint-disable-next-line
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        errors: [
          {
            data: { right: './c', left: './d' },
            messageId: 'unexpectedImportsOrder',
          },
          {
            data: { right: './b', left: './a' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          // eslint-disable-next-line
          import { a } from './a'
          import { d } from './d'
        `,
        code: dedent`
          import { d } from './d'
          import { c } from './c'
          // eslint-disable-next-line
          import { a } from './a'
          import { b } from './b'
        `,
        options: [
          {
            partitionByComment: true,
          },
        ],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          import { a } from './a' // eslint-disable-line
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          import { a } from './a' // eslint-disable-line
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          /* eslint-disable-next-line */
          import { a } from './a'
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          /* eslint-disable-next-line */
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          import { a } from './a' /* eslint-disable-line */
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          import { a } from './a' /* eslint-disable-line */
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { a } from './a'
          import { d } from './d'
          /* eslint-disable */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable */
          import { e } from './e'
        `,
        code: dedent`
          import { d } from './d'
          import { e } from './e'
          /* eslint-disable */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable */
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          // eslint-disable-next-line rule-to-test/sort-imports
          import { a } from './a'
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          // eslint-disable-next-line rule-to-test/sort-imports
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          import { a } from './a' // eslint-disable-line rule-to-test/sort-imports
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          import { a } from './a' // eslint-disable-line rule-to-test/sort-imports
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          /* eslint-disable-next-line rule-to-test/sort-imports */
          import { a } from './a'
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          /* eslint-disable-next-line rule-to-test/sort-imports */
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          import { a } from './a' /* eslint-disable-line rule-to-test/sort-imports */
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          import { a } from './a' /* eslint-disable-line rule-to-test/sort-imports */
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { a } from './a'
          import { d } from './d'
          /* eslint-disable rule-to-test/sort-imports */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable */
          import { e } from './e'
        `,
        code: dedent`
          import { d } from './d'
          import { e } from './e'
          /* eslint-disable rule-to-test/sort-imports */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable */
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })
    })

    it('honors a disable directive that carries a description', async () => {
      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          // eslint-disable-next-line rule-to-test/sort-imports -- Pinned.
          import { a } from './a'
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          // eslint-disable-next-line rule-to-test/sort-imports -- Pinned.
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { b } from './b'
          import { c } from './c'
          import { a } from './a' // eslint-disable-line -- Pinned.
        `,
        code: dedent`
          import { c } from './c'
          import { b } from './b'
          import { a } from './a' // eslint-disable-line -- Pinned.
        `,
        errors: [
          {
            data: { right: './b', left: './c' },
            messageId: 'unexpectedImportsOrder',
          },
        ],
        options: [{}],
      })

      await invalid({
        output: dedent`
          import { a } from './a'
          import { d } from './d'
          /* eslint-disable rule-to-test/sort-imports -- Pinned. */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable rule-to-test/sort-imports -- Done. */
          import { e } from './e'
        `,
        code: dedent`
          import { d } from './d'
          import { e } from './e'
          /* eslint-disable rule-to-test/sort-imports -- Pinned. */
          import { c } from './c'
          import { b } from './b'
          // Shouldn't move
          /* eslint-enable rule-to-test/sort-imports -- Done. */
          import { a } from './a'
        `,
        errors: [
          {
            data: { right: './a', left: './b' },
            messageId: 'unexpectedImportsOrder',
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
        name: 'sort-imports (espree)',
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
          import bar from 'bar'
          import foo from 'foo'
        `,
      })
    })

    describe('oxlint', () => {
      oxlintRuleTester.run('supports oxlint', {
        invalid: [
          {
            errors: [
              {
                messageId: 'unexpectedImportsOrder',
                data: { right: 'a', left: 'b' },
              },
            ],
            output: dedent`
              import { a } from 'a'
              import { b } from 'b'
            `,
            code: dedent`
              import { b } from 'b'
              import { a } from 'a'
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
        valid: [
          {
            code: dedent`
              import { a } from 'a'
              import { b } from 'b'
            `,
            options: [{ type: 'alphabetical', order: 'asc' }],
          },
        ],
      })
    })
  })
})
