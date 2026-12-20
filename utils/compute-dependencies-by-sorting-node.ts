import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import type { SortingNodeWithDependencies } from './sort-nodes-by-dependencies'

import { computeDeepScopeReferences } from './compute-deep-scope-references'
import { rangeContainsRange } from './range-contains-range'

export type ShouldIgnoreIdentifierComputer<T> = (parameters: {
  identifier: TSESTree.JSXIdentifier | TSESTree.Identifier
  referencingSortingNode: T
  referencedSortingNode: T
}) => boolean
export type AdditionalIdentifierDependenciesComputer<T> = (parameters: {
  reference: TSESLint.Scope.Reference
  referencingSortingNode: T
}) => T[]
export type ShouldIgnoreSortingNodeComputer<T> = (sortingNode: T) => boolean

/**
 * Compute the list of dependencies for each sorting node.
 *
 * @param params - The parameters object.
 * @param params.additionalIdentifierDependenciesComputer - A function to
 *   compute additional dependencies for an identifier.
 * @param params.shouldIgnoreSortingNodeComputer - A function to determine if a
 *   sorting node should be ignored.
 * @param params.shouldIgnoreIdentifierComputer - A function to determine if an
 *   identifier should be ignored.
 * @param params.sortingNodes - The sorting nodes to compute dependencies for.
 * @param params.sourceCode - The source code object.
 * @returns A map of sorting nodes to their dependencies.
 */
export function computeDependenciesBySortingNode<
  Node extends TSESTree.Node,
  T extends Pick<
    SortingNodeWithDependencies<Node>,
    'implicitDecorators' | 'dependencyNames' | 'node'
  >,
>({
  additionalIdentifierDependenciesComputer,
  shouldIgnoreSortingNodeComputer,
  shouldIgnoreIdentifierComputer,
  sortingNodes,
  sourceCode,
}: {
  additionalIdentifierDependenciesComputer?: AdditionalIdentifierDependenciesComputer<T>
  shouldIgnoreSortingNodeComputer?: ShouldIgnoreSortingNodeComputer<T>
  shouldIgnoreIdentifierComputer?: ShouldIgnoreIdentifierComputer<T>
  sourceCode: TSESLint.SourceCode
  sortingNodes: T[]
}): Map<T, T[]> {
  let returnValue = new Map<T, T[]>()

  let references = computeDeepScopeReferences(
    sortingNodes.flatMap(({ implicitDecorators, node }) => [
      ...(implicitDecorators ?? []),
      node,
    ]),
    sourceCode,
  )

  for (let reference of references) {
    let { identifier, resolved } = reference
    if (!resolved) {
      continue
    }

    let referencingSortingNode = findSortingNodeContainingIdentifier(
      sortingNodes,
      identifier,
    )
    if (!referencingSortingNode) {
      continue
    }
    if (shouldIgnoreSortingNodeComputer?.(referencingSortingNode)) {
      continue
    }

    let referencedNodes = returnValue.get(referencingSortingNode) ?? []
    returnValue.set(referencingSortingNode, referencedNodes)

    referencedNodes.push(
      ...computeMainIdentifierDependencies({
        shouldIgnoreSortingNodeComputer,
        shouldIgnoreIdentifierComputer,
        referencingSortingNode,
        sortingNodes,
        identifier,
        resolved,
      }),
      ...(additionalIdentifierDependenciesComputer?.({
        referencingSortingNode,
        reference,
      }) ?? []),
    )
  }

  return returnValue
}

function computeMainIdentifierDependencies<
  Node extends TSESTree.Node,
  T extends Pick<SortingNodeWithDependencies<Node>, 'node'>,
>({
  shouldIgnoreSortingNodeComputer,
  shouldIgnoreIdentifierComputer,
  referencingSortingNode,
  sortingNodes,
  identifier,
  resolved,
}: {
  shouldIgnoreSortingNodeComputer:
    ShouldIgnoreSortingNodeComputer<T> | undefined
  shouldIgnoreIdentifierComputer: ShouldIgnoreIdentifierComputer<T> | undefined
  identifier: TSESTree.JSXIdentifier | TSESTree.Identifier
  resolved: TSESLint.Scope.Variable
  referencingSortingNode: T
  sortingNodes: T[]
}): T[] {
  let [firstIdentifier] = resolved.identifiers
  if (!firstIdentifier) {
    return []
  }

  let referencedSortingNode = findSortingNodeContainingIdentifier(
    sortingNodes,
    firstIdentifier,
  )
  if (!referencedSortingNode) {
    return []
  }
  if (shouldIgnoreSortingNodeComputer?.(referencedSortingNode)) {
    return []
  }

  if (referencedSortingNode === referencingSortingNode) {
    return []
  }

  if (
    shouldIgnoreIdentifierComputer?.({
      referencingSortingNode,
      referencedSortingNode,
      identifier,
    })
  ) {
    return []
  }

  return [referencedSortingNode]
}

function findSortingNodeContainingIdentifier<
  T extends Pick<SortingNodeWithDependencies, 'implicitDecorators' | 'node'>,
>(
  sortingNodes: T[],
  identifier: TSESTree.JSXIdentifier | TSESTree.Identifier,
): undefined | T {
  return sortingNodes.find(
    ({ implicitDecorators, node }) =>
      rangeContainsRange(node.range, identifier.range) ||
      implicitDecorators?.some(decorator =>
        rangeContainsRange(decorator.range, identifier.range),
      ),
  )
}
