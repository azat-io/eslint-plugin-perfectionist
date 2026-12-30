import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

export type SortObjectsSortingNode = {
  /**
   * The string representation of the property's value. Used when sorting by
   * value instead of name.
   */
  value: string
} & SortingNodeWithDependencies<SortObjectsNode>

export type SortObjectsNode = TSESTree.Property
