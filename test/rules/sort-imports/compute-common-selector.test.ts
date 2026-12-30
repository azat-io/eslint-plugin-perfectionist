import type { Mock } from 'vitest'
import type ts from 'typescript'

import { describe, expect, it, vi } from 'vitest'
import { builtinModules } from 'node:module'

import type { ReadClosestTsConfigByPathValue } from '../../../utils/tsconfig/read-closest-ts-config-by-path'
import type { ModuleResolver } from '../../../utils/tsconfig/get-ts-config-reader'

import { computeCommonSelectors } from '../../../rules/sort-imports/compute-common-selectors'

let mockGetTypescriptImport: Mock<() => typeof ts> = vi.fn()

vi.mock(import('../../../utils/tsconfig/get-typescript-import'), () => ({
  getTypescriptImport: () => mockGetTypescriptImport(),
}))

describe('compute-common-selector', () => {
  describe('`tsconfig-path` selector', () => {
    it.each(['foo/a', 'foo/a/b'])("should match with '%s'", name => {
      expect(
        computeCommonSelectors(
          buildParameters({
            tsConfig: {
              paths: ['foo/*'],
            },
            name,
          }),
        ),
      ).toContain('tsconfig-path')
    })
  })

  describe('`index` selector', () => {
    it.each([
      './index.d.js',
      './index.d.ts',
      './index.js',
      './index.ts',
      './index',
      './',
      '.',
    ])("should match with '%s'", name => {
      expect(computeCommonSelectors(buildParameters({ name }))).toContain(
        'index',
      )
    })
  })

  describe('`sibling` selector', () => {
    it.each([
      './foo.js',
      './foo.ts',
      './foo',
      './foo/index.js',
      './foo/index.ts',
      './foo/index',
    ])("should match with '%s'", name => {
      expect(computeCommonSelectors(buildParameters({ name }))).toContain(
        'sibling',
      )
    })
  })

  describe('`parent` selector', () => {
    it.each([
      '../foo.js',
      '../foo.ts',
      '../foo',
      '../foo/index.js',
      '../foo/index.ts',
      '../foo/index',
    ])("should match with '%s'", name => {
      expect(computeCommonSelectors(buildParameters({ name }))).toContain(
        'parent',
      )
    })
  })

  describe('`subpath` selector', () => {
    it.each(['#', '#a', '#node:sqlite'])("should match with '%s'", name => {
      expect(computeCommonSelectors(buildParameters({ name }))).toContain(
        'subpath',
      )
    })
  })

  describe('`builtin` selector', () => {
    describe('node builtin modules', () => {
      it.each([
        ...builtinModules,
        ...builtinModules.map(name => `node:${name}`),
        'node:sqlite',
        'node:sqlite/x',
        'node:test',
        'node:sea',
      ])("should match with '%s'", name => {
        expect(computeCommonSelectors(buildParameters({ name }))).toContain(
          'builtin',
        )
      })

      it.each(['sqlite', 'sqlite/x', 'test', 'test/reporters', 'sea', 'ffi'])(
        "should not match prefix-only modules without prefix with '%s'",
        name => {
          expect(
            computeCommonSelectors(buildParameters({ name })),
          ).not.toContain('builtin')
        },
      )
    })

    describe('bun environment', () => {
      it.each([
        'bun',
        'bun:ffi',
        'bun:jsc',
        'bun:sqlite',
        'bun:test',
        'bun:wrap',
        'detect-libc',
        'undici',
        'ws',
      ])("should match with '%s'", name => {
        expect(
          computeCommonSelectors(buildParameters({ environment: 'bun', name })),
        ).toContain('builtin')
      })
    })
  })

  describe('`internal` selector', () => {
    it.each([
      { internalPattern: ['internal'], name: 'internal' },
      { internalPattern: ['foo', 'internal'], name: 'internalName' },
    ])(
      "should match through `internalPattern` with '%s'",
      ({ internalPattern, name }) => {
        expect(
          computeCommonSelectors(buildParameters({ internalPattern, name })),
        ).toContain('internal')
      },
    )

    it('should match if the import is resolved as internal', () => {
      expect(
        computeCommonSelectors(
          buildParameters({
            tsConfig: { resolvedModule: { isExternalLibraryImport: false } },
            name: 'foo',
          }),
        ),
      ).toContain('internal')
    })
  })

  describe('`external` selector', () => {
    it('should match without typescript if the import does not start with . nor /', () => {
      expect(
        computeCommonSelectors(buildParameters({ name: 'somethingExternal' })),
      ).toContain('external')
    })

    it('should match with typescript if no tsconfig is entered', () => {
      mockGetTypescriptImportReturnValue({
        isExternalModuleNameRelative: false,
      })

      expect(
        computeCommonSelectors(buildParameters({ name: 'foo' })),
      ).toContain('external')
    })

    it.each([
      ["can't be resolved", undefined],
      ['is resolved without a known origin', {}],
      ['is resolved as external', { isExternalLibraryImport: true }],
    ])('should match if the import %s', (_case, resolvedModule) => {
      expect(
        computeCommonSelectors(
          buildParameters({ tsConfig: { resolvedModule }, name: 'foo' }),
        ),
      ).toContain('external')
    })
  })

  describe('no match', () => {
    it.each(['.foo', '/foo'])(
      "should not match anything without typescript with '%s'",
      name => {
        expect(computeCommonSelectors(buildParameters({ name }))).toEqual([])
      },
    )

    it('should not match anything if the import is detected by typescript as a relative import', () => {
      mockGetTypescriptImportReturnValue({
        isExternalModuleNameRelative: true,
      })

      expect(computeCommonSelectors(buildParameters({ name: 'foo' }))).toEqual(
        [],
      )
    })
  })

  function buildParameters({
    environment = 'node',
    internalPattern,
    tsConfig,
    name,
  }: {
    tsConfig?: {
      resolvedModule?: ReturnType<ModuleResolver>
      paths?: string[]
    }
    environment?: 'node' | 'bun'
    internalPattern?: string[]
    name: string
  }): Parameters<typeof computeCommonSelectors>[0] {
    return {
      tsConfigOutput:
        tsConfig ?
          ({
            compilerOptions: {
              paths: Object.fromEntries(
                (tsConfig.paths ?? []).map(path => [path, ['*']]),
              ),
            },
            resolveModule: () => tsConfig.resolvedModule,
          } satisfies ReadClosestTsConfigByPathValue)
        : null,
      options: {
        internalPattern: internalPattern ?? [],
        environment,
      },
      filename: '',
      name,
    }
  }

  function mockGetTypescriptImportReturnValue({
    isExternalModuleNameRelative,
  }: {
    isExternalModuleNameRelative: boolean
  }): void {
    let typescriptImport: unknown = {
      isExternalModuleNameRelative: () => isExternalModuleNameRelative,
    }

    mockGetTypescriptImport.mockReturnValueOnce(typescriptImport as typeof ts)
  }
})
