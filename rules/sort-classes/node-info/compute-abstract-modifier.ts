import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { Modifier } from '../types'

import { UnreachableCaseError } from '../../../utils/unreachable-case-error'

type Property =
  TSESTree.TSAbstractPropertyDefinition | TSESTree.PropertyDefinition
type Accessor = TSESTree.TSAbstractAccessorProperty | TSESTree.AccessorProperty
type Method = TSESTree.TSAbstractMethodDefinition | TSESTree.MethodDefinition

export function computeAbstractModifier(
  node: Accessor | Property | Method,
): Modifier[] {
  switch (node.type) {
    case AST_NODE_TYPES.TSAbstractPropertyDefinition:
    case AST_NODE_TYPES.TSAbstractMethodDefinition:
    case AST_NODE_TYPES.TSAbstractAccessorProperty:
      return ['abstract']
    case AST_NODE_TYPES.PropertyDefinition:
    case AST_NODE_TYPES.MethodDefinition:
    case AST_NODE_TYPES.AccessorProperty:
      return []
    /* v8 ignore next 2 -- @preserve Exhaustive guard. */
    default:
      throw new UnreachableCaseError(node)
  }
}
