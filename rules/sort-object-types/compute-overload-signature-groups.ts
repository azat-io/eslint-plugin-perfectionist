import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import { OverloadSignatureGroup } from '../../utils/overload-signature/overload-signature-group'
import { computeStaticKeyName } from '../../utils/overload-signature/compute-static-key-name'
import { isSortable } from '../../utils/is-sortable'

/**
 * Returns a list of groups of overload signatures.
 *
 * Object types and interfaces have no implementation signature, so the last
 * signature of each group is used to sort the whole group.
 *
 * @param elements - The object type or interface members to process.
 * @returns A list of overload signature groups.
 */
export function computeOverloadSignatureGroups(
  elements: TSESTree.TypeElement[],
): OverloadSignatureGroup<TSESTree.TSMethodSignature>[] {
  let overloadSignaturesByName = new Map<string, TSESTree.TSMethodSignature[]>()

  for (let element of elements) {
    if (
      element.type !== AST_NODE_TYPES.TSMethodSignature ||
      element.kind !== 'method'
    ) {
      continue
    }

    let name = computeStaticKeyName(element)
    if (name === null) {
      continue
    }

    let overloadSignaturesArray = overloadSignaturesByName.get(name)

    if (!overloadSignaturesArray) {
      overloadSignaturesArray = []
      overloadSignaturesByName.set(name, overloadSignaturesArray)
    }
    overloadSignaturesArray.push(element)
  }

  /* Ignore groups that only have one method signature. */
  return [...overloadSignaturesByName.values()].filter(isSortable).map(
    methodSignatures =>
      new OverloadSignatureGroup({
        overloadSignatures: methodSignatures.slice(0, -1),
        implementation: methodSignatures.at(-1)!,
      }),
  )
}
