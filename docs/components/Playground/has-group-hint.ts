import type { LintProblem } from './lint-code'

/**
 * Tells whether to show the groups of a problem's elements. Messages about the
 * order of groups already name them.
 *
 * @param problem - Lint problem.
 * @returns Whether the groups add information.
 */
export function hasGroupHint(problem: LintProblem): boolean {
  return (
    problem.groups !== undefined &&
    !problem.message.includes(`(${problem.groups.right})`)
  )
}
