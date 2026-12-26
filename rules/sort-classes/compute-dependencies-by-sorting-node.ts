import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_TOKEN_TYPES, AST_NODE_TYPES } from '@typescript-eslint/types'

import type { AdditionalIdentifierDependenciesComputer } from '../../utils/compute-dependencies-by-sorting-node'
import type { SortClassesSortingNode, NodeNameDetails } from './types'
import type { RegexOption } from '../../types/common-options'

import { computeDependenciesBySortingNode as baseComputeDependenciesBySortingNode } from '../../utils/compute-dependencies-by-sorting-node'
import { isNodeInsideDeferredFunction } from '../../utils/is-node-inside-deferred-function'
import { computeDeepScopeReferences } from '../../utils/compute-deep-scope-references'
import { computeIdentifierNameDetails } from './compute-identifier-name-details'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'

interface ReferenceDependenciesParameters {
  node: TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier
  ignoreCallbackDependenciesPatterns: RegexOption
  sortingNodes: SortingNodeWithoutDependencies[]
  executedFunctions?: Set<TSESTree.Node>
  classElement: TSESTree.ClassElement
  sourceCode: TSESLint.SourceCode
  classBody: TSESTree.ClassBody
  maxParent?: TSESTree.Node
}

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
        sourceCode,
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
      classBody,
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
 * Computes the members that a class element needs because of a reference to the
 * class or its instance.
 *
 * Getters and called members can read other members during initialization. As
 * with inline callbacks, assume a member passed to a call can run synchronously
 * unless the callback is explicitly ignored.
 *
 * @param parameters - The reference and the class it belongs to.
 * @returns The referenced member and the members used by its function.
 */
function computeIdentifierOrThisExpressionDependencies(
  parameters: ReferenceDependenciesParameters,
): SortingNodeWithoutDependencies[] {
  let {
    maxParent = parameters.classElement,
    ignoreCallbackDependenciesPatterns,
    executedFunctions = new Set(),
    sortingNodes,
    classElement,
    sourceCode,
    classBody,
    node,
  } = parameters
  if (
    maxParent.type !== AST_NODE_TYPES.StaticBlock &&
    isNodeInsideDeferredFunction({
      ignoreCallbackDependenciesPatterns,
      maxParent,
      node,
    })
  ) {
    return []
  }

  let { parent } = node
  /* v8 ignore if -- @preserve Unsure how we can reach that case */
  if (parent.type !== AST_NODE_TYPES.MemberExpression) {
    return []
  }

  let dependencyName = computeDependencyNameFromMemberExpression(parent)
  /* v8 ignore if -- @preserve Unsure how we can reach that case */
  if (!dependencyName) {
    return []
  }

  let members = sortingNodes.filter(
    currentSortingNode => currentSortingNode.name === dependencyName.name,
  )
  let [member] = members
  if (!member) {
    return []
  }

  let executedFunction = members
    .map(currentMember => computeExecutedFunction(currentMember.node, parent))
    .find(functionNode => functionNode !== null)
  if (!executedFunction || executedFunctions.has(executedFunction)) {
    return [member]
  }
  executedFunctions.add(executedFunction)

  return [
    member,
    ...computeReferencesInsideFunction(executedFunction, member.isStatic)
      .flatMap(reference =>
        computeIdentifierOrThisExpressionDependencies({
          ...parameters,
          maxParent: executedFunction,
          executedFunctions,
          node: reference,
        }),
      )
      /**
       * Members declared later aren't initialized in the current order either.
       */
      .filter(({ node: { range } }) => range[0] < classElement.range[0]),
  ]

  function computeReferencesInsideFunction(
    functionNode: TSESTree.Node,
    isStatic: boolean,
  ): ReferenceDependenciesParameters['node'][] {
    let thisExpressions = computeThisExpressionsInsideClassElement({
      classElement: functionNode,
      sourceCode,
    })
    /**
     * Static members are initialized before any instance member.
     */
    if (!isStatic) {
      return thisExpressions
    }

    let classIdentifiers = computeDeepScopeReferences(
      [functionNode],
      sourceCode,
    )
      .filter(
        ({ resolved }) => resolved?.identifiers[0] === classBody.parent.id,
      )
      .map(({ identifier }) => identifier)
    return [...thisExpressions, ...classIdentifiers]
  }

  function computeDependencyNameFromMemberExpression(
    memberExpression: TSESTree.MemberExpression,
  ): NodeNameDetails | null {
    switch (memberExpression.property.type) {
      case AST_NODE_TYPES.PrivateIdentifier:
      case AST_NODE_TYPES.Identifier:
      case AST_NODE_TYPES.Literal:
        return computeIdentifierNameDetails(memberExpression.property)
      /* v8 ignore next 2 -- @preserve Unhandled cases */
      default:
        return null
    }
  }
}

function computeThisExpressionDependenciesBySortingNode({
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
        sourceCode,
        classBody,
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
  sourceCode,
  classBody,
}: {
  staticSortingNodes: SortingNodeWithoutDependencies[]
  ignoreCallbackDependenciesPatterns: RegexOption
  sourceCode: TSESLint.SourceCode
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
      sourceCode,
      classBody,
    })
  }
}

function computeThisExpressionsInsideClassElement({
  classElement,
  sourceCode,
}: {
  sourceCode: TSESLint.SourceCode
  classElement: TSESTree.Node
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

/**
 * Computes the function that runs when a class member is referenced.
 *
 * @param classElement - The referenced class member.
 * @param reference - The expression that references the member.
 * @returns The function of a getter, or of a member that is called or passed to
 *   a call. Null otherwise.
 */
function computeExecutedFunction(
  classElement: TSESTree.ClassElement,
  reference: TSESTree.MemberExpression,
): TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression | null {
  if (
    !('value' in classElement) ||
    (classElement.value?.type !== AST_NODE_TYPES.FunctionExpression &&
      classElement.value?.type !== AST_NODE_TYPES.ArrowFunctionExpression)
  ) {
    return null
  }

  let isGetter = 'kind' in classElement && classElement.kind === 'get'
  let isCalledOrPassedToCall =
    reference.parent.type === AST_NODE_TYPES.CallExpression
  return isGetter || isCalledOrPassedToCall ? classElement.value : null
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
