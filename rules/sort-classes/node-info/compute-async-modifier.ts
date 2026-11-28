import type { TSESTree } from '@typescript-eslint/types'

import type { Modifier } from '../types'

export function computeAsyncModifier(
  node:
    | TSESTree.TSEmptyBodyFunctionExpression
    | TSESTree.ArrowFunctionExpression
    | TSESTree.FunctionExpression,
): Modifier[] {
  return node.async ? ['async'] : []
}
