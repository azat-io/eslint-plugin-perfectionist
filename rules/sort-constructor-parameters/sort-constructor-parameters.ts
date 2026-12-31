import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { SortConstructorParametersSortingNode } from './node-types'
import type { Selector, Options } from './types'

import { computeDependenciesOutsideDeferredFunctionsBySortingNode } from '../../utils/compute-dependencies-outside-deferred-functions-by-sorting-node'
import { populateSortingNodeGroupsWithDependencies } from '../../utils/populate-sorting-node-groups-with-dependencies'
import { defaultComparatorByOptionsComputer } from '../../utils/compare/default-comparator-by-options-computer'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { sortNodesByDependencies } from '../../utils/sort-nodes-by-dependencies'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { resolveSortingOptions } from '../../utils/resolve-sorting-options'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { computeParameterModifiers } from './compute-parameter-modifiers'
import { sortNodesByGroups } from '../../utils/sort-nodes-by-groups'
import { getNodeDecorators } from '../../utils/get-node-decorators'
import { getDecoratorName } from '../../utils/get-decorator-name'
import { reportAllErrors } from '../../utils/report-all-errors'
import { getGroupIndex } from '../../utils/get-group-index'
import { GroupMatcher } from '../../utils/group-matcher'
import { rangeToDiff } from '../../utils/range-to-diff'
import { getSettings } from '../../utils/get-settings'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'
import { allSelectors, allModifiers } from './types'

export function sortConstructorParameters<MessageIds extends string>({
  mustHaveMatchedContextOptions,
  availableMessageIds,
  matchedAstSelectors,
  defaultOptions,
  context,
  node,
}: {
  availableMessageIds: {
    missedSpacingBetweenMembers: MessageIds
    extraSpacingBetweenMembers: MessageIds
    unexpectedDependencyOrder: MessageIds
    unexpectedGroupOrder: MessageIds
    unexpectedOrder: MessageIds
  }
  context: Readonly<RuleContext<MessageIds, Options>>
  defaultOptions: Required<Options[number]>
  matchedAstSelectors: ReadonlySet<string>
  mustHaveMatchedContextOptions: boolean
  node: TSESTree.MethodDefinition
}): void {
  let { params } = node.value

  if (!isSortable(params)) {
    return
  }

  let { sourceCode, id } = context
  let settings = getSettings(context.settings)

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    context,
    params,
  })

  if (mustHaveMatchedContextOptions && !matchedContextOptions) {
    return
  }

  let options = resolveSortingOptions({
    options: matchedContextOptions,
    defaultOptions,
    allModifiers,
    allSelectors,
    settings,
    context,
  })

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

  let hasReachedOptionalParameters = false
  let sortingNodeGroups: SortConstructorParametersSortingNode[][] =
    params.reduce(
      (
        accumulator: SortConstructorParametersSortingNode[][],
        parameter: TSESTree.Parameter,
      ) => {
        if (parameter.type === AST_NODE_TYPES.RestElement) {
          accumulator.push([])
          return accumulator
        }

        let name = computeNodeName({ node: parameter, sourceCode })
        let selectors: Selector[] = ['parameter']
        let modifiers = computeParameterModifiers(parameter)
        let decoratorNames = getNodeDecorators(parameter).map(decorator =>
          getDecoratorName({ sourceCode, decorator }),
        )
        let group = groupMatcher.computeGroup({
          customGroupMatcher: customGroup =>
            doesCustomGroupMatch({
              elementName: name,
              decoratorNames,
              customGroup,
              selectors,
              modifiers,
            }),
          selectors,
          modifiers,
        })

        let sortingNode: Omit<
          SortConstructorParametersSortingNode,
          'partitionId'
        > = {
          isEslintDisabled: isNodeEslintDisabled(
            parameter,
            eslintDisabledLines,
          ),
          size: rangeToDiff(parameter, sourceCode),
          dependencyNames: [name],
          dependencies: [],
          node: parameter,
          group,
          name,
        }

        /*
         * Optional parameters must follow required ones.
         */
        let isOptional = (
          parameter.type === AST_NODE_TYPES.TSParameterProperty ?
            parameter.parameter
          : parameter).optional
        let isFirstOptionalParameter =
          !hasReachedOptionalParameters && isOptional
        if (isFirstOptionalParameter) {
          hasReachedOptionalParameters = true
          accumulator.push([])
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

  let dependenciesBySortingNode =
    computeDependenciesOutsideDeferredFunctionsBySortingNode({
      ignoreCallbackDependenciesPatterns: [],
      sortingNodes: sortingNodeGroups.flat(),
      sourceCode,
    })
  sortingNodeGroups = populateSortingNodeGroupsWithDependencies({
    dependenciesBySortingNode,
    sortingNodeGroups,
  })

  function sortNodesExcludingEslintDisabled(
    ignoreEslintDisabledNodes: boolean,
  ): SortConstructorParametersSortingNode[] {
    let nodesSortedByGroups = sortingNodeGroups.flatMap(nodes =>
      sortNodesByGroups({
        isNodeIgnored: sortingNode =>
          getGroupIndex(options.groups, sortingNode) === options.groups.length,
        comparatorByOptionsComputer: defaultComparatorByOptionsComputer,
        optionsByGroupIndexComputer,
        ignoreEslintDisabledNodes,
        groups: options.groups,
        nodes,
      }),
    )

    return sortNodesByDependencies(nodesSortedByGroups, {
      ignoreEslintDisabledNodes,
    })
  }

  let sortingNodes = sortingNodeGroups.flat()

  reportAllErrors<MessageIds>({
    sortNodesExcludingEslintDisabled,
    availableMessageIds,
    nodes: sortingNodes,
    options,
    context,
  })
}
