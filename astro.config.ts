import { transformerNotationDiff } from '@shikijs/transformers'
import { svgoOptimizer, defineConfig } from 'astro/config'
import rehypeExternalLinks from 'rehype-external-links'
import { browserslistToTargets } from 'lightningcss'
import { unified } from '@astrojs/markdown-remark'
import svelteSvg from '@poppanator/sveltekit-svg'
import remarkSectionize from 'remark-sectionize'
import browserslist from 'browserslist'
import sitemap from '@astrojs/sitemap'
import svelte from '@astrojs/svelte'
import mdx from '@astrojs/mdx'

import {
  playgroundBuildInfo,
  playgroundShims,
} from './docs/plugins/playground-shims'
import { getInlineScriptHashes } from './docs/plugins/get-inline-script-hashes'
import { markdownHeaders } from './docs/plugins/markdown-headers'
import { remarkHeadings } from './docs/plugins/remark-headings'
import { colorTheme } from './docs/utils/color-theme'

let site = 'https://perfectionist.dev'
let guidePageRegex = new RegExp(`^${site}/guide$`, 'u')

export default defineConfig({
  vite: {
    optimizeDeps: {
      include: [
        'eslint/universal',
        '@typescript-eslint/parser',
        '@typescript-eslint/types',
        '@typescript-eslint/utils/ast-utils',
        '@typescript-eslint/utils/eslint-utils',
        'natural-orderby',
      ],
      rolldownOptions: {
        plugins: [playgroundShims()],
      },
      exclude: ['@shikijs/magic-move'],
    },
    css: {
      lightningcss: {
        targets: browserslistToTargets(
          browserslist(
            browserslist.loadConfig({ path: '.' }) ?? browserslist.defaults,
          ),
        ),
      },
      transformer: 'lightningcss',
    },
    plugins: [
      // @ts-ignore
      svelteSvg(),
      playgroundBuildInfo(),
      {
        ...playgroundShims(),
        applyToEnvironment: environment =>
          environment.config.consumer === 'client',
      },
    ],
    worker: {
      plugins: () => [playgroundShims()],
      format: 'es',
    },
    resolve: {
      noExternal: ['@shikijs/magic-move'],
    },
  },
  markdown: {
    processor: unified({
      rehypePlugins: [
        [
          rehypeExternalLinks,
          {
            rel: ['noopener', 'noreferrer'],
            target: '_blank',
          },
        ],
      ],
      remarkPlugins: [remarkSectionize, remarkHeadings],
    }),
    shikiConfig: {
      transformers: [
        transformerNotationDiff({
          matchAlgorithm: 'v3',
        }),
      ],
      theme: colorTheme,
    },
  },
  security: {
    csp: {
      scriptDirective: {
        hashes: getInlineScriptHashes(
          new URL('docs/inline-scripts/', import.meta.url),
        ),
        resources: ["'self'", 'cdn.usefathom.com'],
      },
      /* Shiki highlights code with inline style attributes. */
      styleDirective: {
        resources: ["'self'", "'unsafe-inline'"],
      },
    },
  },
  integrations: [
    svelte(),
    sitemap({
      filter: page => !guidePageRegex.test(page),
    }),
    mdx(),
    markdownHeaders(site),
  ],
  experimental: {
    svgOptimizer: svgoOptimizer(),
    clientPrerender: true,
  },
  prefetch: {
    defaultStrategy: 'hover',
    prefetchAll: true,
  },
  build: {
    inlineStylesheets: 'always',
    format: 'file',
  },
  server: {
    port: 3000,
    host: true,
  },
  publicDir: './docs/public',
  compressHTML: true,
  srcDir: './docs',
  root: './docs',
  site,
})
