import type { TSESLint } from '@typescript-eslint/utils'

/**
 * Finds the variable that a name refers to, going from the given scope up to
 * the global one.
 *
 * @param initialScope - Scope in which the name is used.
 * @param name - Identifier to look up.
 * @returns The variable, or `null` if no scope declares it.
 */
export function findVariable(
  initialScope: TSESLint.Scope.Scope,
  name: string,
): TSESLint.Scope.Variable | null {
  let scope: TSESLint.Scope.Scope | null = initialScope
  while (scope) {
    let variable = scope.set.get(name)
    if (variable) {
      return variable
    }
    scope = scope.upper
  }
  return null
}
