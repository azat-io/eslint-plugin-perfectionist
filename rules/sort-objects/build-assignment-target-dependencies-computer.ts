import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { SortObjectsSortingNode } from './types'

import { doesSortingNodeHaveOneOfDependencyNames } from '../../utils/does-sorting-node-have-one-of-dependency-names'
import { rangeContainsRange } from '../../utils/range-contains-range'

/**
 * Builds a function that computes the dependencies on variables assigned by an
 * earlier property, such as `b` in `({ b, a = b } = object)`. The variables are
 * declared outside the pattern, so they don't resolve to the property.
 *
 * A property assigning a variable also depends on the earlier ones assigning
 * it, because the last assignment defines the value.
 *
 * @param sortingNodes - The sorting nodes of the pattern.
 * @returns The function computing the dependencies of a reference.
 */
export function buildAssignmentTargetDependenciesComputer(
  sortingNodes: SortObjectsSortingNode[],
): AdditionalIdentifierDependenciesComputer<SortObjectsSortingNode> {
  return ({ referencingSortingNode, reference }) => {
    let isDeclaredInReferencingNode = reference.resolved!.identifiers.some(
      identifier =>
        rangeContainsRange(referencingSortingNode.node.range, identifier.range),
    )
    if (isDeclaredInReferencingNode) {
      return []
    }

    return sortingNodes.filter(
      sortingNode =>
        sortingNode.node.range[0] < referencingSortingNode.node.range[0] &&
        doesSortingNodeHaveOneOfDependencyNames(sortingNode, [
          reference.identifier.name,
        ]),
    )
  }
}
