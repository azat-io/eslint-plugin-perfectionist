import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import { getEnclosingParentheses } from './get-enclosing-parentheses'

/**
 * Parameters for generating comment-after fixes for a single node.
 */
interface MakeSingleNodeCommentAfterFixesParameters {
  /**
   * The node in its sorted position.
   */
  sortedNode: TSESTree.Token | TSESTree.Node

  /**
   * The node in its original position.
   */
  node: TSESTree.Token | TSESTree.Node

  /**
   * Value of the token that separates the nodes, such as `|` for a union. A
   * comment after this token can belong to the node before it.
   */
  tokenValueToIgnoreBefore?: string

  /**
   * ESLint source code object for accessing comments and tokens.
   */
  sourceCode: TSESLint.SourceCode

  /**
   * ESLint fixer object for creating fix operations.
   */
  fixer: TSESLint.RuleFixer
}

/**
 * Generates fixes to move inline trailing comments with their associated nodes.
 *
 * When a node is moved during sorting, this function ensures that any inline
 * comment on the same line (trailing comment) is moved along with it. This
 * preserves the relationship between code and its inline documentation.
 *
 * The function:
 *
 * - Detects inline comments after the sorted node
 * - Skips processing if nodes would end up on the same line
 * - Removes the comment from its original position
 * - Inserts it after the node's new position.
 *
 * @example
 *
 * ```ts
 * // Original:
 * const b = 2 // second value
 * const a = 1 // first value
 *
 * // After sorting (with comment fixes):
 * const a = 1 // first value
 * const b = 2 // second value
 * ```
 *
 * @param params - Parameters for generating comment fixes.
 * @returns Array of ESLint fix operations, empty if no inline comment exists.
 */
export function makeSingleNodeCommentAfterFixes({
  tokenValueToIgnoreBefore,
  sortedNode,
  sourceCode,
  fixer,
  node,
}: MakeSingleNodeCommentAfterFixesParameters): TSESLint.RuleFix[] {
  let sortedNodeEnd = getNodeEnd(sortedNode, sourceCode)
  let commentAfter = getCommentAfter(
    sortedNodeEnd,
    sourceCode,
    tokenValueToIgnoreBefore,
  )
  let areNodesOnSameLine = node.loc.start.line === sortedNodeEnd.loc.end.line
  if (!commentAfter || areNodesOnSameLine) {
    return []
  }

  let fixes: TSESLint.RuleFix[] = []
  let tokenBefore = sourceCode.getTokenBefore(commentAfter)

  let range: TSESTree.Range = [
    tokenBefore!.range.at(1)!,
    commentAfter.range.at(1)!,
  ]

  fixes.push(fixer.replaceTextRange(range, ''))

  let nodeToInsertAfter = computeNodeToInsertAfter({
    node: getNodeEnd(node, sourceCode),
    tokenValueToIgnoreBefore,
    sourceCode,
  })
  let commentText = computeCommentTextToInsertAfter({
    nodeToInsertAfter,
    commentAfter,
    sourceCode,
    range,
  })
  fixes.push(fixer.insertTextAfter(nodeToInsertAfter, commentText))

  return fixes
}

function computeNodeToInsertAfter({
  tokenValueToIgnoreBefore,
  sourceCode,
  node,
}: {
  tokenValueToIgnoreBefore: undefined | string
  node: TSESTree.Token | TSESTree.Node
  sourceCode: TSESLint.SourceCode
}): TSESTree.Token | TSESTree.Node {
  let tokenAfterNode = sourceCode.getTokenAfter(node)

  if (tokenAfterNode?.type !== 'Punctuator') {
    return node
  }
  if (!isRelevantPunctuator(tokenAfterNode)) {
    return node
  }
  if (tokenAfterNode.loc.end.line !== node.loc.end.line) {
    return node
  }

  return tokenAfterNode

  function isRelevantPunctuator(
    punctuatorToken: TSESTree.PunctuatorToken,
  ): boolean {
    switch (punctuatorToken.value) {
      case tokenValueToIgnoreBefore:
      case ',':
      case ';':
      case ':':
        return true
      default:
        return false
    }
  }
}

