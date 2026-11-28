import type { AppliedConfig, LintProblem } from './lint-code'

import { withSorting, formatValue, pickSorting } from './get-config-file'
import { getDefaultOptions } from './get-default-options'

/**
 * Current state of one rule, for a rule test.
 */
export interface RuleTestInput {
  /**
   * Problems the rule reported for `code`, with message ids and data.
   */
  problems: LintProblem[]

  /**
   * Rule setup the code was linted with.
   */
  config: AppliedConfig

  /**
   * Code after every autofix pass.
   */
  output: string

  /**
   * The code has JSX, so the test has to enable it.
   */
  jsx: boolean

  /**
   * Rule name without the plugin prefix.
   */
  rule: string

  /**
   * Code in the editor.
   */
  code: string
}

/**
 * Builds a test case in the style of the plugin's rule tests: `invalid` with
 * the fixed output and the reported errors, or `valid` when the rule reports
 * nothing. The rule tester registers the rule as `rule-to-test/<rule>`, so
 * `eslint` comments in the code are renamed.
 *
 * @param input - Rule, code, output, problems and the rule setup.
 * @returns TypeScript source for `test/rules/<rule>.test.ts`.
 */
export function toRuleTest({
  problems,
  config,
  output,
  rule,
  code,
  jsx,
}: RuleTestInput): string {
  let sorting = pickSorting(config.settings)
  let otherSettings = Object.fromEntries(
    Object.entries(config.settings).filter(
      ([key]) => !Object.hasOwn(sorting, key),
    ),
  )
  let options: unknown[]
  let settings: Record<string, unknown> | null = null
  if (Object.hasOwn(config.inline, rule)) {
    /*
     * The comment in the code replaces the options of the case, so the
     * sorting goes to the shared settings, as in the Playground.
     */
    options = getDefaultOptions(rule)
    settings = { ...sorting, ...otherSettings }
  } else {
    options = withSorting(config.options ?? [], sorting)
    if (Object.keys(otherSettings).length > 0) {
      settings = otherSettings
    }
  }
  let extra = [
    ...(options.length > 0 ?
      [`  options: ${formatValue(options, 2, 'options: '.length)},`]
    : []),
    ...(settings ?
      [
        `  settings: ${formatValue({ perfectionist: settings }, 2, 'settings: '.length)},`,
      ]
    : []),
    ...(jsx ? ['  parserOptions: { ecmaFeatures: { jsx: true } },'] : []),
  ]
  let errors = problems.filter(problem => problem.messageId)
  if (errors.length === 0) {
    return [
      'await valid({',
      `  code: ${toTestCode(renameRule(code, rule))},`,
      ...extra,
      '})',
      '',
    ].join('\n')
  }
  return [
    'await invalid({',
    `  output: ${toTestCode(renameRule(output, rule))},`,
    `  code: ${toTestCode(renameRule(code, rule))},`,
    '  errors: [',
    ...errors.flatMap(problem => [
      '    {',
      `      data: ${formatValue(problem.data ?? {}, 6, 'data: '.length)},`,
      `      messageId: '${problem.messageId}',`,
      '    },',
    ]),
    '  ],',
    ...extra,
    '})',
    '',
  ].join('\n')
}

/**
 * Writes code for a test case: a `dedent` template literal, as the rule tests
 * do. `dedent` reads the raw text and keeps backslashes doubled, so code with a
 * backslash becomes a plain string literal instead.
 *
 * @param text - Source to put into the test case.
 * @returns Source of the literal.
 */
function toTestCode(text: string): string {
  let trimmed = text.replace(/\n$/u, '')
  if (trimmed.includes('\\')) {
    return JSON.stringify(trimmed)
  }
  let lines = trimmed
    .replaceAll('`', '\\`')
    .replaceAll('${', '\\${')
    .split('\n')
    .map(line => (line ? `    ${line}` : ''))
  return ['dedent`', ...lines, '  `'].join('\n')
}

/**
 * Points `eslint` comments about the rule to the name the rule tester gives it.
 *
 * @param text - Code.
 * @param rule - Rule name without the plugin prefix.
 * @returns Code with `perfectionist/<rule>` renamed to `rule-to-test/<rule>`.
 */
function renameRule(text: string, rule: string): string {
  return text.replaceAll(
    new RegExp(String.raw`perfectionist/${rule}(?![\w-])`, 'gu'),
    `rule-to-test/${rule}`,
  )
}
