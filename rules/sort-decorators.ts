import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type {
  SortDecoratorsSortingNode,
  AdditionalSortOptions,
  Selector,
  Modifier,
  Options,
} from './sort-decorators/types'
import type { OptionsByGroupIndexComputer } from '../utils/sort-nodes-by-groups'
import type { GroupMatcher } from '../utils/group-matcher'

import {
  partitionByCommentJsonSchema,
  partitionByNewlineJsonSchema,
} from '../utils/json-schemas/common-partition-json-schemas'
import {
  MISSED_SPACING_ERROR,
  EXTRA_SPACING_ERROR,
  GROUP_ORDER_ERROR,
  ORDER_ERROR,
} from '../utils/report-errors'
import { buildCommonGroupsJsonSchemas } from '../utils/json-schemas/build-common-groups-json-schemas'
import { buildCommonJsonSchemas } from '../utils/json-schemas/build-common-json-schemas'
import { reportAllErrorsForGroups } from '../utils/report-all-errors-for-groups'
import { addSortingNodeToGroups } from '../utils/add-sorting-node-to-groups'
import { prepareSortingContext } from '../utils/prepare-sorting-context'
import { isNodeEslintDisabled } from '../utils/is-node-eslint-disabled'
import { doesCustomGroupMatch } from '../utils/does-custom-group-match'
import { allModifiers, allSelectors } from './sort-decorators/types'
import { getNodeDecorators } from '../utils/get-node-decorators'
import { getDecoratorName } from '../utils/get-decorator-name'
import { createEslintRule } from '../utils/create-eslint-rule'
import { rangeToDiff } from '../utils/range-to-diff'
import { isSortable } from '../utils/is-sortable'

const ORDER_ERROR_ID = 'unexpectedDecoratorsOrder'
const GROUP_ORDER_ERROR_ID = 'unexpectedDecoratorsGroupOrder'
const EXTRA_SPACING_ERROR_ID = 'extraSpacingBetweenDecorators'
const MISSED_SPACING_ERROR_ID = 'missedSpacingBetweenDecorators'

type MessageId =
  | typeof MISSED_SPACING_ERROR_ID
  | typeof EXTRA_SPACING_ERROR_ID
  | typeof GROUP_ORDER_ERROR_ID
  | typeof ORDER_ERROR_ID

let defaultOptions: Required<Options[number]> = {
  fallbackSort: { type: 'unsorted' },
  newlinesInside: 'newlinesBetween',
  specialCharacters: 'keep',
  partitionByComment: false,
  partitionByNewLine: false,
  newlinesBetween: 'ignore',
  sortOnProperties: true,
  sortOnParameters: true,
  sortOnAccessors: true,
  type: 'alphabetical',
  sortOnClasses: true,
  sortOnMethods: true,
  ignoreCase: true,
  customGroups: [],
  locales: 'en-US',
  alphabet: '',
  order: 'asc',
  groups: [],
}

