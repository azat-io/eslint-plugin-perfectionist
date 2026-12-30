import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

export type SortConstructorParametersSortingNode =
  SortingNodeWithDependencies<TSESTree.Parameter>
