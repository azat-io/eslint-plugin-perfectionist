import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { ObjectTypeParent, Options } from './types'

import { passesAllNamesMatchPatternFilter } from '../../utils/context-matching/passes-all-names-match-pattern-filter'
import { passesHasNumericKeysOnlyFilter } from '../../utils/context-matching/passes-has-numeric-keys-only-filter'
import { passesDeclarationMatchesPatternFilter } from './passes-declaration-matches-pattern-filter'
import { passesDeclarationCommentMatchesFilter } from './passes-declaration-comment-matches-filter'
import { passesAstSelectorFilter } from '../../utils/context-matching/passes-ast-selector-filter'
import { computeNodeName } from './compute-node-name'

/**
 * Computes the matched context options for the given nodes.
 *
 * @param params - The parameters.
 * @param params.sourceCode - The source code object.
 * @param params.parentNodes - The parent nodes of the type elements.
 * @param params.elements - The type elements.
 * @param params.context - The rule context.
 * @returns The matched context options, or undefined if none match.
 */
export function computeMatchedContextOptions({
  matchedAstSelectors,
  parentNodes,
  sourceCode,
  elements,
  context,
}: {
  context: TSESLint.RuleContext<string, Options>
  matchedAstSelectors: ReadonlySet<string>
  elements: TSESTree.TypeElement[]
  parentNodes: ObjectTypeParent[]
  sourceCode: TSESLint.SourceCode
}): Options[number] | undefined {
  return context.options.find(options => {
    if (!options.useConfigurationIf) {
      return true
    }

    let nodeNames = elements.map(node => computeNodeName({ sourceCode, node }))

    return (
      passesAllNamesMatchPatternFilter({
        allNamesMatchPattern: options.useConfigurationIf.allNamesMatchPattern,
        nodeNames,
      }) &&
      passesDeclarationMatchesPatternFilter({
        declarationMatchesPattern:
          options.useConfigurationIf.declarationMatchesPattern,
        parentNodes,
        sourceCode,
      }) &&
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnly: () =>
          elements.every(
            typeElement =>
              typeElement.type === AST_NODE_TYPES.TSPropertySignature &&
              typeElement.key.type === AST_NODE_TYPES.Literal &&
              typeof typeElement.key.value === 'number',
          ),
        hasNumericKeysOnlyFilter: options.useConfigurationIf.hasNumericKeysOnly,
      }) &&
      passesDeclarationCommentMatchesFilter({
        declarationCommentMatchesPattern:
          options.useConfigurationIf.declarationCommentMatchesPattern,
        parentNodes,
        sourceCode,
      }) &&
      passesAstSelectorFilter({
        matchesAstSelector: options.useConfigurationIf.matchesAstSelector,
        matchedAstSelectors,
      })
    )
  })
}
