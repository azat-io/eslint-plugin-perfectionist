import type { TSESTree } from '@typescript-eslint/types'

import type { SortingNode } from '../types/sorting-node'

import { computeNodesInCircularDependencies } from './compute-nodes-in-circular-dependencies'

/**
 * Sorting node enhanced with dependency information.
 *
 * Extends the base SortingNode with arrays tracking what this node depends on
 * and what it represents as a dependency.
 *
 * @template Node - Type of the AST node.
 */
export interface SortingNodeWithDependencies<
  Node extends TSESTree.Node = TSESTree.Node,
> extends SortingNode<Node> {
  dependencyNames: string[]
  dependencies: string[]
}

/**
 * Additional options for dependency-based sorting.
 */
interface ExtraOptions {
  /**
   * Whether to exclude ESLint-disabled nodes from dependency resolution.
   */
  ignoreEslintDisabledNodes: boolean
}

/**
 * Returns nodes topologically sorted by their dependencies.
 *
 * @param nodes - The nodes to sort.
 * @param [extraOptions] - Additional sorting options.
 * @returns The nodes sorted in topological order.
 */
/**
 * Sorts nodes using topological sorting based on their dependencies.
 *
 * Implements a depth-first search algorithm to ensure that dependencies appear
 * before the nodes that depend on them. This is important for maintaining
 * logical order in code where some elements reference others.
 *
 * A dependency on a node involved in a circular dependency counts as a
 * dependency on every node of its cycle, as any of them can be reached through
 * it. Such dependencies are only followed when the node comes first in the
 * source code: working code already satisfies them, while ordering by a
 * dependency pointing forward in a cycle could break the code.
 *
 * @example
 *
 * ```ts
 * // TypeScript interfaces with inheritance
 * const nodes = [
 *   {
 *     name: 'AdminUser',
 *     dependencies: ['AdminUser'],
 *     dependencyNames: ['User'],
 *   },
 *   { name: 'User', dependencies: ['User'], dependencyNames: [] },
 *   {
 *     name: 'GuestUser',
 *     dependencies: ['GuestUser'],
 *     dependencyNames: ['User'],
 *   },
 * ]
 * sortNodesByDependencies(nodes)
 * // Returns: [User, AdminUser, GuestUser]
 * // User must come first as others depend on it
 * ```
 *
 * @example
 *
 * ```ts
 * // React components with hook dependencies
 * const nodes = [
 *   {
 *     name: 'MyComponent',
 *     dependencies: ['MyComponent'],
 *     dependencyNames: ['useAuth', 'useData'],
 *   },
 *   {
 *     name: 'useData',
 *     dependencies: ['useData'],
 *     dependencyNames: ['useApi'],
 *   },
 *   { name: 'useApi', dependencies: ['useApi'], dependencyNames: [] },
 *   { name: 'useAuth', dependencies: ['useAuth'], dependencyNames: [] },
 * ]
 * sortNodesByDependencies(nodes)
 * // Returns: [useApi, useData, useAuth, MyComponent]
 * // Hooks are ordered by their dependency chain
 * ```
 *
 * @example
 *
 * ```ts
 * // Object properties with computed values
 * const config = {
 *   baseUrl: 'https://api.example.com',
 *   apiUrl: `${this.baseUrl}/v1`, // Depends on baseUrl
 *   authUrl: `${this.apiUrl}/auth`, // Depends on apiUrl
 *   headers: {
 *     'API-Key': this.apiKey, // Depends on apiKey
 *   },
 *   apiKey: process.env.API_KEY,
 * }
 * // After sorting: baseUrl, apiKey, apiUrl, authUrl, headers
 * ```
 *
 * @template T - Type of sorting node with dependencies.
 * @param nodes - Array of nodes to sort by dependencies.
 * @param extraOptions - Additional sorting options.
 * @returns Topologically sorted array of nodes.
 */
export function sortNodesByDependencies<
  T extends Pick<
    SortingNodeWithDependencies,
    'isEslintDisabled' | 'dependencyNames' | 'dependencies' | 'node'
  >,
>(nodes: T[], extraOptions: ExtraOptions): T[] {
  let cycleByNode = computeNodesInCircularDependencies(nodes)

  let indexByNode = new Map<T, number>()
  let nodesByDependencyName = new Map<string, T[]>()
  for (let [index, node] of nodes.entries()) {
    indexByNode.set(node, index)
    let dependencyNames = new Set(node.dependencyNames)
    for (let dependencyName of dependencyNames) {
      let matchingNodes = nodesByDependencyName.get(dependencyName) ?? []
      matchingNodes.push(node)
      nodesByDependencyName.set(dependencyName, matchingNodes)
    }
  }

  let result: T[] = []
  let visitedNodes = new Set<T>()

  /**
   * Recursively visits nodes in dependency order (depth-first).
   *
   * Ensures all dependencies of a node are visited and added to the result
   * before the node itself. This creates the correct topological ordering.
   *
   * @param sortingNode - The node to visit.
   */
  function visitNode(sortingNode: T): void {
    if (visitedNodes.has(sortingNode)) {
      return
    }

    let dependencyNodes = sortingNode.dependencies
      .flatMap(dependency => nodesByDependencyName.get(dependency) ?? [])
      .filter(node => node !== sortingNode)
      .flatMap(node => [...(cycleByNode.get(node) ?? [node])])
      .filter(
        node =>
          !cycleByNode.has(node) ||
          node.node.range[0] < sortingNode.node.range[0],
      )
      .toSorted((a, b) => indexByNode.get(a)! - indexByNode.get(b)!)

    for (let dependencyNode of dependencyNodes) {
      if (
        !extraOptions.ignoreEslintDisabledNodes ||
        !dependencyNode.isEslintDisabled
      ) {
        visitNode(dependencyNode)
      }
    }
    visitedNodes.add(sortingNode)
    result.push(sortingNode)
  }

  for (let node of nodes) {
    visitNode(node)
  }

  return result
}
