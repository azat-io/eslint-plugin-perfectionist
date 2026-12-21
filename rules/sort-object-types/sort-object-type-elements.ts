import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import {
  type SortObjectTypesSortingNode,
  type ObjectTypeParent,
  commonJsonSchemas,
  type Modifier,
  type Selector,
  allModifiers,
  allSelectors,
  type Options,
} from './types'
import { populateSortingNodeGroupsWithOverloadSignature } from '../../utils/overload-signature/populate-sorting-node-groups-with-overload-signature'
import { computePinnedOverloadSignatureSortingNodes } from '../../utils/overload-signature/compute-pinned-overload-signature-sorting-nodes'
import { nameOrValueComparatorByOptionsComputer } from '../../utils/compare/name-or-value-comparator-by-options-computer'
import { validateNewlinesAndPartitionConfig } from '../../utils/validate-newlines-and-partition-config'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { computeOverloadSignatureGroups } from './compute-overload-signature-groups'
import { validateCustomSortConfig } from '../../utils/validate-custom-sort-config'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { validateGroupsConfig } from '../../utils/validate-groups-config'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'
import { isNodeOnSingleLine } from '../../utils/is-node-on-single-line'
import { sortNodesByGroups } from '../../utils/sort-nodes-by-groups'
import { reportAllErrors } from '../../utils/report-all-errors'
import { canReportErrors } from '../../utils/can-report-errors'
import { shouldPartition } from '../../utils/should-partition'
import { isNodeFunctionType } from './is-node-function-type'
import { GroupMatcher } from '../../utils/group-matcher'
import { isMemberOptional } from './is-member-optional'
import { rangeToDiff } from '../../utils/range-to-diff'
import { getSettings } from '../../utils/get-settings'
import { computeNodeName } from './compute-node-name'
import { defaultOptions } from '../sort-object-types'
import { isSortable } from '../../utils/is-sortable'
import { complete } from '../../utils/complete'

/**
 * Sorts the members of an object type or interface.
 *
 * @param params - Parameters.
 * @param params.availableMessageIds - The message IDs to report with.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.parentNodes - Declarations that conditions can match against.
 * @param params.elements - Members to sort.
 * @param params.context - The rule context.
 */
export function sortObjectTypeElements<MessageIds extends string>({
  availableMessageIds,
  matchedAstSelectors,
  parentNodes,
  elements,
  context,
}: {
  availableMessageIds: {
    missedSpacingBetweenMembers: MessageIds
    extraSpacingBetweenMembers: MessageIds
    unexpectedGroupOrder: MessageIds
    unexpectedOrder: MessageIds
  }
  context: RuleContext<MessageIds, Options>
  matchedAstSelectors: ReadonlySet<string>
  elements: TSESTree.TypeElement[]
  parentNodes: ObjectTypeParent[]
}): void {
  if (!isSortable(elements)) {
    return
  }

  let settings = getSettings(context.settings)
  let { sourceCode, id } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    parentNodes,
    sourceCode,
    elements,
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

  if (
    !canReportErrors({
      comparatorByOptionsComputer: nameOrValueComparatorByOptionsComputer,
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

  let formattedMembers: SortObjectTypesSortingNode[][] = [[]]
  for (let typeElement of elements) {
    if (
      typeElement.type === AST_NODE_TYPES.TSCallSignatureDeclaration ||
      typeElement.type === AST_NODE_TYPES.TSConstructSignatureDeclaration
    ) {
      formattedMembers.push([])
      continue
    }

    let lastGroup = formattedMembers.at(-1)
    let lastSortingNode = lastGroup?.at(-1)

    let selectors: Selector[] = []
    let modifiers: Modifier[] = []

    if (typeElement.type === AST_NODE_TYPES.TSIndexSignature) {
      selectors.push('index-signature')
    }

    if (isNodeFunctionType(typeElement)) {
      selectors.push('method')
    }

    if (!isNodeOnSingleLine(typeElement)) {
      modifiers.push('multiline')
    }

    if (
      (['index-signature', 'method'] as const).every(
        selector => !selectors.includes(selector),
      )
    ) {
      selectors.push('property')
    }

    selectors.push('member')

    if (isMemberOptional(typeElement)) {
      modifiers.push('optional')
    } else {
      modifiers.push('required')
    }

    let name = computeNodeName({ node: typeElement, sourceCode })
    let value: string | null = null
    if (
      typeElement.type === AST_NODE_TYPES.TSPropertySignature &&
      typeElement.typeAnnotation
    ) {
      value = sourceCode.getText(typeElement.typeAnnotation.typeAnnotation)
    }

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

    let sortingNode: Omit<SortObjectTypesSortingNode, 'partitionId'> = {
      isEslintDisabled: isNodeEslintDisabled(typeElement, eslintDisabledLines),
      size: rangeToDiff(typeElement, sourceCode),
      addSafetySemicolonWhenInline: true,
      value: value ?? '',
      node: typeElement,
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
      lastGroup = []
      formattedMembers.push(lastGroup)
    }

    lastGroup?.push({
      ...sortingNode,
      partitionId: formattedMembers.length,
    })
  }

  let overloadSignatureGroups = formattedMembers.flatMap(sortingNodes =>
    computeOverloadSignatureGroups(sortingNodes.map(({ node }) => node)),
  )
  let sortingNodeGroups: SortObjectTypesSortingNode[][] =
    populateSortingNodeGroupsWithOverloadSignature({
      sortingNodeGroups: formattedMembers,
      overloadSignatureGroups,
    })

  let nodes = sortingNodeGroups.flat()
  let pinnedOverloadSignatureNodes = computePinnedOverloadSignatureSortingNodes(
    {
      overloadSignatureGroups,
      sortingNodes: nodes,
    },
  )
  reportAllErrors<MessageIds>({
    sortNodesExcludingEslintDisabled,
    availableMessageIds,
    options,
    context,
    nodes,
  })

  function sortNodesExcludingEslintDisabled(
    ignoreEslintDisabledNodes: boolean,
  ): SortObjectTypesSortingNode[] {
    return sortingNodeGroups.flatMap(groupedNodes =>
      sortNodesByGroups({
        isNodeIgnoredForGroup: ({ groupOptions, node }) => {
          switch (groupOptions.sortBy) {
            case 'value':
              return !node.value
            case 'name':
              return false
            /* v8 ignore next 2 -- @preserve Exhaustive guard. */
            default:
              throw new UnreachableCaseError(groupOptions.sortBy)
          }
        },
        isNodeIgnored: sortingNode =>
          pinnedOverloadSignatureNodes.has(sortingNode),
        comparatorByOptionsComputer: nameOrValueComparatorByOptionsComputer,
        optionsByGroupIndexComputer,
        ignoreEslintDisabledNodes,
        groups: options.groups,
        nodes: groupedNodes,
      }),
    )
  }
}
