import type { Diagnostic } from 'typescript'
import type { PathLike } from 'node:fs'
import type { Mock } from 'vitest'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import ts from 'typescript'

import type { readClosestTsConfigByPath as testedFunction } from '../../../utils/tsconfig/read-closest-ts-config-by-path'

let mockExistsSync: Mock<(filePath: string) => boolean> = vi.fn()

vi.mock(import('node:fs'), () => ({
  existsSync: (filePath: PathLike): boolean =>
    mockExistsSync(filePath as string),
}))

let mockReadConfigFile: Mock<(filePath: string) => ts.ParsedCommandLine> =
  vi.fn()

let mockParseJsonConfigFileContent: Mock<
  (content: object) => ts.ParsedCommandLine
> = vi.fn()

let mockModuleResolutionCache: unknown = vi.fn()

let mockRequire: Mock<(moduleId: string) => typeof ts> = vi.fn(
  () =>
    ({
      ...ts,
      createModuleResolutionCache: (
        _contextCwd: string,
        getCanonicalFileName: (fileName: string) => string,
        _options: unknown,
      ) => {
        getCanonicalFileName('test.ts')
        return mockModuleResolutionCache as ts.ModuleResolutionCache
      },
      parseJsonConfigFileContent: (content: object): ts.ParsedCommandLine =>
        mockParseJsonConfigFileContent(content),
      readConfigFile: (filePath: string): ts.ParsedCommandLine =>
        mockReadConfigFile(filePath),
    }) as typeof ts,
)

/**
 * A bare mock function does not carry `Require`'s own members.
 */
let mockRequireModule: unknown = mockRequire

vi.mock(import('node:module'), _ => ({
  createRequire: (_path: string | URL) => mockRequireModule as NodeJS.Require,
}))

let mockGetTypescriptImport: Mock<() => typeof ts | null> = vi.fn()

vi.mock(import('../../../utils/tsconfig/get-typescript-import'), () => ({
  getTypescriptImport: () => mockGetTypescriptImport(),
}))

let testInput = {
  filePath: '../../repos/repo/packages/package/file.ts',
  tsconfigRootDir: '../../repos/repo',
  tsconfigFilename: 'tsconfig.json',
  contextCwd: '../../../',
}

