import type { TSESLint } from '@typescript-eslint/utils'

import type { CommonPartitionOptions } from '../types/common-partition-options'
import type { NewlinesBetweenValueGetter } from './get-newlines-between-errors'
import type { CommonGroupsOptions } from '../types/common-groups-options'
import type { SortingNode } from '../types/sorting-node'

import { makeNewlinesBetweenFixes } from './make-newlines-between-fixes'
import { makeCommentAfterFixes } from './make-comment-after-fixes'
import { makeCommentAboveFixes } from './make-comment-above-fixes'
import { makeOrderFixes } from './make-order-fixes'

/**
 * Parameters for generating all types of fixes during sorting.
 *
 * @template T - Type of sorting node extending the base SortingNode.
 */
export interface MakeFixesParameters<T extends SortingNode> {
  /**
   * Optional configuration for various sorting behaviors.
   */
  options?: Pick<CommonPartitionOptions, 'partitionByComment'> &
    CommonGroupsOptions<string, unknown, unknown>

  /**
   * Optional function to customize newlines between specific nodes.
   */
  newlinesBetweenValueGetter?: NewlinesBetweenValueGetter<T>

  /**
   * Whether to ignore the highest block comment for the first node. Useful for
   * preserving file-level documentation comments.
   */
  ignoreFirstNodeHighestBlockComment?: boolean

  /**
   * Value of the token that precedes each node. Comments above this token move
   * with the node that follows it.
   */
  tokenValueToIgnoreBefore?: string

  /**
   * ESLint source code object for accessing comments and tokens.
   */
  sourceCode: TSESLint.SourceCode

  /**
   * Whether any comment-above configuration is missing its comment.
   */
  hasCommentAboveMissing: boolean

  /**
   * ESLint fixer object for creating fix operations.
   */
  fixer: TSESLint.RuleFixer

  /**
   * Array of nodes in their sorted order.
   */
  sortedNodes: T[]

  /**
   * Array of nodes in their original order.
   */
  nodes: T[]
}

/**
 * Orchestrates the generation of all necessary fixes for sorting operations.
 *
 * Coordinates different types of fixes in a specific priority order to ensure
 * proper code transformation:
 *
 * 1. Order fixes - Reorders the nodes themselves
 * 2. Comment-after fixes - Handles inline trailing comments (if needed)
 * 3. Newlines fixes - Adjusts spacing between groups (if configured)
 * 4. Comment-above fixes - Adds/removes separator comments (if only these are
 *    needed).
 *
 * The function returns early when higher-priority fixes are found, as applying
 * multiple fix types simultaneously could cause conflicts. This ensures that
 * each auto-fix operation focuses on one type of change at a time.
 *
 * Notes:
 *
 * - Order fixes replace node ranges; comment-after/newlines operate on
 *   inter-node ranges. They are designed not to overlap, but if ESLint discards
 *   overlapping replacements, a subsequent lint pass will apply the remaining
 *   fixes.
 * - Comment-above fixes are not combined with other fix types to avoid noisy
 *   changes; they are applied only when nothing else is pending.
 *
 * @example
 *
 * ```ts
 * // Configuration with groups and newlines
 * const fixes = makeFixes({
 *   nodes: originalNodes,
 *   sortedNodes: sortedNodes,
 *   options: {
 *     groups: ['imports', 'types', 'functions'],
 *     newlinesBetween: 1,
 *   },
 *   sourceCode,
 *   fixer,
 *   hasCommentAboveMissing: false,
 * })
 * // Returns order fixes if nodes need reordering
 * // Otherwise returns newlines fixes if spacing needs adjustment
 * // Otherwise returns empty array
 * ```
 *
 * @template T - Type of sorting node.
 * @param params - Parameters for generating fixes.
 * @returns Array of ESLint fix operations to apply, prioritized by type.
 */
export function makeFixes<T extends SortingNode>({
  ignoreFirstNodeHighestBlockComment,
  newlinesBetweenValueGetter,
  tokenValueToIgnoreBefore,
  hasCommentAboveMissing,
  sortedNodes,
  sourceCode,
  options,
  fixer,
  nodes,
}: MakeFixesParameters<T>): TSESLint.RuleFix[] {
  let orderFixes = makeOrderFixes({
    ignoreFirstNodeHighestBlockComment,
    tokenValueToIgnoreBefore,
    sortedNodes,
    sourceCode,
    options,
    nodes,
    fixer,
  })

  let commentAfterFixes = makeCommentAfterFixes({
    tokenValueToIgnoreBefore,
    sortedNodes,
    sourceCode,
    nodes,
    fixer,
  })
  if (commentAfterFixes.length > 0) {
    return [...orderFixes, ...commentAfterFixes]
  }

  if (options?.groups) {
    let newlinesFixes = makeNewlinesBetweenFixes({
      options: {
        ...options,
        newlinesBetween: options.newlinesBetween,
        groups: options.groups,
      },
      newlinesBetweenValueGetter,
      tokenValueToIgnoreBefore,
      sortedNodes,
      sourceCode,
      fixer,
      nodes,
    })

    if (tokenValueToIgnoreBefore) {
      newlinesFixes = removeNewlinesFixesOverlappingOrderFixes({
        newlinesFixes,
        orderFixes,
      })
    }

    if (newlinesFixes.length > 0) {
      return [...orderFixes, ...newlinesFixes]
    }
  }

  if (orderFixes.length > 0) {
    return orderFixes
  }

  if (!hasCommentAboveMissing || !options?.groups) {
    return []
  }

  return makeCommentAboveFixes({
    options: {
      ...options,
      groups: options.groups,
    },
    sortedNodes,
    sourceCode,
    fixer,
  })
}

function removeNewlinesFixesOverlappingOrderFixes({
  newlinesFixes,
  orderFixes,
}: {
  newlinesFixes: TSESLint.RuleFix[]
  orderFixes: TSESLint.RuleFix[]
}): TSESLint.RuleFix[] {
  let orderIndex = 0

  return newlinesFixes.filter(newlinesFix => {
    let [start, end] = newlinesFix.range
    let orderFix = orderFixes[orderIndex]

    while (orderFix && orderFix.range[1] <= start) {
      orderIndex++
      orderFix = orderFixes[orderIndex]
    }

    return !orderFix || end <= orderFix.range[0]
  })
}
