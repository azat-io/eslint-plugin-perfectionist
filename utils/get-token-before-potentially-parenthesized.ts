import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import * as ASTUtils from '@typescript-eslint/utils/ast-utils'

interface GetTokenBeforePotentiallyParenthesizedParameters {
  sourceCode: TSESLint.SourceCode
  node: TSESTree.Node
}

/**
 * Returns the token before a node, skipping the pair of parentheses wrapping
 * it.
 *
 * @param params - Parameters object.
 * @param params.sourceCode - ESLint source code object.
 * @param params.node - Node to get the token before.
 * @returns The token before the node's opening parenthesis, or before the node
 *   itself when it is not parenthesized.
 */
export function getTokenBeforePotentiallyParenthesized({
  sourceCode,
  node,
}: GetTokenBeforePotentiallyParenthesizedParameters): TSESTree.Token | null {
  return sourceCode.getTokenBefore(
    ASTUtils.isParenthesized(node, sourceCode) ?
      sourceCode.getTokenBefore(node, ASTUtils.isOpeningParenToken)!
    : node,
  )
}
