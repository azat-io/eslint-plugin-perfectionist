import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

interface GetEnclosingParenthesesParameters {
  node: TSESTree.Token | TSESTree.Node
  sourceCode: TSESLint.SourceCode
}

interface EnclosingParentheses {
  opening: TSESTree.Token
  closing: TSESTree.Token
}

/**
 * Returns the innermost pair of parentheses around a node.
 *
 * The parentheses that belong to the syntax of the parent, such as those of
 * `call(argument)` and `if (test)`, are not told apart, since no rule sorts
 * nodes in these positions.
 *
 * @param params - Parameters object.
 * @param params.sourceCode - ESLint source code object.
 * @param params.node - Node to get the parentheses of.
 * @returns The parentheses, or `null` when the node is not parenthesized.
 */
export function getEnclosingParentheses({
  sourceCode,
  node,
}: GetEnclosingParenthesesParameters): EnclosingParentheses | null {
  let opening = sourceCode.getTokenBefore(node)
  let closing = sourceCode.getTokenAfter(node)
  return opening?.value === '(' && closing?.value === ')' ?
      { opening, closing }
    : null
}
