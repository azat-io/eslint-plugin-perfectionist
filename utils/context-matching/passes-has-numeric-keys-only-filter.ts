/**
 * Checks if a node satisfies the `hasNumericKeysOnly` context option filter.
 *
 * @param params - Parameters.
 * @param params.hasNumericKeysOnlyFilter - Configured `hasNumericKeysOnly`
 *   value, if any.
 * @param params.hasNumericKeysOnly - Computes whether all keys of the node are
 *   numeric.
 * @returns True if the filter is not set or matches `hasNumericKeysOnly()`.
 */
export function passesHasNumericKeysOnlyFilter({
  hasNumericKeysOnlyFilter,
  hasNumericKeysOnly,
}: {
  hasNumericKeysOnlyFilter: undefined | boolean
  hasNumericKeysOnly(): boolean
}): boolean {
  if (hasNumericKeysOnlyFilter === undefined) {
    return true
  }

  return hasNumericKeysOnly() === hasNumericKeysOnlyFilter
}
