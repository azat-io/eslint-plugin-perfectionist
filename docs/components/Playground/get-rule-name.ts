let pluginPrefix = 'perfectionist/'

/**
 * Returns the rule name without the plugin prefix.
 *
 * @param ruleId - Rule id from ESLint, or `null` for a parse error.
 * @returns Rule name, or `null` when the problem is not from Perfectionist.
 */
export function getRuleName(ruleId: string | null): string | null {
  return ruleId?.startsWith(pluginPrefix) ?
      ruleId.slice(pluginPrefix.length)
    : null
}
