import type { CompilerOptions } from 'typescript'

import { createRequire } from 'node:module'

/**
 * The part of the `typescript/sync` API that the plugin uses.
 *
 * It is described here because a second TypeScript among the dev dependencies
 * would replace the `tsc` binary of the project.
 */
export interface NativeTypescriptApi {
  createModuleResolver(options: CompilerOptions): {
    resolveModuleName(
      name: string,
      containingDirectory: string,
    ): {
      resolvedModule?: { isExternalLibraryImport?: boolean }
    }
  }
  parseJsonConfigFileContent(
    config: unknown,
    options: { configDirectory: string },
  ): { errors: { code: number }[]; options: CompilerOptions }
  readConfigFile(filePath: string): {
    error?: { code: number }
    config: unknown
  }
}

interface NativeTypescriptModule {
  API: new () => NativeTypescriptApi
}

let requiredApiMethods = [
  'parseJsonConfigFileContent',
  'createModuleResolver',
  'readConfigFile',
] as const satisfies (keyof NativeTypescriptApi)[]

/**
 * Cached instance of the API. It is `undefined` until the first attempt to
 * start it, and `null` if the attempt failed.
 */
let cachedApi: NativeTypescriptApi | undefined | null

/**
 * Starts the API of TypeScript 7.1 and later if it's available and caches it.
 *
 * Since version 7, the `typescript` module has no API. Version 7.1 brought it
 * back as `typescript/sync`, which runs the compiler in a child process. Call
 * this function only when a tsconfig has to be read, since it starts that
 * process. The process ends together with the current one.
 *
 * @returns The API, or `null` if TypeScript doesn't have it or it can't start.
 */
export function getNativeTypescriptApi(): NativeTypescriptApi | null {
  if (cachedApi === undefined) {
    cachedApi = startNativeTypescriptApi()
  }
  return cachedApi
}

function startNativeTypescriptApi(): NativeTypescriptApi | null {
  /**
   * Bun can't talk to the child process synchronously. The start fails there,
   * but leaves the process running, and Bun never exits.
   */
  if ('Bun' in globalThis) {
    return null
  }
  try {
    let { API: NativeApi } = createRequire(import.meta.url)(
      'typescript/sync',
    ) as NativeTypescriptModule
    let isSupported = requiredApiMethods.every(
      method => method in NativeApi.prototype,
    )
    if (!isSupported) {
      return null
    }
    let api = new NativeApi()
    /**
     * The constructor doesn't wait for the child process, so only a request
     * shows whether the process works.
     */
    api.parseJsonConfigFileContent({ files: [] }, { configDirectory: '.' })
    return api
  } catch {
    return null
  }
}
