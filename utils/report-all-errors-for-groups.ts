import type { OptionsByGroupIndexComputer } from './sort-nodes-by-groups'
import type { CommonOptions, TypeOption } from '../types/common-options'
import type { ReportAllErrorsParameters } from './report-all-errors'
import type { SortingNode } from '../types/sorting-node'

import { defaultComparatorByOptionsComputer } from './compare/default-comparator-by-options-computer'
import { sortNodesByGroups } from './sort-nodes-by-groups'
import { reportAllErrors } from './report-all-errors'

/**
 * Sorts partitioned node groups with the default comparator and reports all
 * sorting violations via `reportAllErrors`.
 *
 * @param params - Sorting and reporting parameters.
 */
export function reportAllErrorsForGroups<MessageIds extends string>({
  ignoreFirstNodeHighestBlockComment,
  optionsByGroupIndexComputer,
  tokenValueToIgnoreBefore,
  availableMessageIds,
  sortingNodeGroups,
  context,
  options,
}: Pick<
  ReportAllErrorsParameters<MessageIds, SortingNode>,
  | 'ignoreFirstNodeHighestBlockComment'
  | 'tokenValueToIgnoreBefore'
  | 'availableMessageIds'
  | 'context'
  | 'options'
> & {
  optionsByGroupIndexComputer: OptionsByGroupIndexComputer<
    CommonOptions<TypeOption>
  >
  sortingNodeGroups: SortingNode[][]
}): void {
  reportAllErrors<MessageIds>({
    sortNodesExcludingEslintDisabled: ignoreEslintDisabledNodes =>
      sortingNodeGroups.flatMap(nodes =>
        sortNodesByGroups({
          comparatorByOptionsComputer: defaultComparatorByOptionsComputer,
          optionsByGroupIndexComputer,
          ignoreEslintDisabledNodes,
          groups: options.groups,
          nodes,
        }),
      ),
    ignoreFirstNodeHighestBlockComment,
    nodes: sortingNodeGroups.flat(),
    tokenValueToIgnoreBefore,
    availableMessageIds,
    options,
    context,
  })
}
