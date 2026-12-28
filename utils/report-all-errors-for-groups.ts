import type { TSESLint } from '@typescript-eslint/utils'

import type { ComparatorByOptionsComputer } from './compare/default-comparator-by-options-computer'
import type { SortingNodeWithDependencies } from './sort-nodes-by-dependencies'
import type { CommonPartitionOptions } from '../types/common-partition-options'
import type { OptionsByGroupIndexComputer } from './sort-nodes-by-groups'
import type { CommonGroupsOptions } from '../types/common-groups-options'
import type { ReportAllErrorsParameters } from './report-all-errors'
import type { CommonOptions } from '../types/common-options'
import type { SortingNode } from '../types/sorting-node'

import { defaultComparatorByOptionsComputer } from './compare/default-comparator-by-options-computer'
import { sortNodesByDependencies } from './sort-nodes-by-dependencies'
import { sortNodesByGroups } from './sort-nodes-by-groups'
import { reportAllErrors } from './report-all-errors'

type GroupSortOptions = CommonGroupsOptions<string, unknown, unknown> &
  CommonOptions

/**
 * Sorts partitioned node groups (with optional dependency sorting) and reports
 * all sorting violations via `reportAllErrors`.
 *
 * @param params - Sorting and reporting parameters.
 */
export function reportAllErrorsForGroups<
  MessageIds extends string,
  T extends SortingNode = SortingNode,
  GroupOptions extends GroupSortOptions = GroupSortOptions,
>({
  comparatorByOptionsComputer = defaultComparatorByOptionsComputer as ComparatorByOptionsComputer<
    GroupOptions,
    T
  >,
  ignoreFirstNodeHighestBlockComment,
  optionsByGroupIndexComputer,
  availableMessageIds,
  sortByDependencies,
  sortingNodeGroups,
  reportPerGroup,
  isNodeIgnored,
  context,
  options,
}: {
  options: Pick<CommonPartitionOptions, 'partitionByComment'> &
    CommonGroupsOptions<string, unknown, unknown>
  availableMessageIds: ReportAllErrorsParameters<
    MessageIds,
    T
  >['availableMessageIds']
  comparatorByOptionsComputer?: ComparatorByOptionsComputer<GroupOptions, T>
  optionsByGroupIndexComputer: OptionsByGroupIndexComputer<GroupOptions>
  context: Readonly<TSESLint.RuleContext<MessageIds, unknown[]>>
  ignoreFirstNodeHighestBlockComment?: boolean
  isNodeIgnored?(node: T): boolean
  sortByDependencies?: boolean
  reportPerGroup?: boolean
  sortingNodeGroups: T[][]
}): void {
  function sortPartitionedNodes(
    groups: T[][],
    ignoreEslintDisabledNodes: boolean,
  ): T[] {
    let nodesSortedByGroups = groups.flatMap(nodes =>
      sortNodesByGroups({
        comparatorByOptionsComputer,
        optionsByGroupIndexComputer,
        ignoreEslintDisabledNodes,
        groups: options.groups,
        isNodeIgnored,
        nodes,
      }),
    )

    if (sortByDependencies) {
      return sortNodesByDependencies(
        nodesSortedByGroups as (SortingNodeWithDependencies & T)[],
        { ignoreEslintDisabledNodes },
      )
    }

    return nodesSortedByGroups
  }

  if (reportPerGroup) {
    for (let nodes of sortingNodeGroups) {
      reportAllErrors<MessageIds, T>({
        sortNodesExcludingEslintDisabled: ignoreEslintDisabledNodes =>
          sortPartitionedNodes([nodes], ignoreEslintDisabledNodes),
        ignoreFirstNodeHighestBlockComment,
        availableMessageIds,
        options,
        context,
        nodes,
      })
    }
    return
  }

  reportAllErrors<MessageIds, T>({
    sortNodesExcludingEslintDisabled: ignoreEslintDisabledNodes =>
      sortPartitionedNodes(sortingNodeGroups, ignoreEslintDisabledNodes),
    ignoreFirstNodeHighestBlockComment,
    nodes: sortingNodeGroups.flat(),
    availableMessageIds,
    options,
    context,
  })
}
