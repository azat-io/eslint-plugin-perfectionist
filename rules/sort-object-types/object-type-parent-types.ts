import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { NodeOfType } from '../../types/node-of-type'

export let objectTypeParentTypes = [
  AST_NODE_TYPES.TSTypeAliasDeclaration,
  AST_NODE_TYPES.TSInterfaceDeclaration,
  AST_NODE_TYPES.TSPropertySignature,
  AST_NODE_TYPES.VariableDeclarator,
  AST_NODE_TYPES.PropertyDefinition,
] as const

export type ObjectTypeParentType = (typeof objectTypeParentTypes)[number]

export type ObjectTypeParent = NodeOfType<ObjectTypeParentType>
