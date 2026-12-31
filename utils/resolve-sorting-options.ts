import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'
import type { TSESLint } from '@typescript-eslint/utils'

import type { CommonPartitionOptions } from '../types/common-partition-options'
import type { CommonGroupsOptions } from '../types/common-groups-options'
import type { CommonOptions } from '../types/common-options'
import type { Settings } from './get-settings'

import { validateNewlinesAndPartitionConfig } from './validate-newlines-and-partition-config'
import { validateCustomSortConfig } from './validate-custom-sort-config'
import { validateGroupsConfig } from './validate-groups-config'
import { getSettings } from './get-settings'
import { complete } from './complete'

export type ResolvableSortingOptions = Pick<
  CommonPartitionOptions,
  'partitionByNewLine'
> &
  CommonGroupsOptions<string, unknown, unknown> &
  Record<string, unknown> &
  CommonOptions

/**
 * Completes rule options with settings and defaults, then runs the common
 * custom sort, groups, and newlines/partition validators.
 *
 * @param parameters - Resolution parameters.
 * @param parameters.commonJsonSchemas - Optional custom common JSON schemas for
 *   settings validation.
 * @param parameters.defaultOptions - Default rule options.
 * @param parameters.allSelectors - Predefined selectors supported by the rule.
 * @param parameters.allModifiers - Predefined modifiers supported by the rule.
 * @param parameters.settings - Pre-validated Perfectionist settings, if already
 *   retrieved from `context.settings`.
 * @param parameters.context - ESLint rule context.
 * @param parameters.options - Matched user options, if any.
 * @returns Completed and validated rule options.
 */
export function resolveSortingOptions<
  Options extends ResolvableSortingOptions,
>({
  commonJsonSchemas,
  defaultOptions,
  allSelectors,
  allModifiers,
  settings,
  context,
  options,
}: {
  context: Readonly<TSESLint.RuleContext<string, unknown[]>>
  commonJsonSchemas?: Record<string, JSONSchema4>
  options: Partial<Options> | undefined
  allSelectors: readonly string[]
  allModifiers: readonly string[]
  defaultOptions: Options
  settings?: Settings
}): Options {
  let resolvedSettings = settings ?? getSettings(context.settings)
  let completedOptions = complete({
    settings: resolvedSettings,
    defaults: defaultOptions,
    commonJsonSchemas,
    options,
  })
  validateCustomSortConfig(completedOptions)
  validateGroupsConfig({
    options: completedOptions,
    selectors: allSelectors,
    modifiers: allModifiers,
  })
  validateNewlinesAndPartitionConfig(completedOptions)

  return completedOptions
}
