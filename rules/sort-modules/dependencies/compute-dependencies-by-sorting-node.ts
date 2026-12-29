import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import { AST_NODE_TYPES } from '@typescript-eslint/types'

import type {
  AdditionalIdentifierDependenciesComputer,
  ShouldIgnoreSortingNodeComputer,
  ShouldIgnoreIdentifierComputer,
} from '../../../utils/compute-dependencies-by-sorting-node'
import type { DependencyDetection } from '../types'

import {
  type SortModulesSortingNodeWithoutDependencies,
  isIdentifierInDecoratorMetadataTypePosition,
} from './is-identifier-in-decorator-metadata-type-position'
import { computeDependenciesBySortingNode as baseComputeDependenciesBySortingNode } from '../../../utils/compute-dependencies-by-sorting-node'
import { doesSortingNodeHaveOneOfDependencyNames } from '../../../utils/does-sorting-node-have-one-of-dependency-names'
import { computeParentNodesWithTypes } from '../../../utils/compute-parent-nodes-with-types'
import { computeDeepScopeReferences } from '../../../utils/compute-deep-scope-references'
import { UnreachableCaseError } from '../../../utils/unreachable-case-error'
import { isPropertyOrAccessorNode } from '../is-property-or-accessor-node'
import { rangeContainsRange } from '../../../utils/range-contains-range'
import { getNodeDecorators } from '../../../utils/get-node-decorators'
import { isArrowFunctionNode } from '../is-arrow-function-node'

type HardDependencyDetectionParameters = {
  emitDecoratorMetadata: boolean
  dependencyDetection: 'hard'
} & CommonParameters
type SoftDependencyDetectionParameters = {
  emitDecoratorMetadata?: never
  dependencyDetection: 'soft'
} & CommonParameters
interface CommonParameters {
  sortingNodes: SortModulesSortingNodeWithoutDependencies[]
  sourceCode: TSESLint.SourceCode
}
type FunctionNode =
  | TSESTree.ArrowFunctionExpression
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression
type Parameters =
  SoftDependencyDetectionParameters | HardDependencyDetectionParameters

export function computeDependenciesBySortingNode({
  emitDecoratorMetadata,
  dependencyDetection,
  sortingNodes,
  sourceCode,
}: Parameters): Map<
  SortModulesSortingNodeWithoutDependencies,
  SortModulesSortingNodeWithoutDependencies[]
> {
  let shouldIgnoreIdentifierComputer = buildShouldIgnoreIdentifierComputer({
    emitDecoratorMetadata,
    dependencyDetection,
    sortingNodes,
  })

  let dependenciesBySortingNode = baseComputeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer:
      buildAdditionalIdentifierDependenciesComputer({ sortingNodes }),
    shouldIgnoreSortingNodeComputer:
      buildShouldIgnoreSortingNodeComputer(dependencyDetection),
    shouldIgnoreIdentifierComputer,
    sortingNodes,
    sourceCode,
  })
  if (dependencyDetection === 'soft') {
    return dependenciesBySortingNode
  }

  addDependenciesOfUsedFunctions({
    shouldIgnoreIdentifierComputer,
    dependenciesBySortingNode,
    sortingNodes,
    sourceCode,
  })
  return dependenciesBySortingNode
}

/**
 * Adds the sorting nodes needed by the functions that a class or an enum uses
 * when it is defined.
 *
 * Function declarations are hoisted and never need to be sorted themselves, but
 * the classes and enums they use must be defined before they are called. As a
 * function that is used is not necessarily called, these dependencies only keep
 * the existing order: the needed sorting node must already be placed earlier,
 * and must not itself depend on the sorting node that uses the function.
 *
 * @param params - The parameters object.
 * @param params.shouldIgnoreIdentifierComputer - Tells which identifiers are
 *   not evaluated when a sorting node is defined or a function is called.
 * @param params.dependenciesBySortingNode - The dependencies to complete.
 * @param params.sortingNodes - The sorting nodes of the module.
 * @param params.sourceCode - The source code object.
 */
