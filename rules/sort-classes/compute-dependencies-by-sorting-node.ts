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

interface AccessedMember {
  isNamedByVariable: boolean
  name: string
}

interface MemberKey {
  key: TSESTree.Node
  computed: boolean
}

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

/**
 * Computes the class members accessed through `this` or the class identifier,
 * with a member expression or with destructuring.
 *
 * @param node - The `this` expression or the class identifier.
 * @returns The names of the members and whether a variable holds them.
 */
function computeAccessedMembers(
  node: TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier,
): AccessedMember[] {
  let { parent } = node
  while (isTypeAssertion(parent)) {
    ;({ parent } = parent)
  }

  return computeAccesses(parent).flatMap(({ computed, key }) => {
    switch (key.type) {
      case AST_NODE_TYPES.PrivateIdentifier:
      case AST_NODE_TYPES.Identifier:
      case AST_NODE_TYPES.Literal:
        return {
          isNamedByVariable: isComputedIdentifier({ computed, key }),
          name: computeIdentifierNameDetails(key).name,
        }
      default:
        return []
    }
  })

  function computeAccesses(accessNode: TSESTree.Node): MemberKey[] {
    if (accessNode.type === AST_NODE_TYPES.MemberExpression) {
      return [{ computed: accessNode.computed, key: accessNode.property }]
    }

    let pattern = computeAssignedPattern(accessNode)
    if (pattern?.type !== AST_NODE_TYPES.ObjectPattern) {
      return []
    }
    return pattern.properties.filter(
      property => property.type === AST_NODE_TYPES.Property,
    )
  }

  function computeAssignedPattern(
    assignmentNode: TSESTree.Node,
  ): TSESTree.Node | null {
    switch (assignmentNode.type) {
      case AST_NODE_TYPES.AssignmentExpression:
      case AST_NODE_TYPES.AssignmentPattern:
        return assignmentNode.left
      case AST_NODE_TYPES.VariableDeclarator:
        return assignmentNode.id
      default:
        return null
    }
  }

  function isTypeAssertion(
    assertionNode: TSESTree.Node,
  ): assertionNode is
    | TSESTree.TSSatisfiesExpression
    | TSESTree.TSNonNullExpression
    | TSESTree.TSTypeAssertion
    | TSESTree.TSAsExpression {
    return (
      assertionNode.type === AST_NODE_TYPES.TSSatisfiesExpression ||
      assertionNode.type === AST_NODE_TYPES.TSNonNullExpression ||
      assertionNode.type === AST_NODE_TYPES.TSTypeAssertion ||
      assertionNode.type === AST_NODE_TYPES.TSAsExpression
    )
  }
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

  let accessedMembers = computeAccessedMembers(node)

  /**
   * The value of the variable in `[key]` is unknown, so `this[key]` may or may
   * not access the member `key`. In that case, only an earlier member is a
   * dependency, which keeps the existing order.
   */
  return sortingNodes.filter(sortingNode =>
    accessedMembers.some(
      ({ isNamedByVariable, name }) =>
        name === sortingNode.name &&
        (isNamedByVariable === isSortingNodeNamedByVariable(sortingNode) ||
          sortingNode.node.range[0] < classElement.range[0]),
    ),
  )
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

function isSortingNodeNamedByVariable({
  node,
}: SortingNodeWithoutDependencies): boolean {
  return 'key' in node && isComputedIdentifier(node)
}

function isComputedIdentifier({ computed, key }: MemberKey): boolean {
  return computed && key.type === AST_NODE_TYPES.Identifier
}
