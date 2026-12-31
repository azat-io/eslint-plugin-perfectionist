import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { RegexOption } from '../../types/common-options'
import type { SortObjectsSortingNode } from './node-types'

import { isNodeInsideDeferredFunction } from '../../utils/is-node-inside-deferred-function'
import { rangeContainsRange } from '../../utils/range-contains-range'

/**
 * Builds a function that computes the dependencies between properties using the
 * same variable declared outside the pattern. For example, `a` depends on `b`
 * in `({ b, a = b } = object)`.
 *
 * If at least one of two properties assigns the variable, swapping them can
 * change a value, so the later property depends on the earlier one.
 *
 * @param params - The parameters object.
 * @param params.ignoreCallbackDependenciesPatterns - The patterns of callbacks
 *   whose dependencies are ignored.
 * @param params.sortingNodes - The sorting nodes of the pattern.
 * @returns The function computing the dependencies of a reference.
 */
export function buildAssignmentTargetDependenciesComputer({
  ignoreCallbackDependenciesPatterns,
  sortingNodes,
}: {
  ignoreCallbackDependenciesPatterns: RegexOption
  sortingNodes: SortObjectsSortingNode[]
}): AdditionalIdentifierDependenciesComputer<SortObjectsSortingNode> {
  return ({ referencingSortingNode, reference }) => {
    let { identifiers, references } = reference.resolved!
    let isDeclaredInPattern = identifiers.some(identifier =>
      sortingNodes.some(({ node }) =>
        rangeContainsRange(node.range, identifier.range),
      ),
    )
    if (isDeclaredInPattern) {
      return []
    }

    let conflictingReferences = references.filter(
      otherReference => reference.isWrite() || otherReference.isWrite(),
    )

    return sortingNodes.filter(
      ({ node }) =>
        node.range[0] < referencingSortingNode.node.range[0] &&
        conflictingReferences.some(
          ({ identifier }) =>
            rangeContainsRange(node.range, identifier.range) &&
            !isNodeInsideDeferredFunction({
              ignoreCallbackDependenciesPatterns,
              node: identifier,
              maxParent: node,
            }),
        ),
    )
  }
}