export default createEslintRule<Options, MessageId>({
  create: context => {
    let {
      optionsByGroupIndexComputer,
      eslintDisabledLines,
      groupMatcher,
      options,
    } = prepareSortingContext({
      options: context.options.at(0),
      defaultOptions,
      allModifiers,
      allSelectors,
      context,
    })

    let sharedParameters = {
      optionsByGroupIndexComputer,
      eslintDisabledLines,
      groupMatcher,
      context,
      options,
    }

    return {
      Decorator: decorator => {
        if (!options.sortOnParameters) {
          return
        }
        if (
          'decorators' in decorator.parent &&
          decorator.parent.type === AST_NODE_TYPES.Identifier &&
          decorator.parent.parent.type === AST_NODE_TYPES.FunctionExpression
        ) {
          let { decorators } = decorator.parent
          if (decorator !== decorators[0]) {
            return
          }
          sortDecorators({ ...sharedParameters, decorators })
        }
      },
      PropertyDefinition: propertyDefinition => {
        if (options.sortOnProperties) {
          sortDecorators({
            ...sharedParameters,
            decorators: getNodeDecorators(propertyDefinition),
          })
        }
      },
      AccessorProperty: accessorDefinition => {
        if (options.sortOnAccessors) {
          sortDecorators({
            ...sharedParameters,
            decorators: getNodeDecorators(accessorDefinition),
          })
        }
      },
      MethodDefinition: methodDefinition => {
        if (options.sortOnMethods) {
          sortDecorators({
            ...sharedParameters,
            decorators: getNodeDecorators(methodDefinition),
          })
        }
      },
      ClassDeclaration: declaration => {
        if (options.sortOnClasses) {
          sortDecorators({
            ...sharedParameters,
            decorators: getNodeDecorators(declaration),
          })
        }
      },
    }
  },
  meta: {
    schema: {
      items: {
        properties: {
          ...buildCommonJsonSchemas(),
          ...buildCommonGroupsJsonSchemas(),
          sortOnParameters: {
            description:
              'Controls whether sorting should be enabled for method parameter decorators.',
            type: 'boolean',
          },
          sortOnProperties: {
            description:
              'Controls whether sorting should be enabled for class property decorators.',
            type: 'boolean',
          },
          sortOnAccessors: {
            description:
              'Controls whether sorting should be enabled for class accessor decorators.',
            type: 'boolean',
          },
          sortOnMethods: {
            description:
              'Controls whether sorting should be enabled for class method decorators.',
            type: 'boolean',
          },
          sortOnClasses: {
            description:
              'Controls whether sorting should be enabled for class decorators.',
            type: 'boolean',
          },
          partitionByComment: partitionByCommentJsonSchema,
          partitionByNewLine: partitionByNewlineJsonSchema,
        },
        additionalProperties: false,
        type: 'object',
      },
      uniqueItems: true,
      type: 'array',
    },
    messages: {
      [MISSED_SPACING_ERROR_ID]: MISSED_SPACING_ERROR,
      [EXTRA_SPACING_ERROR_ID]: EXTRA_SPACING_ERROR,
      [GROUP_ORDER_ERROR_ID]: GROUP_ORDER_ERROR,
      [ORDER_ERROR_ID]: ORDER_ERROR,
    },
    docs: {
      url: 'https://perfectionist.dev/rules/sort-decorators',
      description: 'Enforce sorted decorators.',
      recommended: true,
    },
    type: 'suggestion',
    fixable: 'code',
  },
  defaultOptions: [defaultOptions],
  name: 'sort-decorators',
})

/**
 * Sorts decorators attached to a class, method, or property.
 *
 * Processes the decorators, groups them according to options, and reports any
 * ordering errors found. Handles partitioning by comments and newlines.
 *
 * @param params - Parameters object.
 * @param params.optionsByGroupIndexComputer - Per-group options computer.
 * @param params.eslintDisabledLines - Lines where the rule is disabled.
 * @param params.groupMatcher - Computes the group of each decorator.
 * @param params.decorators - Array of decorator nodes to sort.
 * @param params.options - The sorting options for decorators.
 * @param params.context - The ESLint rule context.
 */
function sortDecorators({
  optionsByGroupIndexComputer,
  eslintDisabledLines,
  groupMatcher,
  decorators,
  options,
  context,
}: {
  optionsByGroupIndexComputer: OptionsByGroupIndexComputer<
    Required<Options[number]>
  >
  groupMatcher: GroupMatcher<AdditionalSortOptions, Selector, Modifier>
  context: Readonly<RuleContext<MessageId, Options>>
  eslintDisabledLines: ReadonlySet<number>
  options: Required<Options[number]>
  decorators: TSESTree.Decorator[]
}): void {
  if (!isSortable(decorators)) {
    return
  }
  let { sourceCode } = context

  let formattedMembers: SortDecoratorsSortingNode[][] = decorators.reduce(
    (accumulator: SortDecoratorsSortingNode[][], decorator) => {
      let name = getDecoratorName({
        sourceCode,
        decorator,
      })

      let group = groupMatcher.computeGroup({
        customGroupMatcher: customGroup =>
          doesCustomGroupMatch({
            elementName: name,
            modifiers: [],
            selectors: [],
            customGroup,
          }),
        selectors: [],
        modifiers: [],
      })

      let sortingNode: Omit<SortDecoratorsSortingNode, 'partitionId'> = {
        isEslintDisabled: isNodeEslintDisabled(decorator, eslintDisabledLines),
        size: rangeToDiff(decorator, sourceCode),
        node: decorator,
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

  reportAllErrorsForGroups<MessageId, SortDecoratorsSortingNode>({
    availableMessageIds: {
      missedSpacingBetweenMembers: MISSED_SPACING_ERROR_ID,
      extraSpacingBetweenMembers: EXTRA_SPACING_ERROR_ID,
      unexpectedGroupOrder: GROUP_ORDER_ERROR_ID,
      unexpectedOrder: ORDER_ERROR_ID,
    },
    ignoreFirstNodeHighestBlockComment: true,
    sortingNodeGroups: formattedMembers,
    optionsByGroupIndexComputer,
    options,
    context,
  })
}
