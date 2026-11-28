import type { TSESTree } from '@typescript-eslint/types'

import type { Modifier } from '../types'

type Property =
  TSESTree.TSAbstractPropertyDefinition | TSESTree.PropertyDefinition

export function computeReadonlyModifier(
  node: TSESTree.TSIndexSignature | Property,
): Modifier[] {
  return node.readonly ? ['readonly'] : []
}
