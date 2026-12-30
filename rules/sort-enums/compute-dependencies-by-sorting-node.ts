import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { SortEnumsSortingNode } from './node-types'

import { computeDependenciesBySortingNode as baseComputeDependenciesBySortingNode } from '../../utils/compute-dependencies-by-sorting-node'
import { doesSortingNodeHaveOneOfDependencyNames } from '../../utils/does-sorting-node-have-one-of-dependency-names'
import { computeParentNodesWithTypes } from '../../utils/compute-parent-nodes-with-types'

type SortingNodeWithoutDependencies = Omit<SortEnumsSortingNode, 'dependencies'>

export function computeDependenciesBySortingNode({
  sortingNodes,
  sourceCode,
  enumName,
}: {
  sortingNodes: SortingNodeWithoutDependencies[]
  sourceCode: TSESLint.SourceCode
  enumName: string
}): Map<SortingNodeWithoutDependencies, SortingNodeWithoutDependencies[]> {
  return baseComputeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer:
      buildAdditionalIdentifierDependenciesComputer({
        sortingNodes,
        enumName,
      }),
    sortingNodes,
    sourceCode,
  })
}

function buildAdditionalIdentifierDependenciesComputer({
  sortingNodes,
  enumName,
}: {
  sortingNodes: SortingNodeWithoutDependencies[]
  enumName: string
}): AdditionalIdentifierDependenciesComputer<SortingNodeWithoutDependencies> {
  return ({ referencingSortingNode, reference }) => {
    let quotedDependencies = computeQuotedDependencies({
      referencingSortingNode,
      sortingNodes,
      reference,
    })
    if (reference.identifier.name !== enumName) {
      return quotedDependencies
    }

    let relatedIdentifiers = computeMemberExpressionIdentifiers(
      reference.identifier,
      referencingSortingNode,
    )
    return [
      ...quotedDependencies,
      ...sortingNodes.filter(sortingNode =>
        doesSortingNodeHaveOneOfDependencyNames(
          sortingNode,
          relatedIdentifiers,
        ),
      ),
    ]
  }
}

/**
 * Computes the dependencies on members with a quoted name, such as `'B'` in
 * `enum Enum { 'B' = 1, A = B }`. Their variable has a definition but no
 * identifier, so the base computation doesn't find the member.
 *
 * @param params - The parameters object.
 * @param params.referencingSortingNode - The sorting node with the reference.
 * @param params.sortingNodes - All the sorting nodes of the enum.
 * @param params.reference - The reference to compute dependencies for.
 * @returns The quoted members the reference is resolved to.
 */
function computeQuotedDependencies({
  referencingSortingNode,
  sortingNodes,
  reference,
}: {
  referencingSortingNode: SortingNodeWithoutDependencies
  sortingNodes: SortingNodeWithoutDependencies[]
  reference: TSESLint.Scope.Reference
}): SortingNodeWithoutDependencies[] {
  if (!reference.isValueReference) {
    return []
  }

  let definitionNodes = new Set<TSESTree.Node>(
    reference.resolved!.defs.map(definition => definition.node),
  )
  return sortingNodes.filter(
    sortingNode =>
      sortingNode !== referencingSortingNode &&
      sortingNode.node.id.type === AST_NODE_TYPES.Literal &&
      definitionNodes.has(sortingNode.node),
  )
}

function computeMemberExpressionIdentifiers(
  identifier: TSESTree.JSXIdentifier | TSESTree.Identifier,
  referencingSortingNode: SortingNodeWithoutDependencies,
): string[] {
  return computeParentNodesWithTypes({
    allowedTypes: [AST_NODE_TYPES.MemberExpression],
    maxParent: referencingSortingNode.node,
    consecutiveOnly: true,
    node: identifier,
  })
    .map(node => computeMemberExpressionPropertyName(node.property))
    .filter(name => name !== null)
}

function computeMemberExpressionPropertyName(
  property: TSESTree.MemberExpression['property'],
): string | null {
  if (property.type === AST_NODE_TYPES.Identifier) {
    return property.name
  }
  if (
    property.type === AST_NODE_TYPES.Literal &&
    typeof property.value === 'string'
  ) {
    return property.value
  }
  return null
}
