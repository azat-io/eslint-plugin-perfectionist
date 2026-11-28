import type { TSESTree } from '@typescript-eslint/types'

import type { Modifier } from '../types'

import { assertIsNever } from '../../../utils/assert-is-never'

type Property =
  TSESTree.TSAbstractPropertyDefinition | TSESTree.PropertyDefinition
type Accessor = TSESTree.TSAbstractAccessorProperty | TSESTree.AccessorProperty
type Method = TSESTree.TSAbstractMethodDefinition | TSESTree.MethodDefinition

export function computeAccessibilityModifier({
  hasPrivateHash,
  node,
}: {
  node: Accessor | Property | Method
  hasPrivateHash: boolean
}): Modifier[] {
  if (hasPrivateHash) {
    return ['private']
  }

  switch (node.accessibility) {
    case 'protected':
      return ['protected']
    case 'private':
      return ['private']
    case undefined:
    case 'public':
      return ['public']
    default:
      assertIsNever(node.accessibility)
      return computeUnhandledAccessibilityModifier(node.accessibility)
  }

  function computeUnhandledAccessibilityModifier(
    modifier: unknown,
  ): Modifier[] {
    /* v8 ignore else --  @preserve Unhandled case */
    if (modifier === null) {
      return ['public']
    }

    /* v8 ignore next -- @preserve Unhandled case */
    throw new Error('Unhandled accessibility modifier')
  }
}