function addDependenciesOfUsedFunctions({
  shouldIgnoreIdentifierComputer,
  dependenciesBySortingNode,
  sortingNodes,
  sourceCode,
}: {
  dependenciesBySortingNode: Map<
    SortModulesSortingNodeWithoutDependencies,
    SortModulesSortingNodeWithoutDependencies[]
  >
  shouldIgnoreIdentifierComputer: ShouldIgnoreIdentifierComputer<SortModulesSortingNodeWithoutDependencies>
  sortingNodes: SortModulesSortingNodeWithoutDependencies[]
  sourceCode: TSESLint.SourceCode
}): void {
  let evaluatedVariablesByFunction = new Map<
    FunctionNode,
    TSESLint.Scope.Variable[]
  >()
  let earlierSortingNodes: SortModulesSortingNodeWithoutDependencies[] = []

  for (let sortingNode of sortingNodes) {
    if (sortingNode.dependencyDetection !== 'hard') {
      continue
    }

    if (earlierSortingNodes.length > 0) {
      let usedIdentifiers = computeIdentifiersOfUsedFunctions(sortingNode)
      let dependencies = earlierSortingNodes.filter(
        ({ node }, index) =>
          usedIdentifiers.some(identifier =>
            rangeContainsRange(node.range, identifier.range),
          ) && !isDependentOn(earlierSortingNodes[index]!, sortingNode),
      )
      dependenciesBySortingNode.set(sortingNode, [
        ...(dependenciesBySortingNode.get(sortingNode) ?? []),
        ...dependencies,
      ])
    }
    earlierSortingNodes.push(sortingNode)
  }

  function computeIdentifiersOfUsedFunctions(
    sortingNode: SortModulesSortingNodeWithoutDependencies,
  ): TSESTree.Identifier[] {
    let visitedFunctions = new Set<FunctionNode>()
    let usedVariables = computeEvaluatedVariables(sortingNode, [
      ...sortingNode.implicitDecorators!,
      sortingNode.node,
    ])
    /**
     * An interface and a class can share a name. Include all declarations, so
     * that the class stays in place when other sorting nodes move.
     */
    let identifiers = usedVariables.flatMap(variable => variable.identifiers)
    visitFunctions(usedVariables)
    return identifiers

    function visitFunctions(variables: TSESLint.Scope.Variable[]): void {
      for (let functionNode of variables.flatMap(computeFunctionNodes)) {
        if (visitedFunctions.has(functionNode)) {
          continue
        }
        visitedFunctions.add(functionNode)

        let evaluatedVariables =
          evaluatedVariablesByFunction.get(functionNode) ??
          computeEvaluatedVariables(sortingNode, [functionNode])
        evaluatedVariablesByFunction.set(functionNode, evaluatedVariables)

        identifiers.push(
          ...evaluatedVariables.flatMap(variable => variable.identifiers),
        )
        visitFunctions(evaluatedVariables)
      }
    }
  }

  function computeEvaluatedVariables(
    sortingNode: SortModulesSortingNodeWithoutDependencies,
    nodes: TSESTree.Node[],
  ): TSESLint.Scope.Variable[] {
    return computeDeepScopeReferences(nodes, sourceCode)
      .filter(
        ({ identifier }) =>
          !isInTypeQuery(identifier) &&
          !shouldIgnoreIdentifierComputer({
            referencingSortingNode: {
              ...sortingNode,
              node: nodes.at(-1)! as typeof sortingNode.node,
            },
            identifier,
          }),
      )
      .map(({ resolved }) => resolved)
      .filter(variable => !!variable)
  }

  function isDependentOn(
    sortingNode: SortModulesSortingNodeWithoutDependencies,
    dependency: SortModulesSortingNodeWithoutDependencies,
    visitedNodes = new Set<SortModulesSortingNodeWithoutDependencies>(),
  ): boolean {
    if (sortingNode === dependency) {
      return true
    }
    if (visitedNodes.has(sortingNode)) {
      return false
    }
    visitedNodes.add(sortingNode)
    let dependencies = dependenciesBySortingNode.get(sortingNode) ?? []
    return dependencies.some(node =>
      isDependentOn(node, dependency, visitedNodes),
    )
  }
}

function buildShouldIgnoreIdentifierComputer({
  emitDecoratorMetadata,
  dependencyDetection,
  sortingNodes,
}: Pick<
  Parameters,
  'emitDecoratorMetadata' | 'dependencyDetection' | 'sortingNodes'
>): ShouldIgnoreIdentifierComputer<SortModulesSortingNodeWithoutDependencies> {
  return ({ referencingSortingNode, identifier }) => {
    switch (dependencyDetection) {
      case 'soft':
        return false
      case 'hard':
        if (
          emitDecoratorMetadata &&
          isIdentifierInDecoratorMetadataTypePosition({
            sortingNodes,
            identifier,
          })
        ) {
          return false
        }

        if (
          identifier.parent.type === AST_NODE_TYPES.TSTypeReference &&
          identifier.parent.typeName === identifier
        ) {
          return true
        }

        return !isInRelevantClassContext()
      /* v8 ignore next 2 -- @preserve Exhaustive guard. */
      default:
        throw new UnreachableCaseError(dependencyDetection)
    }

    /**
     * Checks whether the identifier is evaluated when the sorting node is
     * defined. Every class element between them, including the elements of
     * nested classes, must be evaluated when its own class is defined.
     *
     * @returns True if the identifier is evaluated when the sorting node is
     *   defined.
     */
    function isInRelevantClassContext(): boolean {
      let classElements = computeParentNodesWithTypes({
        allowedTypes: [
          AST_NODE_TYPES.PropertyDefinition,
          AST_NODE_TYPES.AccessorProperty,
          AST_NODE_TYPES.MethodDefinition,
        ],
        maxParent: referencingSortingNode.node,
        consecutiveOnly: false,
        node: identifier,
      })
      return classElements.every(classElement =>
        isClassElementRelevant(classElement),
      )
    }

    function isClassElementRelevant(
      classElement:
        | TSESTree.PropertyDefinition
        | TSESTree.AccessorProperty
        | TSESTree.MethodDefinition,
    ): boolean {
      if (
        classElement.type !== AST_NODE_TYPES.MethodDefinition &&
        !isArrowFunctionNode(classElement)
      ) {
        return true
      }

      if (isEvaluatedWithClassDefinition(classElement)) {
        return true
      }

      return (
        classElement.static &&
        shouldSearchStaticMethodsAndFunctionProperties(classElement.parent)
      )
    }

    /**
     * Checks whether the identifier is in a decorator, a computed key or a
     * parameter decorator of a function class element. These parts are
     * evaluated when the class is defined, unlike the function body.
     *
     * @param classElement - The method or the arrow function property.
     * @returns True if the identifier is evaluated when the class is defined.
     */
    function isEvaluatedWithClassDefinition(
      classElement:
        | TSESTree.PropertyDefinition
        | TSESTree.AccessorProperty
        | TSESTree.MethodDefinition,
    ): boolean {
      let parameters =
        classElement.type === AST_NODE_TYPES.MethodDefinition ?
          classElement.value.params
        : []
      return [
        ...parameters.flatMap(parameter => getNodeDecorators(parameter)),
        ...getNodeDecorators(classElement),
        classElement.key,
      ].some(node => rangeContainsRange(node.range, identifier.range))
    }
  }
}

