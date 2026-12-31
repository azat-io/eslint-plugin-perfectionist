import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import type { SortImportAttributesSortingNode } from './node-types'
import type { Selector, Modifier } from './types'
import type { Options } from './types'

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
import { allSelectors, allModifiers } from './types'
import { isSortable } from '../../utils/is-sortable'

/**
 * Sorts the attributes of an import or export declaration.
 *
 * @param params - Parameters.
 * @param params.matchedAstSelectors - The AST selectors the node matched.
 * @param params.availableMessageIds - The message IDs to report with.
 * @param params.defaultOptions - The rule default options.
 * @param params.context - The rule context.
 * @param params.node - Declaration whose attributes are sorted.
 */
export function sortImportOrExportAttributes<MessageIds extends string>({
  matchedAstSelectors,
  availableMessageIds,
  defaultOptions,
  context,
  node,
}: {
  availableMessageIds: {
    missedSpacingBetweenMembers: MessageIds
    extraSpacingBetweenMembers: MessageIds
    unexpectedGroupOrder: MessageIds
    unexpectedOrder: MessageIds
  }
  node: TSESTree.ExportNamedDeclaration | TSESTree.ImportDeclaration
  context: TSESLint.RuleContext<MessageIds, Options>
  defaultOptions: Required<Options[number]>
  matchedAstSelectors: ReadonlySet<string>
}): void {
  let attributes: TSESTree.ImportAttribute[] | undefined = node.attributes
  if (!isSortable(attributes)) {
    return
  }

  let { sourceCode, id } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    attributes,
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

  let formattedMembers: SortImportAttributesSortingNode[][] = [[]]
  for (let attribute of attributes) {
    let name = computeNodeName(attribute)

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

    let sortingNode: Omit<SortImportAttributesSortingNode, 'partitionId'> = {
      isEslintDisabled: isNodeEslintDisabled(attribute, eslintDisabledLines),
      size: rangeToDiff(attribute, sourceCode),
      node: attribute,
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
    reportAllErrorsForGroups<MessageIds>({
      optionsByGroupIndexComputer,
      sortingNodeGroups: [nodes],
      availableMessageIds,
      options,
      context,
    })
  }
}
