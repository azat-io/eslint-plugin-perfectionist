import type { TSESTree } from '@typescript-eslint/types'

import type { Modifier } from '../types'

type Property =
  TSESTree.TSAbstractPropertyDefinition | TSESTree.PropertyDefinition
type Accessor = TSESTree.TSAbstractAccessorProperty | TSESTree.AccessorProperty
type Method = TSESTree.TSAbstractMethodDefinition | TSESTree.MethodDefinition

export function computeStaticModifier(
  node: TSESTree.TSIndexSignature | Accessor | Property | Method,
): Modifier[] {
  return node.static ? ['static'] : []
}
