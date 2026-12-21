import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

/**
 * Computes the name of a member key when it is known statically.
 *
 * A literal key is named by its value, computed or not, so `format`, `'format'`
 * and `['format']` share a name. Other computed keys, such as `[format]`,
 * depend on runtime values.
 *
 * @param props - The parameters object.
 * @param props.computed - Whether the key is computed.
 * @param props.key - The key of the member.
 * @returns The name of the key, or null if it is not known statically.
 */
export function computeStaticKeyName({
  computed,
  key,
}: {
  key: TSESTree.Node
  computed: boolean
}): string | null {
  if (key.type === AST_NODE_TYPES.Literal) {
    return String(key.value)
  }
  if (!computed && key.type === AST_NODE_TYPES.Identifier) {
    return key.name
  }
  return null
}
