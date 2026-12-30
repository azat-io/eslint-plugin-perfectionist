import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNode } from '../../types/sorting-node'

/**
 * Extended sorting node for named export specifiers.
 */
export type SortNamedExportsSortingNode = SortingNode<TSESTree.ExportSpecifier>
