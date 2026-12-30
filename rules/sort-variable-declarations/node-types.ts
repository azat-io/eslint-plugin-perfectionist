import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

export type SortVariableDeclarationsSortingNode =
  SortingNodeWithDependencies<SortVariableDeclarationsNode>

export type SortVariableDeclarationsNode =
  TSESTree.VariableDeclaration['declarations'][number]
