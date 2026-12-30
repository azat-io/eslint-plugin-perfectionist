import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'
import type { DependencyDetection } from './types'

export type SortModulesNode =
  | TSESTree.ExportDefaultDeclaration
  | TSESTree.ExportNamedDeclaration
  | TSESTree.TSInterfaceDeclaration
  | TSESTree.TSTypeAliasDeclaration
  | TSESTree.FunctionDeclaration
  | TSESTree.VariableDeclaration
  | TSESTree.TSModuleDeclaration
  | TSESTree.TSDeclareFunction
  | TSESTree.TSEnumDeclaration
  | TSESTree.ClassDeclaration

/**
 * Represents a sorting node for a module statement.
 */
export type SortModulesSortingNode = {
  overloadSignatureImplementation: SortModulesNode | null
  dependencyDetection: DependencyDetection
  blockId: number
} & SortingNodeWithDependencies<SortModulesNode>
