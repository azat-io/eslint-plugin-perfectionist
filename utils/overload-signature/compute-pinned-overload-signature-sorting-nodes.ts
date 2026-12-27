import type { TSESTree } from '@typescript-eslint/types'

import type { OverloadSignatureGroup } from './overload-signature-group'
import type { SortingNode } from '../../types/sorting-node'

/**
 * Computes the sorting nodes of the overload signature groups that contain an
 * ESLint-disabled node.
 *
 * Such a group keeps its place: the disabled node cannot move, so moving the
 * other nodes of its group could change the order of the overloads.
 *
 * @param props - The parameters object.
 * @param props.overloadSignatureGroups - List of overload signature groups.
 * @param props.sortingNodes - The sorting nodes to check.
 * @returns The sorting nodes that keep their place.
 */
export function computePinnedOverloadSignatureSortingNodes<
  OverloadSignatureNode extends TSESTree.Node,
  T extends SortingNode,
>({
  overloadSignatureGroups,
  sortingNodes,
}: {
  overloadSignatureGroups: OverloadSignatureGroup<OverloadSignatureNode>[]
  sortingNodes: T[]
}): Set<T> {
  let pinnedOverloadSignatureGroups = overloadSignatureGroups.filter(
    overloadSignatureGroup =>
      sortingNodes.some(
        sortingNode =>
          sortingNode.isEslintDisabled &&
          overloadSignatureGroup.doesNodeBelongToGroup(sortingNode.node),
      ),
  )

  return new Set(
    sortingNodes.filter(sortingNode =>
      pinnedOverloadSignatureGroups.some(overloadSignatureGroup =>
        overloadSignatureGroup.doesNodeBelongToGroup(sortingNode.node),
      ),
    ),
  )
}
