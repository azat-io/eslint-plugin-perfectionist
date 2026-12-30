import type { AllCommonOptions } from '../../types/all-common-options'
import type { TypeOption } from '../../types/common-options'

export type Options = Partial<
  {
    sortOnParameters: boolean
    sortOnProperties: boolean
    sortOnAccessors: boolean
    sortOnMethods: boolean
    sortOnClasses: boolean
  } & AllCommonOptions<
    TypeOption,
    AdditionalSortOptions,
    CustomGroupMatchOptions
  >
>[]

export type AdditionalSortOptions = object

/**
 * Match options for a custom group.
 */
type CustomGroupMatchOptions = object

export let allSelectors = [] as const
export type Selector = (typeof allSelectors)[number]

export let allModifiers = [] as const
export type Modifier = (typeof allModifiers)[number]
