import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'
import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { MessageId, Modifier, Selector, Options } from './types'
import type { SortObjectsSortingNode } from './node-types'

import {
  DEPENDENCY_ORDER_ERROR_ID,
  MISSED_SPACING_ERROR_ID,
  EXTRA_SPACING_ERROR_ID,
  GROUP_ORDER_ERROR_ID,
  ORDER_ERROR_ID,
  SORT_BY_OPTION,
  allModifiers,
  allSelectors,
} from './types'
import { computeDependenciesOutsideDeferredFunctionsBySortingNode } from '../../utils/compute-dependencies-outside-deferred-functions-by-sorting-node'
import { nameOrValueComparatorByOptionsComputer } from '../../utils/compare/name-or-value-comparator-by-options-computer'
import { buildAssignmentTargetDependenciesComputer } from './build-assignment-target-dependencies-computer'
import { computePropertyOrVariableDeclaratorName } from './compute-property-or-variable-declarator-name'
import { validateNewlinesAndPartitionConfig } from '../../utils/validate-newlines-and-partition-config'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { buildCommonJsonSchemas } from '../../utils/json-schemas/build-common-json-schemas'
import { validateCustomSortConfig } from '../../utils/validate-custom-sort-config'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { sortNodesByDependencies } from '../../utils/sort-nodes-by-dependencies'
import { canHavePropertyDependencies } from './can-have-property-dependencies'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { validateGroupsConfig } from '../../utils/validate-groups-config'
import { isNodeOnSingleLine } from '../../utils/is-node-on-single-line'
import { sortNodesByGroups } from '../../utils/sort-nodes-by-groups'
import { computeDependencyNames } from './compute-dependency-names'
import { reportAllErrors } from '../../utils/report-all-errors'
import { canReportErrors } from '../../utils/can-report-errors'
import { shouldPartition } from '../../utils/should-partition'
import { computeDependencies } from './compute-dependencies'
import { GroupMatcher } from '../../utils/group-matcher'
import { isStyleComponent } from './is-style-component'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeValue } from './compute-node-value'
import { getSettings } from '../../utils/get-settings'
import { isSortable } from '../../utils/is-sortable'
import { complete } from '../../utils/complete'

/**
 * Additional sort options JSON schema, Used by ESLint to validate rule options.
 */
export let additionalSortOptionsJsonSchema: Record<string, JSONSchema4> = {
  sortBy: {
    enum: [...SORT_BY_OPTION],
    type: 'string',
  },
}

/**
 * Common options JSON schemas, used by ESLint to validate rule options and by
 * `complete` to validate settings.
 */
export let commonJsonSchemas: Record<string, JSONSchema4> =
  buildCommonJsonSchemas({
    additionalSortProperties: additionalSortOptionsJsonSchema,
  })

let availableMessageIds = {
  missedSpacingBetweenMembers: MISSED_SPACING_ERROR_ID,
  unexpectedDependencyOrder: DEPENDENCY_ORDER_ERROR_ID,
  extraSpacingBetweenMembers: EXTRA_SPACING_ERROR_ID,
  unexpectedGroupOrder: GROUP_ORDER_ERROR_ID,
  unexpectedOrder: ORDER_ERROR_ID,
} as const

export let defaultOptions: Required<Options[number]> = {
  useExperimentalDependencyDetection: true,
  ignoreCallbackDependenciesPatterns: [],
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  partitionByComputedKey: false,
  partitionByNewLine: false,
  partitionByComment: false,
  newlinesBetween: 'ignore',
  specialCharacters: 'keep',
  styledComponents: true,
  useConfigurationIf: {},
  type: 'alphabetical',
  ignoreCase: true,
  customGroups: [],
  locales: 'en-US',
  sortBy: 'name',
  alphabet: '',
  order: 'asc',
  groups: [],
}

/**
 * Sorts the properties of an object literal or pattern.
 *
 * @param params - Parameters.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.context - The rule context.
 * @param params.node - Object literal or pattern being sorted.
 */
