import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNode } from '../../types/sorting-node'

export type SortUnionOrIntersectionSortingNode = SortingNode<TSESTree.TypeNode>
