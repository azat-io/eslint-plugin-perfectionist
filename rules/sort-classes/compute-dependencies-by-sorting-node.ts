import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_TOKEN_TYPES, AST_NODE_TYPES } from '@typescript-eslint/types'

import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { RegexOption } from '../../types/common-options'
import type { SortClassesSortingNode } from './types'

import { computeDependenciesBySortingNode as baseComputeDependenciesBySortingNode } from '../../utils/compute-dependencies-by-sorting-node'
import { isNodeInsideDeferredFunction } from '../../utils/is-node-inside-deferred-function'
import { computeIdentifierNameDetails } from './compute-identifier-name-details'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'

type SortingNodeWithoutDependencies = Omit<
  SortClassesSortingNode,
  'dependencies'
>

export function computeDependenciesBySortingNode({
  ignoreCallbackDependenciesPatterns,
  sortingNodes,
  sourceCode,
  classBody,
}: {
  ignoreCallbackDependenciesPatterns: RegexOption
  sortingNodes: SortingNodeWithoutDependencies[]
  sourceCode: TSESLint.SourceCode
  classBody: TSESTree.ClassBody
}): Map<SortingNodeWithoutDependencies, SortingNodeWithoutDependencies[]> {
  let staticSortingNodes = sortingNodes.filter(node => node.isStatic)
  let dependenciesBySortingNode = baseComputeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer:
      buildAdditionalIdentifierDependenciesComputer({
        ignoreCallbackDependenciesPatterns,
        staticSortingNodes,
        classBody,
      }),
    shouldIgnoreSortingNodeComputer: sortingNode =>
      shouldIgnoreDependencyComputation(sortingNode.node),
    sortingNodes,
    sourceCode,
  })

  let thisDependenciesBySortingNode =
    computeThisExpressionDependenciesBySortingNode({
      ignoreCallbackDependenciesPatterns,
      sortingNodes,
      sourceCode,
    })
  for (let [sortingNode, dependencies] of thisDependenciesBySortingNode) {
    let existingDependencies = dependenciesBySortingNode.get(sortingNode) ?? []
    dependenciesBySortingNode.set(sortingNode, [
      ...existingDependencies,
      ...dependencies,
    ])
  }

  return dependenciesBySortingNode
}

function computeThisExpressionDependenciesBySortingNode({
  ignoreCallbackDependenciesPatterns,
  sortingNodes,
  sourceCode,
}: {
  ignoreCallbackDependenciesPatterns: RegexOption
  sortingNodes: SortingNodeWithoutDependencies[]
  sourceCode: TSESLint.SourceCode
}): Map<SortingNodeWithoutDependencies, SortingNodeWithoutDependencies[]> {
  let dependenciesBySortingNode = new Map<
    SortingNodeWithoutDependencies,
    SortingNodeWithoutDependencies[]
  >()
  let staticSortingNodes = sortingNodes.filter(node => node.isStatic)
  let nonStaticSortingNodes = sortingNodes.filter(node => !node.isStatic)

  let relevantSortingNodes = sortingNodes.filter(
    sortingNode => !shouldIgnoreDependencyComputation(sortingNode.node),
  )
  for (let sortingNode of relevantSortingNodes) {
    let thisExpressions = computeThisExpressionsInsideClassElement({
      classElement: sortingNode.node,
      sourceCode,
    })

    let dependencies = thisExpressions.flatMap(thisExpression =>
      computeIdentifierOrThisExpressionDependencies({
        sortingNodes:
          sortingNode.isStatic ? staticSortingNodes : nonStaticSortingNodes,
        ignoreCallbackDependenciesPatterns,
        classElement: sortingNode.node,
        node: thisExpression,
      }),
    )
    if (dependencies.length === 0) {
      continue
    }

    dependenciesBySortingNode.set(sortingNode, dependencies)
  }
  return dependenciesBySortingNode
}

function buildAdditionalIdentifierDependenciesComputer({
  ignoreCallbackDependenciesPatterns,
  staticSortingNodes,
  classBody,
}: {
  staticSortingNodes: SortingNodeWithoutDependencies[]
  ignoreCallbackDependenciesPatterns: RegexOption
  classBody: TSESTree.ClassBody
}): AdditionalIdentifierDependenciesComputer<SortingNodeWithoutDependencies> {
  return ({ referencingSortingNode, reference }) => {
    let resolvedClassIdentifier = reference.resolved?.identifiers[0]
    if (!resolvedClassIdentifier) {
      return []
    }

    let classIdentifier = classBody.parent.id
    if (reference.resolved?.identifiers[0] !== classIdentifier) {
      return []
    }

    return computeIdentifierOrThisExpressionDependencies({
      classElement: referencingSortingNode.node,
      ignoreCallbackDependenciesPatterns,
      sortingNodes: staticSortingNodes,
      node: reference.identifier,
    })
  }
}

