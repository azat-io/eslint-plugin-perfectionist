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

  return baseComputeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer:
      buildAdditionalIdentifierDependenciesComputer({
        shouldIgnoreIdentifierComputer,
        dependencyDetection,
        sortingNodes,
        sourceCode,
      }),
    shouldIgnoreSortingNodeComputer:
      buildShouldIgnoreSortingNodeComputer(dependencyDetection),
    shouldIgnoreIdentifierComputer,
    sortingNodes,
    sourceCode,
  })
}

function buildAdditionalIdentifierDependenciesComputer({
  shouldIgnoreIdentifierComputer,
  dependencyDetection,
  sortingNodes,
  sourceCode,
}: {
  shouldIgnoreIdentifierComputer: ShouldIgnoreIdentifierComputer<SortModulesSortingNodeWithoutDependencies>
  sortingNodes: SortModulesSortingNodeWithoutDependencies[]
  dependencyDetection: DependencyDetection
  sourceCode: TSESLint.SourceCode
}): AdditionalIdentifierDependenciesComputer<SortModulesSortingNodeWithoutDependencies> {
  let valueReferencesByVariable = new Map<
    TSESLint.Scope.Variable,
    TSESLint.Scope.Reference[]
  >()

  return ({ referencingSortingNode, reference }) => {
    let relatedIdentifiers = [
      ...computeMemberExpressionIdentifiers(),
      ...computeQualifiedNameIdentifiers(),
    ]
    return [
      ...sortingNodes.filter(sortingNode =>
        doesSortingNodeHaveOneOfDependencyNames(
          sortingNode,
          relatedIdentifiers,
        ),
      ),
      ...computeUsedFunctionDependencies(),
    ]

    /**
     * A used function is not necessarily called, so only earlier sorting nodes
     * are dependencies, which keeps the existing order.
     *
     * @returns The sorting nodes needed by the used functions.
     */
    function computeUsedFunctionDependencies(): SortModulesSortingNodeWithoutDependencies[] {
      if (dependencyDetection === 'soft') {
        return []
      }

      let isIdentifierIgnored = shouldIgnoreIdentifierComputer({
        identifier: reference.identifier,
        referencingSortingNode,
      })
      if (isIdentifierIgnored) {
        return []
      }

      let usedVariables = new Set<TSESLint.Scope.Variable>()
      visitReferences([reference])

      let usedIdentifiers = [...usedVariables].flatMap(
        ({ identifiers }) => identifiers,
      )
      let [referencingStart] = referencingSortingNode.node.range
      let earlierSortingNodes = sortingNodes
        .filter(sortingNode => sortingNode.dependencyDetection === 'hard')
        .filter(({ node }) => node.range[0] < referencingStart)

      return earlierSortingNodes.filter(({ node }) =>
        usedIdentifiers.some(({ range }) =>
          rangeContainsRange(node.range, range),
        ),
      )

      function visitReferences(references: TSESLint.Scope.Reference[]): void {
        let variables = references
          .map(({ resolved }) => resolved)
          .filter(variable => variable !== null)
        for (let variable of variables) {
          if (usedVariables.has(variable)) {
            continue
          }
          usedVariables.add(variable)

          let declarations = variable.defs
            .map(({ node }) => node)
            .filter(
              ({ type }) =>
                type === AST_NODE_TYPES.FunctionDeclaration ||
                type === AST_NODE_TYPES.VariableDeclarator,
            )
          let valueReferences =
            valueReferencesByVariable.get(variable) ??
            computeDeepScopeReferences(declarations, sourceCode).filter(
              ({ identifier }) =>
                identifier.parent.type !== AST_NODE_TYPES.TSTypeReference,
            )
          valueReferencesByVariable.set(variable, valueReferences)

          visitReferences(valueReferences)
        }
      }
    }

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
