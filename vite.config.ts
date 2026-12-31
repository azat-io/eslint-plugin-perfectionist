import type { FormatDiagnosticsHost, CompilerOptions } from 'typescript'
import type { PluginOption } from 'vite'

import { prettierFormat } from 'vite-plugin-prettier-format'
import { readFile, rm } from 'node:fs/promises'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import path from 'node:path'
import ts from 'typescript'

/**
 * The two ways in which consumers resolve the package: as Node.js does, through
 * `exports` and with file extensions, and as bundlers do.
 */
const CONSUMER_RESOLUTIONS: CompilerOptions[] = [
  {
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    module: ts.ModuleKind.NodeNext,
  },
  {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.ESNext,
  },
]

/**
 * Extension of a script in package.json. TypeScript takes the types of the
 * script from the declaration file beside it.
 */
const SCRIPT_EXTENSION = /\.js$/u

/**
 * The only package that the published types may import. Consumers don't install
 * dev dependencies, and the types of `@typescript-eslint/types` don't compile
 * with TypeScript 7.
 */
const PUBLIC_TYPES_PACKAGE = 'eslint'

/**
 * Import of ESLint in a declaration file.
 */
const ESLINT_IMPORT = /^import .+ from ["']eslint["']/mu

/**
 * Prints the paths of TypeScript errors relative to the project.
 */
const FORMAT_HOST: FormatDiagnosticsHost = {
  getCurrentDirectory: () => import.meta.dirname,
  getCanonicalFileName: fileName => fileName,
  getNewLine: () => '\n',
}

/**
 * Writes the declaration files of the build, then deletes those that no
 * consumer loads. A TypeScript error fails the build, since the plugin would
 * write a broken or empty declaration file and go on.
 *
 * @returns Vite plugins.
 */
function declarations(): PluginOption[] {
  let outDirectory = ''
  return [
    {
      configResolved: config => {
        outDirectory = path.resolve(config.root, config.build.outDir)
      },
      name: 'perfectionist:declarations',
      apply: 'build',
    },
    dts({
      beforeWriteFile: (filePath, content) => ({
        content: content
          .replaceAll(
            /(?<importPath>(?:from|import\s*\()\s*["']\..*?)(?<quote>["'])/gu,
            (...replaceArguments) => {
              let { importPath, quote } = replaceArguments.at(-1) as {
                importPath: string
                quote: string
              }
              if (importPath.endsWith('.js') || importPath.endsWith('.json')) {
                return `${importPath}${quote}`
              }
              return `${importPath}.js${quote}`
            },
          )
          /**
           * Users of Oxlint may not have ESLint. Its types are `any` for them.
           */
          .replace(ESLINT_IMPORT, '// @ts-ignore\n$&'),
        filePath,
      }),
      include: [
        path.join(import.meta.dirname, 'index.ts'),
        path.join(import.meta.dirname, 'types'),
        path.join(import.meta.dirname, 'rules'),
        path.join(import.meta.dirname, 'utils'),
      ],
      afterDiagnostic: diagnostics => {
        if (diagnostics.length > 0) {
          throw new Error(
            'Cannot build declaration files with TypeScript errors.',
          )
        }
      },
      afterBuild: files => removeUnusedDeclarations(files, outDirectory),
      insertTypesEntry: true,
      copyDtsFiles: true,
      strictOutput: true,
    }),
  ]
}

/**
 * Deletes the declaration files that TypeScript never loads for a consumer of
 * the package, so that only the types of its public API are published. First it
 * checks the files it loads as a consumer with `skipLibCheck: false` would. An
 * error there is a broken type or import, and a broken import could leave out a
 * file that consumers need. Imports of packages other than ESLint are errors
 * too, even though they resolve here.
 *
 * @param written - Content of each written declaration file, by its path.
 * @param outDirectory - Output directory of the build.
 * @throws {Error} When package.json leads to no declaration file, or the
 *   declaration files that consumers load have errors or import a package other
 *   than ESLint.
 */
async function removeUnusedDeclarations(
  written: Map<string, string>,
  outDirectory: string,
): Promise<void> {
  let files = new Set(
    [...written.keys()]
      .filter(file => file.endsWith('.d.ts'))
      .map(file => path.resolve(file)),
  )
  let entries = await findEntryDeclarations(files, outDirectory)
  let usedFiles = new Set<string>()
  let errors = new Set<string>()
  for (let resolution of CONSUMER_RESOLUTIONS) {
    let program = ts.createProgram(entries, {
      ...resolution,
      target: ts.ScriptTarget.ESNext,
      lib: ['lib.esnext.d.ts'],
      skipLibCheck: false,
      strict: true,
      types: [],
    })
    for (let sourceFile of program.getSourceFiles()) {
      let file = path.resolve(sourceFile.fileName)
      if (files.has(file)) {
        usedFiles.add(file)
        for (let diagnostic of [
          ...program.getSyntacticDiagnostics(sourceFile),
          ...program.getSemanticDiagnostics(sourceFile),
        ]) {
          errors.add(ts.formatDiagnostic(diagnostic, FORMAT_HOST))
        }
        for (let { fileName } of ts.preProcessFile(sourceFile.text)
          .importedFiles) {
          if (fileName !== PUBLIC_TYPES_PACKAGE && !fileName.startsWith('.')) {
            errors.add(
              `${path.relative(outDirectory, file)} imports ${fileName}, which public types can't use.\n`,
            )
          }
        }
      }
    }
  }
  if (errors.size > 0) {
    throw new Error(
      `Declaration files for consumers have errors:\n${[...errors].join('')}`,
    )
  }
  await Promise.all(
    [...files].filter(file => !usedFiles.has(file)).map(file => rm(file)),
  )
}

/**
 * Finds the declaration files from which TypeScript loads the types of the
 * package: those of `types`, `main` and every target of `exports` in
 * package.json, which points to them in `dist`.
 *
 * @param files - Paths of the written declaration files.
 * @param outDirectory - Output directory of the build.
 * @returns Paths of the entry declaration files.
 * @throws {Error} When package.json has `typesVersions` or a pattern, or names
 *   a file that has no declaration file in the build.
 */
async function findEntryDeclarations(
  files: Set<string>,
  outDirectory: string,
): Promise<string[]> {
  let manifest = JSON.parse(
    await readFile(path.join(import.meta.dirname, 'package.json'), 'utf8'),
  ) as Record<string, unknown>
  if (manifest['typesVersions'] !== undefined) {
    throw new Error('Cannot follow typesVersions in package.json.')
  }
  let entries = collectPaths([
    manifest['exports'],
    manifest['typings'],
    manifest['types'],
    manifest['main'],
  ])
    .filter(target => !target.endsWith('.json'))
    .map(target => {
      let file = path.resolve(
        outDirectory,
        path.relative('dist', target.replace(SCRIPT_EXTENSION, '.d.ts')),
      )
      if (target.includes('*') || !files.has(file)) {
        throw new Error(`Cannot find the declaration file of ${target}.`)
      }
      return file
    })
  if (entries.length === 0) {
    throw new Error('Cannot find declaration files in package.json.')
  }
  return entries
}

/**
 * Collects the paths of a field of package.json, through the conditions and
 * fallbacks of `exports`.
 *
 * @param value - Value of the field, or a part of it.
 * @returns Paths of the field.
 */
function collectPaths(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value]
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(collectPaths)
  }
  return []
}

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        comments: { jsdoc: false },
        preserveModules: true,
        topLevelVar: false,
        exports: 'auto',
      },
      external: (id: string) => !id.startsWith('.') && !path.isAbsolute(id),
      experimental: {
        attachDebugInfo: 'none',
      },
    },
    lib: {
      entry: [
        path.resolve(import.meta.dirname, 'index.ts'),
        path.resolve(import.meta.dirname, 'utils', 'alphabet.ts'),
      ],
      fileName: (_format, entryName) => `${entryName}.js`,
      name: 'eslint-plugin-perfectionist',
      formats: ['es'],
    },
    minify: false,
  },
  plugins: [declarations(), prettierFormat()],
})