function computeIdentifierOrThisExpressionDependencies({
  ignoreCallbackDependenciesPatterns,
  sortingNodes,
  classElement,
  node,
}: {
  node: TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier
  ignoreCallbackDependenciesPatterns: RegexOption
  sortingNodes: SortingNodeWithoutDependencies[]
  classElement: TSESTree.ClassElement
}): SortingNodeWithoutDependencies[] {
  if (
    classElement.type !== AST_NODE_TYPES.StaticBlock &&
    isNodeInsideDeferredFunction({
      ignoreCallbackDependenciesPatterns,
      maxParent: classElement,
      node,
    })
  ) {
    return []
  }

  let firstSortingNodeByName = new Map(
    sortingNodes
      .toReversed()
      .map(sortingNode => [sortingNode.name, sortingNode]),
  )
  return computeAccessedMemberNames(node)
    .map(name => firstSortingNodeByName.get(name))
    .filter(sortingNode => sortingNode !== undefined)
}

function computeThisExpressionsInsideClassElement({
  classElement,
  sourceCode,
}: {
  classElement: TSESTree.ClassElement
  sourceCode: TSESLint.SourceCode
}): TSESTree.ThisExpression[] {
  let thisTokens = sourceCode.getTokens(classElement).filter(isThisToken)

  return thisTokens
    .map(computeTokenNode)
    .filter(node => node?.type === AST_NODE_TYPES.ThisExpression)

  function computeTokenNode(token: TSESTree.Token): TSESTree.Node | null {
    return sourceCode.getNodeByRangeIndex(token.range[0])
  }
  function isThisToken(token: TSESTree.Token): boolean {
    return token.type === AST_TOKEN_TYPES.Keyword && token.value === 'this'
  }
}

function shouldIgnoreDependencyComputation(
  node: TSESTree.ClassElement,
): boolean {
  switch (node.type) {
    case AST_NODE_TYPES.TSAbstractPropertyDefinition:
    case AST_NODE_TYPES.TSAbstractAccessorProperty:
    case AST_NODE_TYPES.TSAbstractMethodDefinition:
    case AST_NODE_TYPES.PropertyDefinition:
    case AST_NODE_TYPES.AccessorProperty:
    case AST_NODE_TYPES.StaticBlock:
      return false
    case AST_NODE_TYPES.MethodDefinition:
    case AST_NODE_TYPES.TSIndexSignature:
      return true
    /* v8 ignore next 2 -- @preserve Exhaustive guard. */
    default:
      throw new UnreachableCaseError(node)
  }
}

function computeAccessedKeys(node: TSESTree.Node): TSESTree.Node[] {
  if (node.type === AST_NODE_TYPES.MemberExpression) {
    let isDynamic =
      node.computed && node.property.type === AST_NODE_TYPES.Identifier
    return isDynamic ? [] : [node.property]
  }

  let pattern = computeAssignedPattern(node)
  if (pattern?.type !== AST_NODE_TYPES.ObjectPattern) {
    return []
  }
  return pattern.properties
    .filter(property => property.type === AST_NODE_TYPES.Property)
    .filter(property => !property.computed)
    .map(property => property.key)
}

/**
 * Computes the names of the class members accessed through `this` or the class
 * identifier, with a member expression or with destructuring.
 *
 * @param node - The `this` expression or the class identifier.
 * @returns The names of the accessed members.
 */
function computeAccessedMemberNames(
  node: TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier,
): string[] {
  let { parent } = node
  while (isTypeAssertion(parent)) {
    ;({ parent } = parent)
  }

  return computeAccessedKeys(parent)
    .filter(
      key =>
        key.type === AST_NODE_TYPES.PrivateIdentifier ||
        key.type === AST_NODE_TYPES.Identifier ||
        key.type === AST_NODE_TYPES.Literal,
    )
    .map(key => computeIdentifierNameDetails(key).name)
}

function isTypeAssertion(
  node: TSESTree.Node,
): node is
  | TSESTree.TSSatisfiesExpression
  | TSESTree.TSNonNullExpression
  | TSESTree.TSTypeAssertion
  | TSESTree.TSAsExpression {
  return (
    node.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    node.type === AST_NODE_TYPES.TSNonNullExpression ||
    node.type === AST_NODE_TYPES.TSTypeAssertion ||
    node.type === AST_NODE_TYPES.TSAsExpression
  )
}

function computeAssignedPattern(node: TSESTree.Node): TSESTree.Node | null {
  switch (node.type) {
    case AST_NODE_TYPES.AssignmentExpression:
      return node.left
    case AST_NODE_TYPES.VariableDeclarator:
      return node.id
    default:
      return null
  }
}
