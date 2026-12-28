import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import type {
  SortVariableDeclarationsSortingNode,
  MessageId,
  Selector,
  Options,
} from './types'

import {
  DEPENDENCY_ORDER_ERROR_ID,
  MISSED_SPACING_ERROR_ID,
  EXTRA_SPACING_ERROR_ID,
  GROUP_ORDER_ERROR_ID,
  ORDER_ERROR_ID,
  allSelectors,
  allModifiers,
} from './types'
import { computeDependenciesOutsideDeferredFunctionsBySortingNode } from '../../utils/compute-dependencies-outside-deferred-functions-by-sorting-node'
import { populateSortingNodeGroupsWithDependencies } from '../../utils/populate-sorting-node-groups-with-dependencies'
import { reportAllErrorsForGroups } from '../../utils/report-all-errors-for-groups'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { prepareSortingContext } from '../../utils/prepare-sorting-context'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { computeDependencies } from './compute-dependencies'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

export let defaultOptions: Required<Options[number]> = {
  useExperimentalDependencyDetection: true,
  ignoreCallbackDependenciesPatterns: [],
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  specialCharacters: 'keep',
  partitionByNewLine: false,
  partitionByComment: false,
  newlinesBetween: 'ignore',
  useConfigurationIf: {},
  type: 'alphabetical',
  customGroups: [],
  ignoreCase: true,
  locales: 'en-US',
  alphabet: '',
  order: 'asc',
  groups: [],
}

export function sortVariableDeclaration({
  matchedAstSelectors,
  context,
  node,
}: {
  context: TSESLint.RuleContext<MessageId, Options>
  matchedAstSelectors: ReadonlySet<string>
  node: TSESTree.VariableDeclaration
}): void {
  if (!isSortable(node.declarations)) {
    return
  }

  let { sourceCode } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    sourceCode,
    context,
    node,
  })

  let {
    optionsByGroupIndexComputer,
    eslintDisabledLines,
    groupMatcher,
    options,
  } = prepareSortingContext({
    options: matchedContextOptions,
    defaultOptions,
    allModifiers,
    allSelectors,
    context,
  })

  let sortingNodeGroups = node.declarations.reduce(
    (accumulator: SortVariableDeclarationsSortingNode[][], declaration) => {
      let name = computeNodeName({
        node: declaration,
        sourceCode,
      })

      let selector: Selector =
        declaration.init ? 'initialized' : 'uninitialized'
      let selectors: Selector[] = [selector]

      let sortingNode: Omit<
        SortVariableDeclarationsSortingNode,
        'partitionId'
      > = {
        group: groupMatcher.computeGroup({
          customGroupMatcher: customGroup =>
            doesCustomGroupMatch({
              elementName: name,
              modifiers: [],
              customGroup,
              selectors,
            }),
          modifiers: [],
          selectors,
        }),
        dependencies:
          options.useExperimentalDependencyDetection ?
            []
          : computeDependencies(declaration),
        isEslintDisabled: isNodeEslintDisabled(
          declaration,
          eslintDisabledLines,
        ),
        size: rangeToDiff(declaration, sourceCode),
        dependencyNames: [name],
        node: declaration,
        name,
      }

      addSortingNodeToGroups({
        sortingNodeGroups: accumulator,
        sortingNode,
        sourceCode,
        options,
      })

      return accumulator
    },
    [[]],
  )

  if (options.useExperimentalDependencyDetection) {
    let dependenciesBySortingNode =
      computeDependenciesOutsideDeferredFunctionsBySortingNode({
        ignoreCallbackDependenciesPatterns:
          options.ignoreCallbackDependenciesPatterns,
        sortingNodes: sortingNodeGroups.flat(),
        sourceCode,
      })
    sortingNodeGroups = populateSortingNodeGroupsWithDependencies({
      dependenciesBySortingNode,
      sortingNodeGroups,
    })
  }

  reportAllErrorsForGroups<MessageId, SortVariableDeclarationsSortingNode>({
    availableMessageIds: {
      missedSpacingBetweenMembers: MISSED_SPACING_ERROR_ID,
      unexpectedDependencyOrder: DEPENDENCY_ORDER_ERROR_ID,
      extraSpacingBetweenMembers: EXTRA_SPACING_ERROR_ID,
      unexpectedGroupOrder: GROUP_ORDER_ERROR_ID,
      unexpectedOrder: ORDER_ERROR_ID,
    },
    optionsByGroupIndexComputer,
    sortByDependencies: true,
    sortingNodeGroups,
    options,
    context,
  })
}
