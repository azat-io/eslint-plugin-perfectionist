import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'
import type { TSESLint } from '@typescript-eslint/utils'

import type { OptionsByGroupIndexComputer } from './sort-nodes-by-groups'
import type { CommonGroupsOptions } from '../types/common-groups-options'
import type { ResolvableSortingOptions } from './resolve-sorting-options'
import type { CommonOptions, TypeOption } from '../types/common-options'
import type { ReportAllErrorsParameters } from './report-all-errors'
import type { SortingNode } from '../types/sorting-node'

import { defaultComparatorByOptionsComputer } from './compare/default-comparator-by-options-computer'
import { buildOptionsByGroupIndexComputer } from './build-options-by-group-index-computer'
import { getEslintDisabledLines } from './get-eslint-disabled-lines'
import { resolveSortingOptions } from './resolve-sorting-options'
import { canReportErrors } from './can-report-errors'
import { GroupMatcher } from './group-matcher'

interface SortingContext<
  Options extends ResolvableSortingOptions,
  Selector extends string,
  Modifier extends string,
> {
  groupMatcher: GroupMatcher<
    CustomGroupAdditionalOptions<Options>,
    Selector,
    Modifier
  >
  optionsByGroupIndexComputer: OptionsByGroupIndexComputer<Options>
  eslintDisabledLines: ReadonlySet<number>
  options: Options
}

type CustomGroupAdditionalOptions<Options> =
  Options extends (
    CommonGroupsOptions<string, infer AdditionalSortOptions, unknown>
  ) ?
    AdditionalSortOptions
  : never

/**
 * Resolves and validates rule options, optionally short-circuits via
 * `canReportErrors` when `availableMessageIds` is provided, and builds the
 * shared group matcher, ESLint-disabled lines, and per-group options computer.
 *
 * @param parameters - Context preparation parameters.
 * @returns The validated options and shared sorting helpers, or `null` when
 *   `availableMessageIds` is provided and no errors can be reported.
 */
export function prepareSortingContext<
  MessageIds extends string,
  Options extends ResolvableSortingOptions,
  Selector extends string,
  Modifier extends string,
  AvailableMessageIds extends
    | ReportAllErrorsParameters<MessageIds, SortingNode>['availableMessageIds']
    | undefined = undefined,
>(parameters: {
  context: Readonly<TSESLint.RuleContext<MessageIds, unknown[]>>
  commonJsonSchemas?: Record<string, JSONSchema4>
  availableMessageIds?: AvailableMessageIds
  options: Partial<Options> | undefined
  allSelectors: readonly Selector[]
  allModifiers: readonly Modifier[]
  defaultOptions: Options
}): AvailableMessageIds extends undefined ?
  SortingContext<Options, Selector, Modifier>
: SortingContext<Options, Selector, Modifier> | null {
  let options = resolveSortingOptions(parameters)

  if (
    parameters.availableMessageIds &&
    !canReportErrors({
      comparatorByOptionsComputer: defaultComparatorByOptionsComputer,
      options: options as CommonOptions<TypeOption> & Options,
      availableMessageIds: parameters.availableMessageIds,
      newlinesBetweenValueGetter: undefined,
      canHaveDependencies: false,
    })
  ) {
    return null as AvailableMessageIds extends undefined ?
      SortingContext<Options, Selector, Modifier>
    : SortingContext<Options, Selector, Modifier> | null
  }

  let { allSelectors, allModifiers, context } = parameters
  let { sourceCode, id } = context
  let groupMatcher = new GroupMatcher<
    CustomGroupAdditionalOptions<Options>,
    Selector,
    Modifier
  >({
    options: options as Pick<
      CommonGroupsOptions<
        string,
        CustomGroupAdditionalOptions<Options>,
        unknown
      >,
      'customGroups' | 'groups'
    >,
    allSelectors,
    allModifiers,
  })
  let eslintDisabledLines = getEslintDisabledLines({
    ruleName: id,
    sourceCode,
  })
  let optionsByGroupIndexComputer = buildOptionsByGroupIndexComputer(options)

  return {
    optionsByGroupIndexComputer,
    eslintDisabledLines,
    groupMatcher,
    options,
  }
}
