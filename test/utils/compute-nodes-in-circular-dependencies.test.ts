import { describe, expect, it } from 'vitest'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

import { computeNodesInCircularDependencies } from '../../utils/compute-nodes-in-circular-dependencies'

describe('computeNodesInCircularDependencies', () => {
  it('returns nodes in circular dependencies', () => {
    let nodeA = createTestNode('a')
    let nodeB = createTestNode('b')
    let nodeC = createTestNode('c')
    let nodeD = createTestNode('d')
    let nodeE = createTestNode('e')
    let nodeF = createTestNode('f')
    let nodeG = createTestNode('g')
    let nodeH = createTestNode('h')
    linkNodes([nodeA, nodeB, nodeC, nodeA])
    linkNodes([nodeD, nodeE])
    linkNodes([nodeF, nodeA])
    linkNodes([nodeC, nodeG])
    linkNodes([nodeC, nodeH, nodeA])

    expect(
      computeCycleMembers([
        nodeA,
        nodeB,
        nodeC,
        nodeD,
        nodeE,
        nodeF,
        nodeG,
        nodeH,
      ]),
    ).toEqual(new Set([nodeA, nodeB, nodeC, nodeH]))
  })

  it('ignores self references even when nodes and names are repeated', () => {
    let node = createTestNode('a')
    node.dependencyNames.push('a')
    node.dependencies.push('a')

    expect(computeCycleMembers([node, node])).toEqual(new Set())
  })

  it('follows every matching node other than the current node', () => {
    let nodeA = createTestNode('shared')
    let nodeB = createTestNode('shared')
    let nodeC = createTestNode('shared')
    nodeA.dependencyNames.push('shared')
    nodeA.dependencies.push('shared')
    nodeB.dependencies.push('shared')
    nodeC.dependencies.push('shared')

    expect(computeCycleMembers([nodeA, nodeA, nodeB, nodeC])).toEqual(
      new Set([nodeA, nodeB, nodeC]),
    )
  })

  it('finds a cycle reached from a node that was already visited', () => {
    let nodeA = createTestNode('a')
    let nodeB = createTestNode('b')
    let nodeC = createTestNode('c')
    linkNodes([nodeA, nodeB, nodeA])
    linkNodes([nodeA, nodeC, nodeB])

    expect(computeCycleMembers([nodeA, nodeB, nodeC])).toEqual(
      new Set([nodeA, nodeB, nodeC]),
    )
  })

  function createTestNode(name: string): SortingNodeWithDependencies {
    return {
      dependencies: [] as string[],
      dependencyNames: [name],
      name,
    } as SortingNodeWithDependencies
  }
})

function linkNodes(linkedNodes: SortingNodeWithDependencies[]): void {
  for (let i = 0; i < linkedNodes.length - 1; i++) {
    let node = linkedNodes[i]!
    let nextNode = linkedNodes[i + 1]!
    if (!node.dependencies.includes(nextNode.name)) {
      node.dependencies.push(nextNode.name)
    }
  }
}

function computeCycleMembers(
  nodes: SortingNodeWithDependencies[],
): Set<SortingNodeWithDependencies> {
  return new Set(computeNodesInCircularDependencies(nodes).keys())
}
