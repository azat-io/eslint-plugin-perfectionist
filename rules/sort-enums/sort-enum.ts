import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type {
  SortEnumsSortingNode,
  MessageId,
  Selector,
  Modifier,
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
import { populateSortingNodeGroupsWithDependencies } from '../../utils/populate-sorting-node-groups-with-dependencies'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { computeDependenciesBySortingNode } from './compute-dependencies-by-sorting-node'
import { buildComparatorByOptionsComputer } from './build-comparator-by-options-computer'
import { reportAllErrorsForGroups } from '../../utils/report-all-errors-for-groups'
import { computeExpressionNumberValue } from './compute-expression-number-value'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { resolveSortingOptions } from '../../utils/resolve-sorting-options'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { getEnumMembers } from '../../utils/get-enum-members'
import { computeDependencies } from './compute-dependencies'
import { GroupMatcher } from '../../utils/group-matcher'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

export let defaultOptions: Required<Options[number]> = {
  useExperimentalDependencyDetection: true,
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  sortByValue: 'ifNumericEnum',
  partitionByComment: false,
  partitionByNewLine: false,
  specialCharacters: 'keep',
  newlinesBetween: 'ignore',
  useConfigurationIf: {},
  type: 'alphabetical',
  ignoreCase: true,
  locales: 'en-US',
  customGroups: [],
  alphabet: '',
  order: 'asc',
  groups: [],
}

export function sortEnum({
  matchedAstSelectors,
  context,
  node,
}: {
  context: Readonly<RuleContext<MessageId, Options>>
  matchedAstSelectors: ReadonlySet<string>
  node: TSESTree.TSEnumDeclaration
}): void {
  let members = getEnumMembers(node)
  if (!isSortable(members) || members.some(({ initializer }) => !initializer)) {
    return
  }

  let matchedContextOptions = computeMatchedContextOptions({
    enumMembers: members,
    matchedAstSelectors,
    context,
  })

  let options = resolveSortingOptions({
    options: matchedContextOptions,
    defaultOptions,
    allModifiers,
    allSelectors,
    context,
  })

  let { sourceCode, id } = context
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

  let sortingNodeGroups: SortEnumsSortingNode[][] = members.reduce(
    (accumulator: SortEnumsSortingNode[][], member) => {
      let name = computeNodeName({ node: member, sourceCode })

      let selectors: Selector[] = []
      let modifiers: Modifier[] = []
      let group = groupMatcher.computeGroup({
        customGroupMatcher: customGroup =>
          doesCustomGroupMatch({
            elementValue: sourceCode.getText(member.initializer),
            elementName: name,
            customGroup,
            selectors,
            modifiers,
          }),
        selectors,
        modifiers,
      })

      let sortingNode: Omit<SortEnumsSortingNode, 'partitionId'> = {
        dependencies:
          options.useExperimentalDependencyDetection ?
            []
          : computeDependencies(member.initializer!, node.id.name),
        value:
          member.initializer?.type === AST_NODE_TYPES.Literal ?
            (member.initializer.value?.toString() ?? null)
          : null,
        isEslintDisabled: isNodeEslintDisabled(member, eslintDisabledLines),
        numericValue: computeExpressionNumberValue(member.initializer!),
        size: rangeToDiff(member, sourceCode),
        dependencyNames: [name],
        node: member,
        group,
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
    let dependenciesBySortingNode = computeDependenciesBySortingNode({
      sortingNodes: sortingNodeGroups.flat(),
      enumName: node.id.name,
      sourceCode,
    })
    sortingNodeGroups = populateSortingNodeGroupsWithDependencies({
      dependenciesBySortingNode,
      sortingNodeGroups,
    })
  }

  let isNumericEnum = sortingNodeGroups
    .flat()
    .every(sortingNode => sortingNode.numericValue !== null)

  reportAllErrorsForGroups<
    MessageId,
    SortEnumsSortingNode,
    Required<Options[number]>
  >({
    availableMessageIds: {
      missedSpacingBetweenMembers: MISSED_SPACING_ERROR_ID,
      unexpectedDependencyOrder: DEPENDENCY_ORDER_ERROR_ID,
      extraSpacingBetweenMembers: EXTRA_SPACING_ERROR_ID,
      unexpectedGroupOrder: GROUP_ORDER_ERROR_ID,
      unexpectedOrder: ORDER_ERROR_ID,
    },
    comparatorByOptionsComputer:
      buildComparatorByOptionsComputer(isNumericEnum),
    optionsByGroupIndexComputer,
    sortByDependencies: true,
    sortingNodeGroups,
    options,
    context,
  })
}
