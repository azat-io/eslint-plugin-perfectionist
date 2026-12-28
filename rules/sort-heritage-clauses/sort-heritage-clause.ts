import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { MessageId, Selector, Modifier, Options } from './types'
import type { SortingNode } from '../../types/sorting-node'

import {
  MISSED_SPACING_ERROR_ID,
  EXTRA_SPACING_ERROR_ID,
  GROUP_ORDER_ERROR_ID,
  ORDER_ERROR_ID,
  allModifiers,
  allSelectors,
} from './types'
import { reportAllErrorsForGroups } from '../../utils/report-all-errors-for-groups'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { prepareSortingContext } from '../../utils/prepare-sorting-context'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

export let defaultOptions: Required<Options[number]> = {
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  specialCharacters: 'keep',
  newlinesBetween: 'ignore',
  partitionByNewLine: false,
  partitionByComment: false,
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
 * Sorts the types of an `extends` or `implements` clause.
 *
 * @param params - Parameters.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.context - The rule context.
 * @param params.node - Class or interface declaring the clause.
 */
export function sortHeritageClause({
  matchedAstSelectors,
  context,
  node,
}: {
  node: TSESTree.TSInterfaceDeclaration | TSESTree.ClassDeclaration
  context: TSESLint.RuleContext<MessageId, Options>
  matchedAstSelectors: ReadonlySet<string>
}): void {
  let heritageClauses =
    node.type === AST_NODE_TYPES.TSInterfaceDeclaration ?
      node.extends
    : node.implements

  if (!isSortable(heritageClauses)) {
    return
  }

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    heritageClauses,
    context,
  })

  let sortingContext = prepareSortingContext({
    options: matchedContextOptions,
    availableMessageIds,
    defaultOptions,
    allModifiers,
    allSelectors,
    context,
  })
  if (!sortingContext) {
    return
  }

  let { sourceCode } = context
  let {
    optionsByGroupIndexComputer,
    eslintDisabledLines,
    groupMatcher,
    options,
  } = sortingContext

  let formattedMembers: SortingNode[][] = [[]]
  for (let heritageClause of heritageClauses) {
    let name = computeNodeName(heritageClause.expression)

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
      isEslintDisabled: isNodeEslintDisabled(
        heritageClause,
        eslintDisabledLines,
      ),
      size: rangeToDiff(heritageClause, sourceCode),
      node: heritageClause,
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

  reportAllErrorsForGroups<MessageId>({
    sortingNodeGroups: formattedMembers,
    optionsByGroupIndexComputer,
    reportPerGroup: true,
    availableMessageIds,
    options,
    context,
  })
}
