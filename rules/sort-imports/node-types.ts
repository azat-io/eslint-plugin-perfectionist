import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

/**
 * Represents a sorting node for an import statement. Extends the base sorting
 * node with dependency information and ignore flag.
 */
export interface SortImportsSortingNode extends SortingNodeWithDependencies<SortImportsNode> {
  /**
   * The name of the import specifier for sorting purposes.
   */
  specifierName: string | null

  /**
   * Whether this import is a type-only import.
   */
  isTypeImport: boolean

  /**
   * Whether this import should be ignored during sorting. Typically true for
   * side-effect imports when sortSideEffects is false.
   */
  isIgnored: boolean
}

export type SortImportsNode =
  | TSESTree.TSImportEqualsDeclaration
  | TSESTree.VariableDeclaration
  | TSESTree.ImportDeclaration