describe('readClosestTsConfigByPath', () => {
  let compilerOptions = {
    baseUrl: './packages/package',
  }

  let readClosestTsConfigByPath: typeof testedFunction

  beforeEach(async () => {
    ;({ readClosestTsConfigByPath } =
      await import('../../../utils/tsconfig/read-closest-ts-config-by-path'))
    vi.clearAllMocks()
    vi.resetModules()
  })

  it('returns null when typescript is not present', () => {
    mockGetTypescriptImport.mockReturnValue(null)

    let expectedConfig = readClosestTsConfigByPath(testInput)

    expect(expectedConfig).toBeNull()
    expect(mockExistsSync).toHaveBeenCalledTimes(0)
  })

  describe('with typescript present', () => {
    beforeEach(async () => {
      let actualGetTypescriptImport = await vi.importActual(
        '../../../utils/tsconfig/get-typescript-import',
      )
      mockGetTypescriptImport.mockImplementation(
        actualGetTypescriptImport['getTypescriptImport'] as () => typeof ts,
      )
    })

    it("throws an error if the config can't be read", () => {
      mockExistsSync.mockReturnValue(true)
      mockReadConfigFileReturnValue({
        error: {
          code: 1,
        } as Diagnostic,
      })

      expect(() =>
        readClosestTsConfigByPath(testInput),
      ).toThrowErrorMatchingInlineSnapshot(
        `[Error: Error reading tsconfig file: {"code":1}]`,
      )
    })

    it('throws an error if the config has parse errors', () => {
      mockExistsSync.mockReturnValue(true)
      mockReadConfigFileReturnValue()
      mockParseJsonConfigFileContent.mockReturnValue({
        errors: [{ code: 1 }] as Diagnostic[],
        fileNames: [],
        options: {},
      })

      expect(() =>
        readClosestTsConfigByPath(testInput),
      ).toThrowErrorMatchingInlineSnapshot(
        `[Error: Error getting compiler options: [{"code":1}]]`,
      )
    })

    it('ignores benign diagnostics about missing input files', () => {
      mockExistsSync.mockReturnValue(true)
      mockReadConfigFileReturnValue()
      mockParseJsonConfigFileContent.mockReturnValue({
        errors: [{ code: 18002 }, { code: 18003 }] as Diagnostic[],
        options: compilerOptions,
        fileNames: [],
      })

      let result = readClosestTsConfigByPath(testInput)

      expect(result?.compilerOptions).toEqual(compilerOptions)
    })

    it('throws when fatal errors are mixed with benign diagnostics', () => {
      mockExistsSync.mockReturnValue(true)
      mockReadConfigFileReturnValue()
      mockParseJsonConfigFileContent.mockReturnValue({
        errors: [{ code: 18003 }, { code: 1 }] as Diagnostic[],
        fileNames: [],
        options: {},
      })

      expect(() =>
        readClosestTsConfigByPath(testInput),
      ).toThrowErrorMatchingInlineSnapshot(
        `[Error: Error getting compiler options: [{"code":1}]]`,
      )
    })

    describe('when caching hits', () => {
      it('returns a local tsconfig.json without calling existsSync a second time', () => {
        mockExistsSync.mockReturnValue(true)
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        readClosestTsConfigByPath(testInput)
        let result = readClosestTsConfigByPath(testInput)

        expect(result?.compilerOptions).toEqual(compilerOptions)
        expect(mockExistsSync).toHaveBeenCalledExactlyOnceWith(
          path.normalize('../../repos/repo/packages/package/tsconfig.json'),
        )
      })

      it('returns a nearby parent tsconfig.json when it was previously cached by a different directory search', () => {
        mockExistsSync.mockImplementation(
          (input: string) => input === path.normalize('a/tsconfig.json'),
        )
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        /**
         * This should call to fs.existsSync three times: c, b, a.
         */
        readClosestTsConfigByPath({
          tsconfigFilename: 'tsconfig.json',
          filePath: './a/b/c/d.ts',
          tsconfigRootDir: './a',
          contextCwd: '../../',
        })
        /**
         * This should call to fs.existsSync once: e, then it should retrieve c
         * from cache, pointing to a.
         */
        let result = readClosestTsConfigByPath({
          tsconfigFilename: 'tsconfig.json',
          filePath: './a/b/c/e/f.ts',
          tsconfigRootDir: './a',
          contextCwd: './',
        })

        expect(result?.compilerOptions).toEqual(compilerOptions)
        expect(mockExistsSync).toHaveBeenCalledTimes(4)
      })

      it('returns a distant parent tsconfig.json when it was previously cached by a different directory search', () => {
        mockExistsSync.mockImplementation(
          input => input === path.normalize('a/tsconfig.json'),
        )
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        /**
         * This should call to fs.existsSync 4 times: d, c, b, a.
         */
        readClosestTsConfigByPath({
          tsconfigFilename: 'tsconfig.json',
          filePath: './a/b/c/d/e.ts',
          tsconfigRootDir: './a',
          contextCwd: '../../',
        })
        /**
         * This should call to fs.existsSync 2: g, f Then it should retrieve b
         * from cache, pointing to a.
         */
        let result = readClosestTsConfigByPath({
          tsconfigFilename: 'tsconfig.json',
          filePath: './a/b/f/g/h.ts',
          tsconfigRootDir: './a',
          contextCwd: '../../',
        })

        expect(result?.compilerOptions).toEqual(compilerOptions)
        expect(mockExistsSync).toHaveBeenCalledTimes(6)
      })
    })

    describe('when caching misses', () => {
      it('passes the raw config to parseJsonConfigFileContent and returns the parsed options', () => {
        mockExistsSync.mockReturnValue(true)
        let rawConfig = {
          compilerOptions: { baseUrl: './packages/package' },
          extends: '../tsconfig.base.json',
        }
        mockReadConfigFileReturnValue({ config: rawConfig })
        let resolvedOptions = {
          baseUrl: './packages/package',
          paths: { '@/*': ['src/*'] },
        }
        mockParseJsonConfigFileContent.mockReturnValue({
          options: resolvedOptions,
          fileNames: [],
          errors: [],
        })

        let result = readClosestTsConfigByPath(testInput)

        expect(mockParseJsonConfigFileContent).toHaveBeenCalledExactlyOnceWith(
          rawConfig,
        )
        expect(result?.compilerOptions).toEqual(resolvedOptions)
      })

      it('searches again for another tsconfigFilename', () => {
        mockExistsSync.mockReturnValue(true)
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        readClosestTsConfigByPath(testInput)
        readClosestTsConfigByPath({
          ...testInput,
          tsconfigFilename: 'tsconfig.build.json',
        })

        expect(mockReadConfigFile.mock.calls).toEqual([
          [path.normalize('../../repos/repo/packages/package/tsconfig.json')],
          [
            path.normalize(
              '../../repos/repo/packages/package/tsconfig.build.json',
            ),
          ],
        ])
      })

      it('searches again for another tsconfigRootDir', () => {
        mockExistsSync.mockImplementation(
          filePath =>
            filePath === path.normalize('../../repos/repo/tsconfig.json'),
        )
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        readClosestTsConfigByPath(testInput)

        expect(() =>
          readClosestTsConfigByPath({
            ...testInput,
            tsconfigRootDir: '../../repos/repo/packages',
          }),
        ).toThrow("Couldn't find any tsconfig.json")
      })

      it('returns a local tsconfig.json when matched', () => {
        mockExistsSync.mockReturnValue(true)
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        let result = readClosestTsConfigByPath(testInput)

        expect(result?.compilerOptions).toEqual(compilerOptions)
      })

      it('returns a parent tsconfig.json when matched', () => {
        mockExistsSync.mockImplementation(
          filePath =>
            filePath === path.normalize('../../repos/repo/tsconfig.json'),
        )
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        let result = readClosestTsConfigByPath(testInput)

        expect(result?.compilerOptions).toEqual(compilerOptions)
      })

      it('throws when searching fails.', () => {
        mockExistsSync.mockReturnValue(false)
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        expect(() =>
          readClosestTsConfigByPath(testInput),
        ).toThrowErrorMatchingInlineSnapshot(
          `[Error: Couldn't find any tsconfig.json relative to '../../repos/repo/packages/package/file.ts' within '../../repos/repo'.]`,
        )
      })

      it('throws when searching passes the tsconfigRootDir', () => {
        mockExistsSync.mockReturnValue(false)
        mockReadConfigFileReturnValue()
        mockParseJsonConfigFileContentReturnValue()

        expect(() =>
          readClosestTsConfigByPath({ ...testInput, tsconfigRootDir: '/' }),
        ).toThrowErrorMatchingInlineSnapshot(
          `[Error: Couldn't find any tsconfig.json relative to '../../repos/repo/packages/package/file.ts' within '/'.]`,
        )
      })

      describe('on Windows', () => {
        /**
         * Unlike the posix root, the root of a Windows drive or UNC share is
         * longer than one character.
         */
        beforeEach(async () => {
          vi.doMock(import('node:path'), async importOriginal => {
            let { win32 } = await importOriginal()
            return { ...win32, default: win32 }
          })
          ;({ readClosestTsConfigByPath } =
            await import('../../../utils/tsconfig/read-closest-ts-config-by-path'))
        })

        afterEach(() => {
          vi.doUnmock('node:path')
          vi.resetModules()
        })

        it.each([
          [
            'drive',
            String.raw`C:\repo\src\file.ts`,
            String.raw`C:\tsconfig.json`,
          ],
          [
            'UNC share',
            String.raw`\\server\repo\src\file.ts`,
            String.raw`\\server\repo\tsconfig.json`,
          ],
        ])(
          'returns a tsconfig.json at the root of a %s',
          (_root, filePath, tsconfigPath) => {
            mockExistsSync.mockImplementation(input => input === tsconfigPath)
            mockReadConfigFileReturnValue()
            mockParseJsonConfigFileContentReturnValue()

            let result = readClosestTsConfigByPath({
              tsconfigFilename: 'tsconfig.json',
              tsconfigRootDir: '.',
              contextCwd: '.',
              filePath,
            })

            expect(result?.compilerOptions).toEqual(compilerOptions)
            expect(mockReadConfigFile).toHaveBeenCalledExactlyOnceWith(
              tsconfigPath,
            )
          },
        )

        it.each(['C:\\', '.'])(
          'stops after the drive root when tsconfigRootDir is %s',
          tsconfigRootDirectory => {
            /**
             * An endless search would hang the test worker, so the mock stops
             * it.
             */
            mockExistsSync.mockImplementation(() => {
              if (mockExistsSync.mock.calls.length > 10) {
                throw new Error('The search did not stop')
              }
              return false
            })

            expect(() =>
              readClosestTsConfigByPath({
                filePath: String.raw`C:\repo\src\file.ts`,
                tsconfigRootDir: tsconfigRootDirectory,
                tsconfigFilename: 'tsconfig.json',
                contextCwd: String.raw`C:\repo`,
              }),
            ).toThrow(
              String.raw`Couldn't find any tsconfig.json relative to 'C:\repo\src\file.ts' within '${tsconfigRootDirectory}'.`,
            )
            expect(mockExistsSync.mock.calls).toEqual([
              [String.raw`C:\repo\src\tsconfig.json`],
              [String.raw`C:\repo\tsconfig.json`],
              [String.raw`C:\tsconfig.json`],
            ])
          },
        )
      })
    })

    function mockReadConfigFileReturnValue(
      value: ReturnType<typeof ts.readConfigFile> = {},
    ): void {
      mockReadConfigFile.mockReturnValue(value as ts.ParsedCommandLine)
    }

    function mockParseJsonConfigFileContentReturnValue(): void {
      mockParseJsonConfigFileContent.mockReturnValue({
        options: compilerOptions,
        fileNames: [],
        errors: [],
      })
    }
  })
})
