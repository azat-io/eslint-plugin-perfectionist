import type { CompilerOptions } from 'typescript'

import path from 'node:path'

import {
  type NativeTypescriptApi,
  getNativeTypescriptApi,
} from './get-native-typescript-api'
import {
  type TypescriptImport,
  getTypescriptImport,
} from './get-typescript-import'

/**
 * Reads tsconfig files. Hides the differences between the APIs of TypeScript.
 */
export interface TsConfigReader {
  parseConfig(
    config: unknown,
    directory: string,
  ): { errors: { code: number }[]; options: CompilerOptions }
  readConfigFile(filePath: string): {
    error?: { code: number } | undefined
    config?: unknown
  }
  createModuleResolver(
    options: CompilerOptions,
    contextCwd: string,
  ): ModuleResolver
}

/**
 * Resolves a module as TypeScript does.
 *
 * @param name - Module specifier to resolve.
 * @param containingFile - Path of the file that imports the module.
 * @returns The resolved module, or `undefined` if there is no such module.
 */
export type ModuleResolver = (
  name: string,
  containingFile: string,
) => { isExternalLibraryImport?: undefined | boolean } | undefined

/**
 * Creates a tsconfig reader for the installed version of TypeScript.
 *
 * @returns The reader, or `null` if TypeScript is not installed or its version
 *   has no API, as 7.0.
 */
export function getTsConfigReader(): TsConfigReader | null {
  let typescriptImport = getTypescriptImport()
  if (typescriptImport) {
    return createTsConfigReader(typescriptImport)
  }
  let nativeApi = getNativeTypescriptApi()
  return nativeApi && createNativeTsConfigReader(nativeApi)
}

function createTsConfigReader(
  typescriptImport: TypescriptImport,
): TsConfigReader {
  let { sys } = typescriptImport
  return {
    createModuleResolver: (options, contextCwd) => {
      let cache = typescriptImport.createModuleResolutionCache(
        contextCwd,
        fileName => sys.resolvePath(fileName),
        options,
      )
      return (name, containingFile) =>
        typescriptImport.resolveModuleName(
          name,
          containingFile,
          options,
          sys,
          cache,
        ).resolvedModule
    },
    parseConfig: (config, directory) =>
      typescriptImport.parseJsonConfigFileContent(config, sys, directory),
    readConfigFile: filePath =>
      typescriptImport.readConfigFile(filePath, sys.readFile),
  }
}

function createNativeTsConfigReader(
  nativeApi: NativeTypescriptApi,
): TsConfigReader {
  return {
    createModuleResolver: options => {
      let resolver = nativeApi.createModuleResolver(options)
      return (name, containingFile) =>
        resolver.resolveModuleName(name, path.dirname(containingFile))
          .resolvedModule
    },
    parseConfig: (config, directory) =>
      nativeApi.parseJsonConfigFileContent(config, {
        configDirectory: directory,
      }),
    readConfigFile: filePath => nativeApi.readConfigFile(filePath),
  }
}
