import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { MessageId, Options } from './types'

import { isContextOptionMatching } from '../../utils/context-matching/is-context-option-matching'
import { computeNodeName } from './compute-node-name'

/**
 * Computes the matched context options for a given named import node.
 *
 * @param params - Parameters.
 * @param params.node - The named import node to compute the context options
 *   for.
 * @param params.matchedAstSelectors - The matched AST selectors for a named
 *   export node.
 * @param params.context - The rule context.
 * @returns The matched context options or undefined if none match.
 */
export function computeMatchedContextOptions({
  matchedAstSelectors,
  context,
  node,
}: {
  context: Readonly<RuleContext<MessageId, Options>>
  matchedAstSelectors: ReadonlySet<string>
  node: TSESTree.ImportDeclaration
}): Options[number] | undefined {
  return context.options.find(options => {
    if (!options.useConfigurationIf) {
      return true
    }

    let nodeNames = getImportSpecifiers(node).map(specifier =>
      computeNodeName(specifier, !!options.ignoreAlias),
    )

    return isContextOptionMatching({
      matchedAstSelectors,
      nodeNames,
      options,
    })
  })
}

function getImportSpecifiers(
  node: TSESTree.ImportDeclaration,
): TSESTree.ImportSpecifier[] {
  return node.specifiers.filter(
    (specifier): specifier is TSESTree.ImportSpecifier =>
      specifier.type === AST_NODE_TYPES.ImportSpecifier,
  )
}
