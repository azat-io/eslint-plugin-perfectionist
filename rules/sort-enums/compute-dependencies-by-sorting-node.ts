import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { SortEnumsSortingNode } from './types'

import { computeDependenciesBySortingNode as baseComputeDependenciesBySortingNode } from '../../utils/compute-dependencies-by-sorting-node'
import { doesSortingNodeHaveOneOfDependencyNames } from '../../utils/does-sorting-node-have-one-of-dependency-names'
import { computeParentNodesWithTypes } from '../../utils/compute-parent-nodes-with-types'
import { computeDeepScopeReferences } from '../../utils/compute-deep-scope-references'
import { rangeContainsRange } from '../../utils/range-contains-range'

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
  let dependenciesBySortingNode = baseComputeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer:
      buildAdditionalIdentifierDependenciesComputer({
        sortingNodes,
        enumName,
      }),
    sortingNodes,
    sourceCode,
  })

  for (let sortingNode of sortingNodes) {
    dependenciesBySortingNode.set(sortingNode, [
      ...(dependenciesBySortingNode.get(sortingNode) ?? []),
      ...computeQuotedDependencies({ sortingNodes, sortingNode, sourceCode }),
    ])
  }

  return dependenciesBySortingNode
}

/**
 * Computes the dependencies on members with a quoted name, such as `'B'` in
 * `enum Enum { 'B' = 1, A = B }`. The scope manager doesn't declare a variable
 * for them, so their references aren't resolved to the member.
 *
 * @param params - The parameters object.
 * @param params.sortingNode - The sorting node to compute dependencies for.
 * @param params.sortingNodes - All the sorting nodes of the enum.
 * @param params.sourceCode - The source code object.
 * @returns The quoted members referenced by the sorting node.
 */
function computeQuotedDependencies({
  sortingNodes,
  sortingNode,
  sourceCode,
}: {
  sortingNodes: SortingNodeWithoutDependencies[]
  sortingNode: SortingNodeWithoutDependencies
  sourceCode: TSESLint.SourceCode
}): SortingNodeWithoutDependencies[] {
  let { node } = sortingNode
  let referencedNames = computeDeepScopeReferences([node], sourceCode)
    .filter(
      ({ resolved }) =>
        !resolved?.identifiers.some(identifier =>
          rangeContainsRange(node.range, identifier.range),
        ),
    )
    .map(({ identifier }) => identifier.name)

  return sortingNodes.filter(
    otherSortingNode =>
      otherSortingNode !== sortingNode &&
      otherSortingNode.node.id.type === AST_NODE_TYPES.Literal &&
      doesSortingNodeHaveOneOfDependencyNames(
        otherSortingNode,
        referencedNames,
      ),
  )
}

function buildAdditionalIdentifierDependenciesComputer({
  sortingNodes,
  enumName,
}: {
  sortingNodes: SortingNodeWithoutDependencies[]
  enumName: string
}): AdditionalIdentifierDependenciesComputer<SortingNodeWithoutDependencies> {
  return ({ referencingSortingNode, reference }) => {
    if (reference.identifier.name !== enumName) {
      return []
    }

    let relatedIdentifiers = computeMemberExpressionIdentifiers(
      reference.identifier,
      referencingSortingNode,
    )
    return sortingNodes.filter(sortingNode =>
      doesSortingNodeHaveOneOfDependencyNames(sortingNode, relatedIdentifiers),
    )
  }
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
