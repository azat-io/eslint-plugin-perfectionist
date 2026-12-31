import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'
import type { NodeNameDetails } from './types'

export interface SortClassesSortingNode extends SortingNodeWithDependencies<TSESTree.ClassElement> {
  overloadSignatureImplementation:
    TSESTree.TSAbstractMethodDefinition | TSESTree.MethodDefinition | null

  nameDetails: NodeNameDetails | null

  isStatic: boolean
}
