import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { MessageId, Selector, Modifier, Options } from './types'
import type { SortingNode } from '../../types/sorting-node'

import {
  MISSED_SPACING_ERROR_ID,
  EXTRA_SPACING_ERROR_ID,
  GROUP_ORDER_ERROR_ID,
  ORDER_ERROR_ID,
  allSelectors,
  allModifiers,
} from './types'
import { defaultComparatorByOptionsComputer } from '../../utils/compare/default-comparator-by-options-computer'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { reportAllErrorsForGroups } from '../../utils/report-all-errors-for-groups'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { resolveSortingOptions } from '../../utils/resolve-sorting-options'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { canReportErrors } from '../../utils/can-report-errors'
import { GroupMatcher } from '../../utils/group-matcher'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

export let defaultOptions: Required<Options[number]> = {
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  specialCharacters: 'keep',
  partitionByComment: false,
  partitionByNewLine: false,
  newlinesBetween: 'ignore',
  useConfigurationIf: {},
  type: 'alphabetical',
  ignoreCase: true,
  customGroups: [],
  locales: 'en-US',
  alphabet: '',
  order: 'asc',
  groups: [],
}

let availableMessageIds = {
  missedSpacingBetweenMembers: MISSED_SPACING_ERROR_ID,
  extraSpacingBetweenMembers: EXTRA_SPACING_ERROR_ID,
  unexpectedGroupOrder: GROUP_ORDER_ERROR_ID,
  unexpectedOrder: ORDER_ERROR_ID,
} as const

/**
 * Sorts the entries passed to a `Map` constructor.
 *
 * @param params - Parameters.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.context - The rule context.
 * @param params.node - Expression that may construct a map.
 */
export function sortPotentialMap({
  matchedAstSelectors,
  context,
  node,
}: {
  context: TSESLint.RuleContext<MessageId, Options>
  matchedAstSelectors: ReadonlySet<string>
  node: TSESTree.NewExpression
}): void {
  if (
    node.callee.type !== AST_NODE_TYPES.Identifier ||
    node.callee.name !== 'Map' ||
    node.arguments.length === 0 ||
    node.arguments[0]?.type !== AST_NODE_TYPES.ArrayExpression
  ) {
    return
  }
  let [{ elements }] = node.arguments
  if (!isSortable(elements)) {
    return
  }

  let { sourceCode, id } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    elements,
    context,
  })

  let options = resolveSortingOptions({
    options: matchedContextOptions,
    defaultOptions,
    allModifiers,
    allSelectors,
    context,
  })

  if (
    !canReportErrors({
      comparatorByOptionsComputer: defaultComparatorByOptionsComputer,
      newlinesBetweenValueGetter: undefined,
      canHaveDependencies: false,
      availableMessageIds,
      options,
    })
  ) {
    return
  }

  let groupMatcher = new GroupMatcher({
    allModifiers,
    allSelectors,
    options,
  })
  let eslintDisabledLines = getEslintDisabledLines({
    ruleName: id,
    sourceCode,
  })
  let optionsByGroupIndexComputer = buildOptionsByGroupIndexComputer(options)

  let parts: TSESTree.Expression[][] = elements.reduce(
    (
      accumulator: TSESTree.Expression[][],
      element: TSESTree.SpreadElement | TSESTree.Expression | null,
    ) => {
      if (element === null || element.type === AST_NODE_TYPES.SpreadElement) {
        accumulator.push([])
      } else {
        accumulator.at(-1)!.push(element)
      }
      return accumulator
    },
    [[]],
  )
  for (let part of parts) {
    let formattedMembers: SortingNode[][] = [[]]
    for (let element of part) {
      let name: string = computeNodeName({
        node: element,
        sourceCode,
      })

      let selectors: Selector[] = []
      let modifiers: Modifier[] = []
      let group = groupMatcher.computeGroup({
        customGroupMatcher: customGroup =>
          doesCustomGroupMatch({
            elementName: name,
            customGroup,
            selectors,
            modifiers,
          }),
        selectors,
        modifiers,
      })

      let sortingNode: Omit<SortingNode, 'partitionId'> = {
        isEslintDisabled: isNodeEslintDisabled(element, eslintDisabledLines),
        size: rangeToDiff(element, sourceCode),
        node: element,
        group,
        name,
      }

      addSortingNodeToGroups({
        sortingNodeGroups: formattedMembers,
        sortingNode,
        sourceCode,
        options,
      })
    }

    for (let nodes of formattedMembers) {
      reportAllErrorsForGroups<MessageId>({
        optionsByGroupIndexComputer,
        sortingNodeGroups: [nodes],
        availableMessageIds,
        options,
        context,
      })
    }
  }
}
