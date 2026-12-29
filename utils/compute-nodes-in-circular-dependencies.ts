import type { SortingNodeWithDependencies } from './sort-nodes-by-dependencies'

/**
 * Detects nodes that are part of circular dependency chains.
 *
 * A node is part of a circular dependency when it depends on another node that
 * depends back on it, directly or through other nodes. Every node with a
 * matching name counts, so no member of a cycle is missed.
 *
 * Nodes that can all reach each other are found in a single depth-first search
 * (the strongly connected components of the dependency graph). Every such group
 * with more than one node is a circular dependency.
 *
 * @example
 *
 * ```ts
 * const nodes = [
 *   { name: 'A', dependencies: ['B'], dependencyNames: ['A'] },
 *   { name: 'B', dependencies: ['C'], dependencyNames: ['B'] },
 *   { name: 'C', dependencies: ['A'], dependencyNames: ['C'] },
 * ]
 * const circularNodes = computeNodesInCircularDependencies(nodes)
 * // Returns: Map from each of A, B and C to the cycle { A, B, C }
 * ```
 *
 * @template T - Type of sorting node with dependencies.
 * @param elements - Array of nodes with dependency information.
 * @returns Map from each node that participates in a circular dependency to the
 *   nodes of its cycle.
 */
export function computeNodesInCircularDependencies<
  T extends Pick<
    SortingNodeWithDependencies,
    'dependencyNames' | 'dependencies'
  >,
>(elements: T[]): Map<T, Set<T>> {
  let uniqueElements = new Set(elements)
  let elementsByDependencyName = new Map<string, T[]>()
  for (let element of uniqueElements) {
    let dependencyNames = new Set(element.dependencyNames)
    for (let dependencyName of dependencyNames) {
      let matchingElements = elementsByDependencyName.get(dependencyName) ?? []
      matchingElements.push(element)
      elementsByDependencyName.set(dependencyName, matchingElements)
    }
  }

  let cycleByElement = new Map<T, Set<T>>()
  let finishedElements = new Set<T>()
  let visitIndexByElement = new Map<T, number>()
  let lowLinkByElement = new Map<T, number>()
  let stack: T[] = []
  let nextVisitIndex = 0

  /**
   * Visits an element and its dependencies depth-first.
   *
   * A visited element that is not finished is still on the stack. Once every
   * dependency is visited, an element whose low link equals its own visit index
   * is the first visited element of its group: it and every element above it on
   * the stack form the group.
   *
   * @param element - The element to visit.
   */
  function visitElement(element: T): void {
    let visitIndex = nextVisitIndex++
    visitIndexByElement.set(element, visitIndex)
    lowLinkByElement.set(element, visitIndex)
    stack.push(element)

    let dependencies = element.dependencies.flatMap(
      dependencyName => elementsByDependencyName.get(dependencyName) ?? [],
    )
    for (let dependency of dependencies) {
      if (!visitIndexByElement.has(dependency)) {
        visitElement(dependency)
        lowLinkByElement.set(
          element,
          Math.min(
            lowLinkByElement.get(element)!,
            lowLinkByElement.get(dependency)!,
          ),
        )
      } else if (!finishedElements.has(dependency)) {
        lowLinkByElement.set(
          element,
          Math.min(
            lowLinkByElement.get(element)!,
            visitIndexByElement.get(dependency)!,
          ),
        )
      }
    }

    if (lowLinkByElement.get(element) !== visitIndex) {
      return
    }

    let group = new Set<T>()
    let groupElement: T
    do {
      groupElement = stack.pop()!
      finishedElements.add(groupElement)
      group.add(groupElement)
    } while (groupElement !== element)

    if (group.size > 1) {
      for (let cycleElement of group) {
        cycleByElement.set(cycleElement, group)
      }
    }
  }

  for (let element of uniqueElements) {
    if (!visitIndexByElement.has(element)) {
      visitElement(element)
    }
  }

  return cycleByElement
}
