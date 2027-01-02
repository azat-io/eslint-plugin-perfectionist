import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type { RegexOption } from '../../types/common-options'
import type { SortClassesSortingNode } from './node-types'

import { isNodeInsideDeferredFunction } from '../../utils/is-node-inside-deferred-function'
import { computeParentNodesWithTypes } from '../../utils/compute-parent-nodes-with-types'
import { computeDeepScopeReferences } from '../../utils/compute-deep-scope-references'
import { computeIdentifierNameDetails } from './compute-identifier-name-details'
import { UnreachableCaseError } from '../../utils/unreachable-case-error'
import { rangeContainsRange } from '../../utils/range-contains-range'
import { findVariable } from '../../utils/find-variable'

interface AccessedMember {
  variable: TSESLint.Scope.Variable | undefined | null
  accessNode: AccessNode
  isStatic: boolean
  name: string
}

type SortingNodeWithoutDependencies = Omit<
  SortClassesSortingNode,
  'dependencies'
>

type FunctionNode =
  TSESTree.ArrowFunctionExpression | TSESTree.FunctionExpression

interface MemberKey {
  key: TSESTree.Node
  computed: boolean
}

type AccessNode = TSESTree.MemberExpression | TSESTree.Property

/**
 * Computes the members that each class element needs when it is initialized.
 *
 * Getters and called members can read other members during initialization, so
 * their functions are searched too. As with inline callbacks, assume a member
 * passed to a call can run synchronously unless the callback is explicitly
 * ignored.
 *
 * Creating an instance of the class initializes its instance members and calls
 * its constructor, so a static member that does it needs what they read.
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
    visitExecutedNode(sortingNode.node, sortingNode.isStatic)

    return dependencies

    function visitExecutedNode(
      executedNode: TSESTree.ClassElement | FunctionNode,
      isStaticContext: boolean,
    ): void {
      if (visitedNodes.has(executedNode)) {
        return
      }
      visitedNodes.add(executedNode)

      let references = computeReferences(executedNode)

      /* In an instance context, `this` is the instance and not the class. */
      let createsInstance = references.some(
        reference =>
          (isStaticContext ||
            reference.type !== AST_NODE_TYPES.ThisExpression) &&
          isInstantiated(reference),
      )
      if (createsInstance && sortingNode.isStatic) {
        for (let initializedNode of computeInstanceInitializers(classBody)) {
          visitExecutedNode(initializedNode, false)
        }
      }

      let accessedMembers = references.flatMap(reference =>
        computeAccessedMembers(reference, isStaticContext),
      )
      for (let accessedMember of accessedMembers) {
        let members = computeReferencedMembers(accessedMember, sortingNode)

        for (let member of members) {
          let isDirectDependency = executedNode === sortingNode.node
          let isSameKind = member.isStatic === sortingNode.isStatic

          if (
            isDirectDependency ||
            (isSameKind && isDeclaredEarlier(member, sortingNode))
          ) {
            dependencies.push(member)
          }

          let executedFunction = computeExecutedFunction(
            member.node,
            accessedMember.accessNode,
          )
          if (executedFunction && (isSameKind || !member.isStatic)) {
            visitExecutedNode(executedFunction, member.isStatic)
          }
        }
      }
    }
  }

  function computeReferencedMembers(
    { variable, isStatic, name }: AccessedMember,
    sortingNode: SortingNodeWithoutDependencies,
  ): SortingNodeWithoutDependencies[] {
    /**
     * The value of the variable in `[key]` is unknown, so `this[key]` may or
     * may not access the member `key`. In that case, only an earlier member is
     * a dependency, which keeps the existing order.
     */
    return sortingNodes.filter(
      member =>
        member.name === name &&
        member.isStatic === isStatic &&
        (variable === computeSortingNodeVariable(member, sourceCode) ||
          isDeclaredEarlier(member, sortingNode)),
    )
  }

  /**
   * Computes the class members accessed through `this` or the class identifier,
   * with a member expression or with destructuring.
   *
   * @param reference - The `this` expression or the class identifier.
   * @param isStaticContext - Whether `this` is the class itself.
   * @returns Each member that the reference reads, with its access node.
   */
  function computeAccessedMembers(
    reference:
      TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier,
    isStaticContext: boolean,
  ): AccessedMember[] {
    let isStatic =
      reference.type !== AST_NODE_TYPES.ThisExpression || isStaticContext

    let parent = computeAssertedParent(reference)

    return computeAccessNodes(parent).flatMap(accessNode => {
      let { computed } = accessNode
      let key =
        accessNode.type === AST_NODE_TYPES.MemberExpression ?
          accessNode.property
        : accessNode.key
      switch (key.type) {
        case AST_NODE_TYPES.PrivateIdentifier:
        case AST_NODE_TYPES.Identifier:
        case AST_NODE_TYPES.Literal:
          return {
            variable: computeKeyVariable({ computed, key }, sourceCode),
            name: computeIdentifierNameDetails(key).name,
            accessNode,
            isStatic,
          }
        default:
          return []
      }
    })
  }

  function computeReferences(
    executedNode: TSESTree.ClassElement | FunctionNode,
  ): (
    TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier
  )[] {
    return [
      ...computeThisExpressions(executedNode),
      ...computeClassReferences(executedNode),
    ].filter(
      node =>
        executedNode.type === AST_NODE_TYPES.StaticBlock ||
        !isNodeInsideDeferredFunction({
          ignoreCallbackDependenciesPatterns,
          maxParent: executedNode,
          node,
        }),
    )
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
 * Field initializers and the constructor body run for each `new` expression.
 * Method bodies only run when called.
 *
 * @param classBody - Holds the instance members and the constructor.
 * @returns The nodes to search for what creating an instance reads.
 */
function computeInstanceInitializers(
  classBody: TSESTree.ClassBody,
): (TSESTree.ClassElement | FunctionNode)[] {
  return classBody.body.flatMap<TSESTree.ClassElement | FunctionNode>(
    classElement => {
      switch (classElement.type) {
        case AST_NODE_TYPES.PropertyDefinition:
        case AST_NODE_TYPES.AccessorProperty:
          return classElement.static ? [] : [classElement]
        case AST_NODE_TYPES.MethodDefinition:
          return (
              classElement.kind === 'constructor' &&
                classElement.value.type === AST_NODE_TYPES.FunctionExpression
            ) ?
              [classElement.value]
            : []
        default:
          return []
      }
    },
  )
}

/**
 * Computes the function that runs when a class member is referenced.
 *
 * @param classElement - The referenced class member.
 * @param accessNode - The node that accesses the member.
 * @returns The function of a getter, or of a member that is called or passed to
 *   a call. Null otherwise.
 */
function computeExecutedFunction(
  classElement: TSESTree.ClassElement,
  accessNode: AccessNode,
): FunctionNode | null {
  let value = 'value' in classElement && classElement.value
  if (!value) {
    return null
  }

  switch (value.type) {
    case AST_NODE_TYPES.ArrowFunctionExpression:
    case AST_NODE_TYPES.FunctionExpression: {
      let kind = 'kind' in classElement ? classElement.kind : null
      let isCalledOrPassedToCall =
        computeAssertedParent(accessNode).type === AST_NODE_TYPES.CallExpression

      return kind === 'get' || (kind !== 'set' && isCalledOrPassedToCall) ?
          value
        : null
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

/**
 * Computes the parent of a node, skipping the type assertions around the node.
 *
 * @param node - The node that may be asserted, such as `this.a` in `this.a!`.
 * @returns The first parent that isn't a type assertion.
 */
function computeAssertedParent(
  node: TSESTree.JSXIdentifier | TSESTree.Expression | TSESTree.Property,
): TSESTree.Node {
  let typeAssertions = computeParentNodesWithTypes({
    allowedTypes: [
      AST_NODE_TYPES.TSSatisfiesExpression,
      AST_NODE_TYPES.TSNonNullExpression,
      AST_NODE_TYPES.TSTypeAssertion,
      AST_NODE_TYPES.TSAsExpression,
    ],
    consecutiveOnly: true,
    maxParent: null,
    node,
  })
  return (typeAssertions.at(-1) ?? node).parent
}

function computeAccessNodes(node: TSESTree.Node): AccessNode[] {
  if (node.type === AST_NODE_TYPES.MemberExpression) {
    return [node]
  }

  let pattern = computeAssignedPattern(node)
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

function isInstantiated(
  reference:
    TSESTree.ThisExpression | TSESTree.JSXIdentifier | TSESTree.Identifier,
): boolean {
  let parent = computeAssertedParent(reference)
  return (
    parent.type === AST_NODE_TYPES.NewExpression &&
    rangeContainsRange(parent.callee.range, reference.range)
  )
}

/**
 * Computes the variable holding the name of a member, such as `key` in `[key]`
 * and `this[key]`.
 *
 * @param memberKey - The key node and whether it is in brackets.
 * @param sourceCode - The source code object.
 * @returns The variable, `null` if it isn't declared, or `undefined` if the
 *   name doesn't come from a variable.
 */
function computeKeyVariable(
  { computed, key }: MemberKey,
  sourceCode: TSESLint.SourceCode,
): TSESLint.Scope.Variable | undefined | null {
  return computed && key.type === AST_NODE_TYPES.Identifier ?
      findVariable(sourceCode.getScope(key), key.name)
    : undefined
}

function computeSortingNodeVariable(
  { node }: SortingNodeWithoutDependencies,
  sourceCode: TSESLint.SourceCode,
): TSESLint.Scope.Variable | undefined | null {
  return 'key' in node ? computeKeyVariable(node, sourceCode) : undefined
}

function isDeclaredEarlier(
  member: SortingNodeWithoutDependencies,
  sortingNode: SortingNodeWithoutDependencies,
): boolean {
  return member.node.range[0] < sortingNode.node.range[0]
}
