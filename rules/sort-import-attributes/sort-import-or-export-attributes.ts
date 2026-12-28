import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import type { SortImportAttributesSortingNode, Options } from './types'
import type { Selector, Modifier } from './types'

import { reportAllErrorsForGroups } from '../../utils/report-all-errors-for-groups'
import { computeMatchedContextOptions } from './compute-matched-context-options'
import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'
import { prepareSortingContext } from '../../utils/prepare-sorting-context'
import { doesCustomGroupMatch } from '../../utils/does-custom-group-match'
import { isNodeEslintDisabled } from '../../utils/is-node-eslint-disabled'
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

  let { sourceCode } = context

  let matchedContextOptions = computeMatchedContextOptions({
    matchedAstSelectors,
    attributes,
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

  let {
    optionsByGroupIndexComputer,
    eslintDisabledLines,
    groupMatcher,
    options,
  } = sortingContext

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

  reportAllErrorsForGroups<MessageIds, SortImportAttributesSortingNode>({
    sortingNodeGroups: formattedMembers,
    optionsByGroupIndexComputer,
    reportPerGroup: true,
    availableMessageIds,
    options,
    context,
  })
}