function buildAdditionalIdentifierDependenciesComputer({
  sortingNodes,
}: {
  sortingNodes: SortModulesSortingNodeWithoutDependencies[]
}): AdditionalIdentifierDependenciesComputer<SortModulesSortingNodeWithoutDependencies> {
  return ({ referencingSortingNode, reference }) => {
    let relatedIdentifiers = [
      ...computeMemberExpressionIdentifiers(),
      ...computeQualifiedNameIdentifiers(),
    ]
    return sortingNodes.filter(sortingNode =>
      doesSortingNodeHaveOneOfDependencyNames(sortingNode, relatedIdentifiers),
    )

    function computeMemberExpressionIdentifiers(): string[] {
      return computeParentNodesWithTypes({
        allowedTypes: [AST_NODE_TYPES.MemberExpression],
        maxParent: referencingSortingNode.node,
        node: reference.identifier,
        consecutiveOnly: true,
      })
        .map(node => node.property)
        .filter(property => property.type === AST_NODE_TYPES.Identifier)
        .map(property => property.name)
    }

    function computeQualifiedNameIdentifiers(): string[] {
      return computeParentNodesWithTypes({
        allowedTypes: [AST_NODE_TYPES.TSQualifiedName],
        maxParent: referencingSortingNode.node,
        node: reference.identifier,
        consecutiveOnly: true,
      }).map(node => node.right.name)
    }
  }
}

function buildShouldIgnoreSortingNodeComputer(
  dependencyDetection: DependencyDetection,
): ShouldIgnoreSortingNodeComputer<SortModulesSortingNodeWithoutDependencies> {
  return sortingNode => {
    switch (dependencyDetection) {
      case 'hard':
        return sortingNode.dependencyDetection !== 'hard'
      case 'soft':
        return false
      /* v8 ignore next 2 -- @preserve Exhaustive guard. */
      default:
        throw new UnreachableCaseError(dependencyDetection)
    }
  }
}

function computeFunctionNodes(
  variable: TSESLint.Scope.Variable,
): FunctionNode[] {
  return variable.defs
    .map(({ node }) =>
      node.type === AST_NODE_TYPES.VariableDeclarator ? node.init : node,
    )
    .filter(
      node =>
        node?.type === AST_NODE_TYPES.FunctionDeclaration ||
        node?.type === AST_NODE_TYPES.FunctionExpression ||
        node?.type === AST_NODE_TYPES.ArrowFunctionExpression,
    )
}

/**
 * Checks whether the static methods and function properties of a class can run
 * when the class is defined: the class has a static block or a static property
 * that is not an arrow function.
 *
 * @param classBody - The body of the class whose static elements are checked.
 * @returns True if static methods and function properties can run when the
 *   class is defined.
 */
function shouldSearchStaticMethodsAndFunctionProperties(
  classBody: TSESTree.ClassBody,
): boolean {
  return classBody.body.some(
    classElement =>
      classElement.type === AST_NODE_TYPES.StaticBlock ||
      (classElement.static &&
        isPropertyOrAccessorNode(classElement) &&
        !isArrowFunctionNode(classElement)),
  )
}

/**
 * Checks whether the identifier is only used in a type such as `typeof Foo` or
 * `typeof Foo.bar`.
 *
 * @param identifier - The identifier to check.
 * @returns True if the identifier is part of a type query.
 */
function isInTypeQuery(
  identifier: TSESTree.JSXIdentifier | TSESTree.Identifier,
): boolean {
  return (
    identifier.parent.type === AST_NODE_TYPES.TSTypeQuery ||
    identifier.parent.type === AST_NODE_TYPES.TSQualifiedName
  )
}
