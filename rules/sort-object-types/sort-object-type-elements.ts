import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { ObjectTypeParent } from './object-type-parent-types'
import type { SortObjectTypesSortingNode } from './node-types'

import { nameOrValueComparatorByOptionsComputer } from '../../utils/compare/name-or-value-comparator-by-options-computer'
import {
  type Modifier,
  type Selector,
  allModifiers,
  allSelectors,
  type Options,
} from './types'
import { buildOptionsByGroupIndexComputer } from '../../utils/build-options-by-group-index-computer'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { getEslintDisabledLines } from '../../utils/get-eslint-disabled-lines'
import { resolveSortingOptions } from '../../utils/resolve-sorting-options'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'
import { commonJsonSchemas, defaultOptions } from '../sort-object-types'
import { isNodeOnSingleLine } from '../../utils/is-node-on-single-line'
import { sortNodesByGroups } from '../../utils/sort-nodes-by-groups'
import { reportAllErrors } from '../../utils/report-all-errors'
import { canReportErrors } from '../../utils/can-report-errors'
import { isNodeFunctionType } from './is-node-function-type'
import { GroupMatcher } from '../../utils/group-matcher'
import { isMemberOptional } from './is-member-optional'
import { rangeToDiff } from '../../utils/range-to-diff'
import { computeNodeName } from './compute-node-name'
import { isSortable } from '../../utils/is-sortable'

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

  let { sourceCode, id } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    parentNodes,
    sourceCode,
    elements,
    context,
  })
  let options = resolveSortingOptions({
    options: matchedContextOptions,
    commonJsonSchemas,
    defaultOptions,
    allModifiers,
    allSelectors,
    context,
  })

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

    addSortingNodeToGroups({
      sortingNodeGroups: formattedMembers,
      sortingNode,
      sourceCode,
      options,
    })
  }

  let nodes = formattedMembers.flat()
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
    return formattedMembers.flatMap(groupedNodes =>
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
        comparatorByOptionsComputer: nameOrValueComparatorByOptionsComputer,
        optionsByGroupIndexComputer,
        ignoreEslintDisabledNodes,
        groups: options.groups,
        nodes: groupedNodes,
      }),
    )
  }
}
