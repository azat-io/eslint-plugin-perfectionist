import type { NewlinesBetweenOption } from '../../types/common-groups-options'
import type { RegexOption, TypeOption } from '../../types/common-options'
import type { AllCommonOptions } from '../../types/all-common-options'
import type { TsConfigOption } from '../../types/ts-config-option'

/**
 * Configuration options for the sort-modules rule.
 *
 * This rule enforces consistent ordering of module-level declarations (classes,
 * interfaces, functions, types, enums) to improve code organization.
 */
export type Options = [
  Partial<
    {
      /**
       * Determines how many newlines should be placed between overload
       * signatures of the same function.
       */
      newlinesBetweenOverloadSignatures: NewlinesBetweenOption

      /**
       * @deprecated Set to false to use the legacy reference analysis.
       */
      useExperimentalDependencyDetection: boolean

      /**
       * Node types to analyze as module blocks, in addition to the built-in
       * ones. Lets parsers that wrap top-level code in a custom node be
       * supported.
       */
      additionalModuleBlockTypes: string[]

      /**
       * Enables sorting of arrow functions declared with `const`. They are
       * sorted as functions with the `arrow` modifier.
       */
      sortArrowFunctions: boolean

      /**
       * TypeScript configuration used to read compiler options such as
       * `emitDecoratorMetadata`.
       */
      tsconfig: TsConfigOption
    } & AllCommonOptions<
      CustomTypeOption,
      AdditionalSortOptions,
      CustomGroupMatchOptions
    >
  >,
]

export type DependencyDetection = 'soft' | 'hard'

export type AdditionalSortOptions = object

/**
 * Additional configuration for a single custom group.
 *
 * Custom groups allow fine-grained control over how module members are grouped
 * and sorted based on their types, modifiers, and patterns.
 */
interface CustomGroupMatchOptions {
  /**
   * Regular expression pattern to match decorator names. Members with
   * decorators matching this pattern will be included in this custom group.
   */
  decoratorNamePattern?: RegexOption

  /**
   * List of modifiers that members must have to be included in this group.
   */
  modifiers?: Modifier[]

  /**
   * The type of module member this group applies to.
   */
  selector?: Selector
}

type CustomTypeOption = typeof USAGE_TYPE_OPTION | TypeOption

/**
 * Complete list of available module member selectors. Used for validation and
 * JSON schema generation.
 */
export let allSelectors = [
  'enum',
  'function',
  'interface',
  'type',
  'class',
] as const
export type Selector = (typeof allSelectors)[number]

/**
 * Complete list of available module member modifiers. Used for validation and
 * JSON schema generation.
 */
export let allModifiers = [
  'arrow',
  'declare',
  'default',
  'async',
  'decorated',
  'export',
] as const
export type Modifier = (typeof allModifiers)[number]

export const USAGE_TYPE_OPTION = 'usage'
