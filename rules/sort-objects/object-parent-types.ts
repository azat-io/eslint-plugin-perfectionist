import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { NodeOfType } from '../../types/node-of-type'

export let objectParentTypes = [
  AST_NODE_TYPES.VariableDeclarator,
  AST_NODE_TYPES.CallExpression,
  AST_NODE_TYPES.Property,
] as const

export type ObjectParentType = (typeof objectParentTypes)[number]

export type ObjectParent = NodeOfType<ObjectParentType>
