import type {
  RuleMetaDataDocs,
  RuleListener,
  RuleMetaData,
  RuleContext,
  RuleModule,
} from '@typescript-eslint/utils/ts-eslint'

export interface RuleDocumentation extends RuleMetaDataDocs {
  /**
   * Indicates whether the rule is part of the recommended configuration.
   *
   * @default false
   */
  recommended?: boolean
}

interface RuleDefinition<
  Options extends readonly unknown[],
  MessageIds extends string,
> {
  meta: RuleMetaData<MessageIds, RuleDocumentation, Options> & {
    docs: RuleDocumentation
  }
  create(context: Readonly<RuleContext<MessageIds, Options>>): RuleListener
  defaultOptions: Readonly<Options>
  name: string
}

/**
 * Factory function for creating ESLint rules with consistent structure and
 * documentation.
 *
 * Generates the documentation URL of each rule from its name. All rules created
 * with this function have their documentation hosted at perfectionist.dev.
 *
 * @param rule - Definition of the rule.
 * @returns The rule with the URL of its documentation.
 * @see {@link https://perfectionist.dev/} - Perfectionist plugin documentation
 */
export function createEslintRule<
  Options extends readonly unknown[],
  MessageIds extends string,
>(
  rule: RuleDefinition<Options, MessageIds>,
): RuleModule<MessageIds, Options, RuleDocumentation> & { name: string } {
  return {
    ...rule,
    meta: {
      ...rule.meta,
      docs: {
        ...rule.meta.docs,
        url: `https://perfectionist.dev/rules/${rule.name}`,
      },
    },
  }
}
