import type { TSESTree } from '@typescript-eslint/types'
import type { TSESLint } from '@typescript-eslint/utils'

import type {
  AdditionalIdentifierDependenciesComputer,
  ShouldIgnoreIdentifierComputer,
} from './compute-dependencies-by-sorting-node'
import type { SortingNodeWithDependencies } from './sort-nodes-by-dependencies'
import type { RegexOption } from '../types/common-options'

import { computeDependenciesBySortingNode } from './compute-dependencies-by-sorting-node'
import { isNodeInsideDeferredFunction } from './is-node-inside-deferred-function'

export function computeDependenciesOutsideDeferredFunctionsBySortingNode<
  Node extends TSESTree.Node,
  T extends Pick<SortingNodeWithDependencies<Node>, 'dependencyNames' | 'node'>,
>({
  additionalIdentifierDependenciesComputer,
  ignoreCallbackDependenciesPatterns,
  sortingNodes,
  sourceCode,
}: {
  additionalIdentifierDependenciesComputer?: AdditionalIdentifierDependenciesComputer<T>
  ignoreCallbackDependenciesPatterns: RegexOption
  sourceCode: TSESLint.SourceCode
  sortingNodes: T[]
}): Map<T, T[]> {
  let shouldIgnoreIdentifierComputer = buildShouldIgnoreIdentifierComputer()
  return computeDependenciesBySortingNode({
    additionalIdentifierDependenciesComputer: ({
      referencingSortingNode,
      reference,
    }) => {
      let { identifier } = reference
      if (
        !additionalIdentifierDependenciesComputer ||
        shouldIgnoreIdentifierComputer({ referencingSortingNode, identifier })
      ) {
        return []
      }
      return additionalIdentifierDependenciesComputer({
        referencingSortingNode,
        reference,
      })
    },
    shouldIgnoreIdentifierComputer,
    sortingNodes,
    sourceCode,
  })

  function buildShouldIgnoreIdentifierComputer(): ShouldIgnoreIdentifierComputer<T> {
    return ({ referencingSortingNode, identifier }) =>
      isNodeInsideDeferredFunction({
        maxParent: referencingSortingNode.node,
        ignoreCallbackDependenciesPatterns,
        node: identifier,
      })
  }
}
