import type { TSESTree } from '@typescript-eslint/types'

import type { Modifier } from '../types'

type Property =
  TSESTree.TSAbstractPropertyDefinition | TSESTree.PropertyDefinition
type Method = TSESTree.TSAbstractMethodDefinition | TSESTree.MethodDefinition

export function computeOptionalModifier(node: Property | Method): Modifier[] {
  return node.optional ? ['optional'] : []
}
