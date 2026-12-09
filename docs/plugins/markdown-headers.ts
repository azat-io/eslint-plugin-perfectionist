import type { AstroIntegration } from 'astro'

import { writeFile, readFile, readdir } from 'node:fs/promises'
import { sep } from 'node:path'

/**
 * Links each built HTML page to its Markdown representation on Netlify.
 *
 * Static endpoint response headers are not retained in the generated files, so
 * Netlify needs these headers in the published `_headers` file.
 *
 * @param site - Canonical website URL.
 * @returns Astro integration that writes the generated response headers.
 */
export function markdownHeaders(site: string): AstroIntegration {
  return {
    hooks: {
      'astro:build:done': async ({ dir }) => {
        let files = new Set(
          (await readdir(dir, { recursive: true })).map(file =>
            file.split(sep).join('/'),
          ),
        )
        let headersFile = new URL('_headers', dir)
        let rules = (await readFile(headersFile, 'utf8')).trimEnd().split('\n')

        for (let file of [...files].sort()) {
          if (!file.endsWith('.md')) {
            continue
          }

          let basename = file.slice(0, -3)
          if (!files.has(`${basename}.html`)) {
            continue
          }

          let pathname = basename === 'index' ? '/' : `/${basename}`
          let markdownPathname = `/${file}`
          let markdownURL = new URL(markdownPathname, site)
          let canonicalURL = new URL(pathname, site)
          let htmlPaths = [pathname, `/${basename}.html`]
          if (pathname !== '/') {
            htmlPaths.push(`${pathname}/`)
          }

          for (let htmlPath of htmlPaths) {
            insertHeaders(rules, htmlPath, [
              `  link: <${markdownURL}>; rel="alternate"; type="text/markdown"`,
            ])
          }

          insertHeaders(rules, markdownPathname, [
            `  link: <${canonicalURL}>; rel="canonical"`,
            '  content-type: text/markdown; charset=utf-8',
          ])
        }

        await writeFile(headersFile, `${rules.join('\n')}\n`)
      },
    },
    name: 'markdown-headers',
  }
}

function insertHeaders(
  rules: string[],
  pathname: string,
  headers: string[],
): void {
  let index = rules.indexOf(pathname)
  if (index === -1) {
    rules.push('', pathname, ...headers)
    return
  }

  /* Repeated pathname blocks overwrite headers instead of combining them. */
  rules.splice(index + 1, 0, ...headers)
}
