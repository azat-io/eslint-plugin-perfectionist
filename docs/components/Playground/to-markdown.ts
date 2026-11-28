/**
 * State of the Playground that the exported texts describe.
 */
export interface ExportInput {
  /**
   * Code after every autofix pass, or `null` when the last lint could not run.
   */
  output: string | null

  /**
   * Message of a crash or an internal error, or `null` when there was none.
   */
  error: string | null

  /**
   * Versions the Playground runs, such as `ESLint 10.11.0, ...`.
   */
  versions: string

  /**
   * `eslint.config.js` that lints the way the Playground does.
   */
  config: string

  /**
   * Code in the editor.
   */
  code: string
}

/**
 * Builds a Markdown summary to paste into a chat or an issue comment.
 *
 * @param input - Playground state.
 * @param link - Link to this state, or `null` when the code does not fit into a
 *   link.
 * @returns Markdown text.
 */
export function toMarkdown(
  { versions, output, config, error, code }: ExportInput,
  link: string | null,
): string {
  return [
    `**ESLint Plugin Perfectionist Playground** (${versions})`,
    '',
    'Input:',
    '',
    fence(code, 'tsx'),
    ...(output === null || output === code ?
      []
    : ['', 'Output:', '', fence(output, 'tsx')]),
    ...(error === null ? [] : ['', 'Error:', '', fence(error, 'text')]),
    '',
    'Config:',
    '',
    fence(config, 'js'),
    ...(link ? ['', `[Open in the Playground](${link})`] : []),
    '',
  ].join('\n')
}

/**
 * Builds the "Code example" field of a bug report: the input, the config and
 * what the Playground produced, with an empty block for the expected output. A
 * crash report gets the error instead.
 *
 * @param input - Playground state.
 * @returns Markdown text.
 */
export function toIssueBody({
  output,
  config,
  error,
  code,
}: ExportInput): string {
  let result =
    error === null ?
      [
        ...(output === null ? [] : ['', 'Output:', '', fence(output, 'tsx')]),
        '',
        'Expected output:',
        '',
        fence('', 'tsx'),
      ]
    : ['', 'Error:', '', fence(error, 'text')]
  return [
    'Input:',
    '',
    fence(code, 'tsx'),
    '',
    'Config:',
    '',
    fence(config, 'js'),
    ...result,
  ].join('\n')
}

/**
 * Wraps text in a fenced code block that is longer than any backtick run inside
 * it.
 *
 * @param text - Block content.
 * @param lang - Language of the block.
 * @returns Fenced block.
 */
function fence(text: string, lang: string): string {
  let longest = Math.max(
    0,
    ...Array.from(text.matchAll(/`+/gu), match => match[0].length),
  )
  let marks = '`'.repeat(Math.max(3, longest + 1))
  return [`${marks}${lang}`, text.replace(/\n$/u, ''), marks].join('\n')
}
