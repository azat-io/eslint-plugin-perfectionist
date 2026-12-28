import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type {
  SortNamedImportsSortingNode,
  MessageId,
  Modifier,
  Selector,
  Options,
} from './types'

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
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { computeImportKindModifier } from './compute-import-kind-modifier'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

export let defaultOptions: Required<Options[number]> = {
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  specialCharacters: 'keep',
  partitionByNewLine: false,
  partitionByComment: false,
  newlinesBetween: 'ignore',
  useConfigurationIf: {},
  type: 'alphabetical',
  ignoreAlias: false,
  customGroups: [],
  ignoreCase: true,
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
 * Sorts the specifiers of a named import.
 *
 * @param params - Parameters.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.context - The rule context.
 * @param params.node - Import declaration whose specifiers are sorted.
 */
export function sortNamedImport({
  matchedAstSelectors,
  context,
  node,
}: {
  context: TSESLint.RuleContext<MessageId, Options>
  matchedAstSelectors: ReadonlySet<string>
  node: TSESTree.ImportDeclaration
}): void {
  let specifiers = node.specifiers.filter(
    importClause => importClause.type === AST_NODE_TYPES.ImportSpecifier,
  )

  if (!isSortable(specifiers)) {
    return
  }

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    context,
    node,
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

  let formattedMembers: SortNamedImportsSortingNode[][] = [[]]
  for (let specifier of specifiers) {
    let name = computeNodeName(specifier, options.ignoreAlias)

    let selectors: Selector[] = ['import']
    let modifiers: Modifier[] = [computeImportKindModifier(specifier)]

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

    let sortingNode: Omit<SortNamedImportsSortingNode, 'partitionId'> = {
      isEslintDisabled: isNodeEslintDisabled(specifier, eslintDisabledLines),
      size: rangeToDiff(specifier, sourceCode),
      node: specifier,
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

  reportAllErrorsForGroups<MessageId, SortNamedImportsSortingNode>({
    sortingNodeGroups: formattedMembers,
    optionsByGroupIndexComputer,
    availableMessageIds,
    options,
    context,
  })
}
