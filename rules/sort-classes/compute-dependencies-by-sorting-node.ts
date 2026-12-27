import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { RegexOption } from '../../types/common-options'
import type { SortClassesSortingNode } from './types'

import { isNodeInsideDeferredFunction } from '../../utils/is-node-inside-deferred-function'
import { computeDeepScopeReferences } from '../../utils/compute-deep-scope-references'
import { computeIdentifierNameDetails } from './compute-identifier-name-details'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'

type SortingNodeWithoutDependencies = Omit<
  SortClassesSortingNode,
  'dependencies'
>

type FunctionNode =
  TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression

/**
 * Computes the members that each class element needs when it is initialized.
 *
 * Getters and called members can read other members during initialization, so
 * their functions are searched too. As with inline callbacks, assume a member
 * passed to a call can run synchronously unless the callback is explicitly
 * ignored.
 *
 * @param params - The parameters object.
 * @param params.ignoreCallbackDependenciesPatterns - The callbacks to ignore.
 * @param params.sortingNodes - The sorting nodes of the class.
 * @param params.sourceCode - The source code object.
 * @param params.classBody - Used to recognize references to the class name.
 * @returns The dependencies of each sorting node.
 */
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
  return new Map(
    sortingNodes
      .filter(({ node }) => !shouldIgnoreDependencyComputation(node))
      .map(sortingNode => [sortingNode, computeDependencies(sortingNode)]),
  )

  function computeDependencies(
    sortingNode: SortingNodeWithoutDependencies,
  ): SortingNodeWithoutDependencies[] {
    let dependencies: SortingNodeWithoutDependencies[] = []

    let visitedNodes = new Set<TSESTree.ClassElement | FunctionNode>()
    visitExecutedNode(sortingNode.node)

    return dependencies

    function visitExecutedNode(
      executedNode: TSESTree.ClassElement | FunctionNode,
    ): void {
      if (visitedNodes.has(executedNode)) {
        return
      }
      visitedNodes.add(executedNode)

      for (let memberExpression of computeMemberExpressions(executedNode)) {
        let members = computeReferencedMembers(memberExpression, sortingNode)

        for (let member of members) {
          let isDirectDependency = executedNode === sortingNode.node
          let isSameKind = member.isStatic === sortingNode.isStatic

          let isDeclaredEarlier =
            member.node.range[0] < sortingNode.node.range[0]
          if (isDirectDependency || (isSameKind && isDeclaredEarlier)) {
            dependencies.push(member)
          }

          let executedFunction = computeExecutedFunction(
            member.node,
            memberExpression,
          )
          if (executedFunction && isSameKind) {
            visitExecutedNode(executedFunction)
          }
        }
      }
    }
  }

  function computeReferencedMembers(
    memberExpression: TSESTree.MemberExpression,
    sortingNode: SortingNodeWithoutDependencies,
  ): SortingNodeWithoutDependencies[] {
    let accessedName = computeAccessedName(memberExpression)
    if (!accessedName) {
      return []
    }

    let isStatic =
      memberExpression.object.type !== AST_NODE_TYPES.ThisExpression ||
      sortingNode.isStatic
    return sortingNodes.filter(
      member => member.name === accessedName && member.isStatic === isStatic,
    )

    function computeAccessedName({
      property,
    }: TSESTree.MemberExpression): string | null {
      switch (property.type) {
        case AST_NODE_TYPES.PrivateIdentifier:
        case AST_NODE_TYPES.Identifier:
        case AST_NODE_TYPES.Literal:
          return computeIdentifierNameDetails(property).name
        default:
          return null
      }
    }
  }

  function computeMemberExpressions(
    executedNode: TSESTree.ClassElement | FunctionNode,
  ): TSESTree.MemberExpression[] {
    return [
      ...computeThisExpressions(executedNode),
      ...computeClassReferences(executedNode),
    ]
      .filter(
        node =>
          executedNode.type === AST_NODE_TYPES.StaticBlock ||
          !isNodeInsideDeferredFunction({
            ignoreCallbackDependenciesPatterns,
            maxParent: executedNode,
            node,
          }),
      )
      .map(({ parent }) => parent)
      .filter(parent => parent.type === AST_NODE_TYPES.MemberExpression)
  }

  function computeThisExpressions(
    executedNode: TSESTree.ClassElement | FunctionNode,
  ): TSESTree.ThisExpression[] {
    return sourceCode
      .getTokens(executedNode)
      .filter(({ value }) => value === 'this')
      .map(({ range }) => sourceCode.getNodeByRangeIndex(range[0]))
      .filter(node => node?.type === AST_NODE_TYPES.ThisExpression)
  }

  function computeClassReferences(
    executedNode: TSESTree.ClassElement | FunctionNode,
  ): TSESLint.Scope.Reference['identifier'][] {
    return computeDeepScopeReferences([executedNode], sourceCode)
      .filter(
        ({ resolved }) => resolved?.identifiers[0] === classBody.parent.id,
      )
      .map(({ identifier }) => identifier)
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
): FunctionNode | null {
  let value = 'value' in classElement && classElement.value
  if (!value) {
    return null
  }

  switch (value.type) {
    case AST_NODE_TYPES.ArrowFunctionExpression:
    case AST_NODE_TYPES.FunctionExpression: {
      let isGetter = 'kind' in classElement && classElement.kind === 'get'
      let isCalledOrPassedToCall =
        reference.parent.type === AST_NODE_TYPES.CallExpression

      return isGetter || isCalledOrPassedToCall ? value : null
    }
    default:
      return null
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
