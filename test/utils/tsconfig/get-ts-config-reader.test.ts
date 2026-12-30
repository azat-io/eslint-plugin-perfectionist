import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import ts from 'typescript'

import type { NativeTypescriptApi } from '../../../utils/tsconfig/get-native-typescript-api'

import * as getNativeTypescriptApiUtilities from '../../../utils/tsconfig/get-native-typescript-api'
import * as getTypescriptImportUtilities from '../../../utils/tsconfig/get-typescript-import'
import { getTsConfigReader } from '../../../utils/tsconfig/get-ts-config-reader'

describe('getTsConfigReader', () => {
  let root = fileURLToPath(new URL('../../../', import.meta.url))
  let containingFile = path.join(root, 'index.ts')

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns null when no typescript api is available', () => {
    mockTypescript({ typescriptImport: null, nativeApi: null })

    expect(getTsConfigReader()).toBeNull()
  })

  it("doesn't start the native api when the typescript module has one", () => {
    let { getNativeTypescriptApi } = mockTypescript({
      typescriptImport: ts,
      nativeApi: null,
    })

    expect(getTsConfigReader()).not.toBeNull()
    expect(getNativeTypescriptApi).not.toHaveBeenCalled()
  })

  describe('with the api of the typescript module', () => {
    beforeEach(() => {
      mockTypescript({ typescriptImport: ts, nativeApi: null })
    })

    it('reads and parses a config', () => {
      let reader = getTsConfigReader()!

      let { config, error } = reader.readConfigFile(
        path.join(root, 'tsconfig.json'),
      )

      expect(error).toBeUndefined()
      expect(reader.parseConfig(config, root)).toMatchObject({
        options: { strict: true },
        errors: [],
      })
    })

    it('resolves modules', () => {
      let resolveModule = getTsConfigReader()!.createModuleResolver(
        {
          moduleResolution: ts.ModuleResolutionKind.Bundler,
          paths: { '~/*': [path.join(root, '*')] },
          module: ts.ModuleKind.ESNext,
        },
        root,
      )

      expect(resolveModule('~/index', containingFile)).toMatchObject({
        isExternalLibraryImport: false,
      })
      expect(resolveModule('typescript', containingFile)).toMatchObject({
        isExternalLibraryImport: true,
      })
      expect(resolveModule('missing-module', containingFile)).toBeUndefined()
    })
  })

  describe('with the native api', () => {
    it('reads and parses a config', () => {
      let config = { compilerOptions: { strict: true } }
      let parsedConfig = { options: { strict: true }, errors: [] }
      let nativeApi = createNativeApi({
        parseJsonConfigFileContent: vi.fn(() => parsedConfig),
        readConfigFile: vi.fn(() => ({ config })),
      })
      mockTypescript({ typescriptImport: null, nativeApi })
      let reader = getTsConfigReader()!

      expect(reader.readConfigFile('/repo/tsconfig.json')).toEqual({ config })
      expect(nativeApi.readConfigFile).toHaveBeenCalledExactlyOnceWith(
        '/repo/tsconfig.json',
      )
      expect(reader.parseConfig(config, '/repo')).toBe(parsedConfig)
      expect(
        nativeApi.parseJsonConfigFileContent,
      ).toHaveBeenCalledExactlyOnceWith(config, { configDirectory: '/repo' })
    })

    it('resolves modules from the directory of the importing file', () => {
      let resolvedModule = { isExternalLibraryImport: false }
      let resolveModuleName = vi.fn(() => ({ resolvedModule }))
      let options = { strict: true }
      let nativeApi = createNativeApi({
        createModuleResolver: vi.fn(() => ({ resolveModuleName })),
      })
      mockTypescript({ typescriptImport: null, nativeApi })

      let resolveModule = getTsConfigReader()!.createModuleResolver(
        options,
        root,
      )

      expect(resolveModule('~/a', containingFile)).toBe(resolvedModule)
      expect(resolveModuleName).toHaveBeenCalledExactlyOnceWith(
        '~/a',
        path.dirname(containingFile),
      )
      expect(nativeApi.createModuleResolver).toHaveBeenCalledExactlyOnceWith(
        options,
      )
    })
  })

  function createNativeApi(
    methods: Partial<NativeTypescriptApi>,
  ): NativeTypescriptApi {
    return methods as NativeTypescriptApi
  }

  function mockTypescript({
    typescriptImport,
    nativeApi,
  }: {
    nativeApi: NativeTypescriptApi | null
    typescriptImport: typeof ts | null
  }): {
    getNativeTypescriptApi: typeof getNativeTypescriptApiUtilities.getNativeTypescriptApi
  } {
    vi.spyOn(
      getTypescriptImportUtilities,
      'getTypescriptImport',
    ).mockReturnValue(typescriptImport)
    return {
      getNativeTypescriptApi: vi
        .spyOn(getNativeTypescriptApiUtilities, 'getNativeTypescriptApi')
        .mockReturnValue(nativeApi),
    }
  }
})