export function sortObject({
  matchedAstSelectors,
  context,
  node,
}: {
  context: Readonly<TSESLint.RuleContext<MessageId, Options>>
  node: TSESTree.ObjectExpression | TSESTree.ObjectPattern
  matchedAstSelectors: ReadonlySet<string>
}): void {
  if (!isSortable(node.properties)) {
    return
  }

  let { sourceCode, id } = context
  let settings = getSettings(context.settings)

  let isDestructuredObject = node.type === AST_NODE_TYPES.ObjectPattern
  let matchedContextOptions = computeMatchedContextOptions({
    isDestructuredObject,
    matchedAstSelectors,
    nodeObject: node,
    sourceCode,
    context,
  })

  let options = complete({
    options: matchedContextOptions,
    defaults: defaultOptions,
    commonJsonSchemas,
    settings,
  })
  validateCustomSortConfig(options)
  validateGroupsConfig({
    selectors: allSelectors,
    modifiers: allModifiers,
    options,
  })
  validateNewlinesAndPartitionConfig(options)

  if (!options.styledComponents && isStyleComponent(node)) {
    return
  }

  let canHaveDependencies = canHavePropertyDependencies(node)
  if (
    !canReportErrors({
      comparatorByOptionsComputer: nameOrValueComparatorByOptionsComputer,
      newlinesBetweenValueGetter: undefined,
      availableMessageIds,
      canHaveDependencies,
      options,
    })
  ) {
    return
  }

  let eslintDisabledLines = getEslintDisabledLines({
    ruleName: id,
    sourceCode,
  })
  let optionsByGroupIndexComputer = buildOptionsByGroupIndexComputer(options)
  let groupMatcher = new GroupMatcher({
    allModifiers,
    allSelectors,
    options,
  })

  let sortingNodeGroups: SortObjectsSortingNode[][] = [[]]
  for (let property of node.properties) {
    if (
      property.type === AST_NODE_TYPES.SpreadElement ||
      property.type === AST_NODE_TYPES.RestElement
    ) {
      sortingNodeGroups.push([])
      continue
    }

    if (
      !isDestructuredObject &&
      options.partitionByComputedKey &&
      property.computed
    ) {
      sortingNodeGroups.push([])
      continue
    }

    let lastSortingNode = sortingNodeGroups.at(-1)?.at(-1)

    let selectors: Selector[] = []
    let modifiers: Modifier[] = []

    if (
      property.value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
      property.value.type === AST_NODE_TYPES.FunctionExpression
    ) {
      selectors.push('method')
    } else {
      selectors.push('property')
    }

    selectors.push('member')

    if (!isNodeOnSingleLine(property)) {
      modifiers.push('multiline')
    }

    let name = computePropertyOrVariableDeclaratorName({
      node: property,
      sourceCode,
    })
    let dependencyNames = [name]
    if (isDestructuredObject) {
      dependencyNames = [...new Set(computeDependencyNames(property.value))]
    }

    let value = computeNodeValue({
      isDestructuredObject,
      sourceCode,
      property,
    })

    let group = groupMatcher.computeGroup({
      customGroupMatcher: customGroup =>
        doesCustomGroupMatch({
          elementValue: value,
          elementName: name,
          customGroup,
          selectors,
          modifiers,
        }),
      selectors,
      modifiers,
    })

    let sortingNode: Omit<SortObjectsSortingNode, 'partitionId'> = {
      dependencies:
        options.useExperimentalDependencyDetection ?
          []
        : computeDependencies(property),
      isEslintDisabled: isNodeEslintDisabled(property, eslintDisabledLines),
      size: rangeToDiff(property, sourceCode),
      value: value ?? '',
      dependencyNames,
      node: property,
      group,
      name,
    }

    if (
      shouldPartition({
        lastSortingNode,
        sortingNode,
        sourceCode,
        options,
      })
    ) {
      sortingNodeGroups.push([])
    }

    sortingNodeGroups.at(-1)!.push({
      ...sortingNode,
      partitionId: sortingNodeGroups.length,
    })
  }

  if (canHaveDependencies && options.useExperimentalDependencyDetection) {
    let dependenciesBySortingNode =
      computeDependenciesOutsideDeferredFunctionsBySortingNode({
        additionalIdentifierDependenciesComputer:
          buildAssignmentTargetDependenciesComputer({
            ignoreCallbackDependenciesPatterns:
              options.ignoreCallbackDependenciesPatterns,
            sortingNodes: sortingNodeGroups.flat(),
          }),
        ignoreCallbackDependenciesPatterns:
          options.ignoreCallbackDependenciesPatterns,
        sortingNodes: sortingNodeGroups.flat(),
        sourceCode,
      })
    /**
     * `({ b, c = b, z: b } = object)` assigns `b` twice, so dependencies point
     * to properties instead of variable names.
     */
    sortingNodeGroups = sortingNodeGroups.map(nodes =>
      nodes.map(sortingNode => ({
        ...sortingNode,
        dependencies: (dependenciesBySortingNode.get(sortingNode) ?? []).map(
          computePropertyId,
        ),
        dependencyNames: [computePropertyId(sortingNode)],
      })),
    )
  }
  let sortingNodes = sortingNodeGroups.flat()

  reportAllErrors<MessageId>({
    sortNodesExcludingEslintDisabled,
    availableMessageIds,
    nodes: sortingNodes,
    options,
    context,
  })

  function sortNodesExcludingEslintDisabled(
    ignoreEslintDisabledNodes: boolean,
  ): SortObjectsSortingNode[] {
    let nodesSortedByGroups = sortingNodeGroups.flatMap(nodes =>
      sortNodesByGroups({
        comparatorByOptionsComputer: nameOrValueComparatorByOptionsComputer,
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
}

function computePropertyId({ node }: SortObjectsSortingNode): string {
  return node.range.join('-')
}