function computeCommentTextToInsertAfter({
  nodeToInsertAfter,
  commentAfter,
  sourceCode,
  range,
}: {
  nodeToInsertAfter: TSESTree.Token | TSESTree.Node
  sourceCode: TSESLint.SourceCode
  commentAfter: TSESTree.Comment
  range: TSESTree.Range
}): string {
  let commentText = sourceCode.text.slice(...range)

  if (commentAfter.type !== 'Line') {
    return commentText
  }

  let tokenAfterInsertion = sourceCode.getTokenAfter(nodeToInsertAfter, {
    filter: token => !isSingleLineComment(token),
    includeComments: true,
  })
  if (tokenAfterInsertion?.loc.start.line !== nodeToInsertAfter.loc.end.line) {
    return commentText
  }
  commentText += '\n'

  return commentText
}

/**
 * Retrieves an inline comment that appears after a node on the same line.
 *
 * Searches for a comment token that:
 *
 * - Appears after the given node
 * - Is on the same line as the node's end
 * - Skips over punctuation like commas, semicolons, colons and the separator of
 *   the nodes.
 *
 * This helps identify inline trailing comments that should move with the node
 * during sorting operations.
 *
 * @param node - The node to check for trailing comments.
 * @param source - ESLint source code object.
 * @param tokenValueToIgnoreBefore - Value of the separator of the nodes.
 * @returns The inline comment if found, null otherwise.
 */
function getCommentAfter(
  node: TSESTree.Token | TSESTree.Node,
  source: TSESLint.SourceCode,
  tokenValueToIgnoreBefore: undefined | string,
): TSESTree.Comment | null {
  let token = source.getTokenAfter(node, {
    filter: ({ value, type }) =>
      type !== 'Punctuator' ||
      ![tokenValueToIgnoreBefore, ',', ';', ':'].includes(value),
    includeComments: true,
  })

  if (
    (token?.type === 'Block' || token?.type === 'Line') &&
    node.loc.end.line === token.loc.end.line &&
    !isCommentOfNextNode(token, source, tokenValueToIgnoreBefore)
  ) {
    return token
  }

  return null
}

/**
 * Checks if a comment after the separator of two nodes belongs to the second
 * one, which is the case when that node starts on the same line.
 *
 * @param comment - The comment to check.
 * @param source - ESLint source code object.
 * @param tokenValueToIgnoreBefore - Value of the separator of the nodes.
 * @returns True if the comment belongs to the node after it.
 */
function isCommentOfNextNode(
  comment: TSESTree.Comment,
  source: TSESLint.SourceCode,
  tokenValueToIgnoreBefore: undefined | string,
): boolean {
  return (
    source.getTokenBefore(comment)!.value === tokenValueToIgnoreBefore &&
    source.getTokenAfter(comment)!.loc.start.line === comment.loc.end.line
  )
}

/**
 * Returns what a node ends with when it is moved: its closing parenthesis if it
 * has one, as `getNodeRange` moves parentheses along with their node.
 *
 * @param node - The node to get the end of.
 * @param sourceCode - ESLint source code object.
 * @returns The closing parenthesis, or the node itself.
 */
function getNodeEnd(
  node: TSESTree.Token | TSESTree.Node,
  sourceCode: TSESLint.SourceCode,
): TSESTree.Token | TSESTree.Node {
  return getEnclosingParentheses({ sourceCode, node })?.closing ?? node
}

/**
 * Checks if a token is a comment on one line. Unlike a multiline comment, it is
 * moved together with its node.
 *
 * @param token - The token or comment to check.
 * @returns True if the token is a single-line comment.
 */
function isSingleLineComment({ type, loc }: TSESTree.Token): boolean {
  return (
    (type === 'Block' || type === 'Line') && loc.start.line === loc.end.line
  )
}
