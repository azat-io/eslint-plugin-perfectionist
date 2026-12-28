import type { TSESLint } from '@typescript-eslint/utils'

import type { CommonPartitionOptions } from '../types/common-partition-options'
import type { SortingNode } from '../types/sorting-node'

import { shouldPartition } from './should-partition'

/**
 * Appends a sorting node to partitioned node groups, starting a new partition
 * when `shouldPartition` indicates a boundary.
 *
 * @param params - Parameters.
 * @param params.sortingNodeGroups - Partitioned groups to append to.
 * @param params.sortingNode - Sorting node without `partitionId`.
 * @param params.sourceCode - ESLint source code object.
 * @param params.options - Partition configuration options.
 */
export function addSortingNodeToGroups<
  T extends Omit<SortingNode, 'partitionId'>,
>({
  sortingNodeGroups,
  sortingNode,
  sourceCode,
  options,
}: {
  sortingNodeGroups: (Pick<SortingNode, 'partitionId'> & T)[][]
  options: CommonPartitionOptions
  sourceCode: TSESLint.SourceCode
  sortingNode: T
}): void {
  let lastSortingNode = sortingNodeGroups.at(-1)?.at(-1)
  if (
    shouldPartition({
      lastSortingNode,
      sortingNode,
      sourceCode,
      options,
    })
  ) {
    sortingNodeGroups.push([])
  }

  sortingNodeGroups.at(-1)!.push({
    ...sortingNode,
    partitionId: sortingNodeGroups.length,
  })
}
