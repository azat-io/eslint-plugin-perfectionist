import type { CompilerOptions } from 'typescript'

import * as path from 'node:path'
import * as fs from 'node:fs'

import {
  type ModuleResolver,
  type TsConfigReader,
  getTsConfigReader,
} from './get-ts-config-reader'

/**
 * Heavily inspired from:
 * https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/typescript-estree/src/parseSettings/getProjectConfigFiles.ts.
 */

/**
 * Parsed TypeScript configuration with compiler options and module resolver.
 */
export interface ReadClosestTsConfigByPathValue {
  /**
   * TypeScript compiler options including path mappings and module resolution
   * settings.
   */
  compilerOptions: CompilerOptions
  /**
   * Resolves modules with the compiler options. Caches repeated resolutions.
   */
  resolveModule: ModuleResolver
}

/**
 * TS18002: The 'files' list in config file is empty.
 */
const EMPTY_FILES_LIST_DIAGNOSTIC_CODE = 18002

/**
 * TS18003: No inputs were found in config file.
 */
const NO_INPUTS_FOUND_DIAGNOSTIC_CODE = 18003

/**
 * Diagnostics that don't affect compiler options resolution. They only concern
 * the list of input files, which is irrelevant here, and are commonly emitted
 * for empty or solution-style tsconfig files.
 */
const IGNORED_DIAGNOSTIC_CODES = new Set([
  EMPTY_FILES_LIST_DIAGNOSTIC_CODE,
  NO_INPUTS_FOUND_DIAGNOSTIC_CODE,
])

/**
 * Cache mapping directories to their nearest tsconfig file path. Speeds up
 * config resolution for files in the same directory. The keys include the root
 * directory and the filename, since rules can search with different ones.
 */
export let directoryCacheByPath = new Map<string, string>()

/**
 * Cache mapping file paths to their parsed tsconfig content. Prevents
 * re-parsing the same config files multiple times.
 */
export let contentCacheByPath = new Map<
  string,
  ReadClosestTsConfigByPathValue
>()

/**
 * Finds and parses the closest tsconfig.json file in the directory hierarchy.
 *
 * Searches upward from the file's directory until finding a tsconfig file or
 * reaching the configured root directory. Results are cached for performance.
 *
 * @param options - Configuration options.
 * @param options.tsconfigFilename - Name of the config file to search for
 *   (e.g., 'tsconfig.json').
 * @param options.tsconfigRootDir - Root directory to stop searching at.
 * @param options.contextCwd - Current working directory for module resolution.
 * @param options.filePath - Path of the file to find config for.
 * @returns Parsed TypeScript configuration or null if TypeScript is
 *   unavailable.
 * @throws {Error} If no tsconfig file is found within the root directory.
 */
export function readClosestTsConfigByPath({
  tsconfigFilename,
  tsconfigRootDir,
  contextCwd,
  filePath,
}: {
  tsconfigFilename: string
  tsconfigRootDir: string
  contextCwd: string
  filePath: string
}): ReadClosestTsConfigByPathValue | null {
  let tsConfigReader = getTsConfigReader()
  if (!tsConfigReader) {
    return null
  }

  let directory = path.dirname(filePath)
  let checkedDirectories = [directory]
  let cacheKeyPrefix = `${tsconfigRootDir}\0${tsconfigFilename}\0`

  do {
    let tsconfigPath = path.join(directory, tsconfigFilename)
    let cachedDirectory = directoryCacheByPath.get(cacheKeyPrefix + directory)

    if (!cachedDirectory && fs.existsSync(tsconfigPath)) {
      cachedDirectory = tsconfigPath
    }

    if (cachedDirectory) {
      for (let checkedDirectory of checkedDirectories) {
        directoryCacheByPath.set(
          cacheKeyPrefix + checkedDirectory,
          cachedDirectory,
        )
      }
      return getCompilerOptions(tsConfigReader, contextCwd, cachedDirectory)
    }

    /**
     * The root of a Windows drive or UNC share is longer than one character, so
     * only being its own parent tells it apart.
     */
    let parentDirectory = path.dirname(directory)
    if (parentDirectory === directory) {
      break
    }

    directory = parentDirectory
    checkedDirectories.push(directory)
  } while (directory.length > 1 && directory.length >= tsconfigRootDir.length)

  throw new Error(
    `Couldn't find any ${tsconfigFilename} relative to '${filePath}' within '${tsconfigRootDir}'.`,
  )
}

/**
 * Parses a TypeScript configuration file and extracts compiler options.
 *
 * Reads and validates the tsconfig file, then creates a module resolver.
 * Results are cached to avoid re-parsing.
 *
 * @param tsConfigReader - Reader for the installed version of TypeScript.
 * @param contextCwd - Current working directory for resolution.
 * @param filePath - Path to the tsconfig file to parse.
 * @returns Parsed compiler options and module resolver.
 * @throws {Error} If the config file cannot be read or parsed.
 */
function getCompilerOptions(
  tsConfigReader: TsConfigReader,
  contextCwd: string,
  filePath: string,
): ReadClosestTsConfigByPathValue {
  if (contentCacheByPath.has(filePath)) {
    return contentCacheByPath.get(filePath)!
  }

  let configFileRead = tsConfigReader.readConfigFile(filePath)
  if (configFileRead.error) {
    throw new Error(
      `Error reading tsconfig file: ${JSON.stringify(configFileRead.error)}`,
    )
  }

  let parsedContent = tsConfigReader.parseConfig(
    configFileRead.config,
    path.dirname(filePath),
  )
  let fatalErrors = parsedContent.errors.filter(
    error => !IGNORED_DIAGNOSTIC_CODES.has(error.code),
  )
  if (fatalErrors.length > 0) {
    throw new Error(
      `Error getting compiler options: ${JSON.stringify(fatalErrors)}`,
    )
  }

  let output: ReadClosestTsConfigByPathValue = {
    resolveModule: tsConfigReader.createModuleResolver(
      parsedContent.options,
      contextCwd,
    ),
    compilerOptions: parsedContent.options,
  }

  contentCacheByPath.set(filePath, output)

  return output
}
