import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNode } from '../../types/sorting-node'

/**
 * Extended sorting node for named import specifiers.
 */
export type SortNamedImportsSortingNode = SortingNode<TSESTree.ImportClause>
