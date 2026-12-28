import type { TSESLint } from '@typescript-eslint/utils'

import type { CommonPartitionOptions } from '../types/common-partition-options'
import type { SortingNode } from '../types/sorting-node'

import { shouldPartition } from './should-partition'

/**
 * Appends a sorting node to partitioned node groups, starting a new partition
 * when requested or when `shouldPartition` indicates a boundary.
 *
 * @param params - Parameters.
 * @param params.sortingNodeGroups - Partitioned groups to append to.
 * @param params.forcePartition - Whether to unconditionally start a new
 *   partition before appending.
 * @param params.sortingNode - Sorting node without `partitionId`.
 * @param params.sourceCode - ESLint source code object.
 * @param params.options - Partition configuration options.
 */
export function addSortingNodeToGroups<T extends SortingNode>({
  sortingNodeGroups,
  forcePartition,
  sortingNode,
  sourceCode,
  options,
}: {
  sortingNode: Omit<T, 'partitionId'>
  options: CommonPartitionOptions
  sourceCode: TSESLint.SourceCode
  sortingNodeGroups: T[][]
  forcePartition?: boolean
}): void {
  let lastSortingNode = sortingNodeGroups.at(-1)?.at(-1)
  if (
    forcePartition ||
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
  } as T)
}
