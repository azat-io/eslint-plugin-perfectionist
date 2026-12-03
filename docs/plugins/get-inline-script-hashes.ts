import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

/**
 * Returns CSP hashes of the scripts in `directory`.
 *
 * Astro hashes the scripts it processes, but not `is:inline` ones. Each file in
 * the directory is rendered as is with `<script is:inline set:html={...} />`,
 * so its hash has to be added to `script-src` here.
 *
 * @param directory - URL of the directory with the inline scripts.
 * @returns SHA-256 hashes in CSP source format.
 */
export function getInlineScriptHashes(directory: URL): `sha256-${string}`[] {
  return readdirSync(directory)
    .filter(fileName => fileName.endsWith('.js'))
    .map(fileName => {
      let content = readFileSync(new URL(fileName, directory))
      let digest = createHash('sha256').update(content).digest('base64')
      return `sha256-${digest}` as const
    })
}
