import type { ComparatorByOptionsComputer } from '../../utils/compare/default-comparator-by-options-computer'
import type { CommonOptions, TypeOption } from '../../types/common-options'
import type { SortingNode } from '../../types/sorting-node'

import { defaultComparatorByOptionsComputer } from '../../utils/compare/default-comparator-by-options-computer'

/**
 * Builds a comparator computer for sorting switch cases.
 *
 * Keeps `lastBlockToKeepInPlace` last and the node with the default clause
 * after all other nodes, which are compared with the default comparator.
 *
 * @param props - Configuration object.
 * @param props.lastBlockToKeepInPlace - Node that must stay last, if any.
 * @returns A comparator computer for switch cases.
 */
export function buildCaseBlockComparatorByOptionsComputer<
  Node extends { isDefaultClause: boolean } & SortingNode,
>({
  lastBlockToKeepInPlace,
}: {
  lastBlockToKeepInPlace: Node | null
}): ComparatorByOptionsComputer<CommonOptions<TypeOption>, Node> {
  return options => {
    let comparator = defaultComparatorByOptionsComputer(options)

    return (a, b) => {
      if (a === lastBlockToKeepInPlace) {
        return 1
      }
      /* v8 ignore if -- @preserve last element might never be b. */
      if (b === lastBlockToKeepInPlace) {
        return -1
      }

      if (a.isDefaultClause) {
        return 1
      }
      if (b.isDefaultClause) {
        return -1
      }

      return comparator(a, b)
    }
  }
}
