import { describe, expect, it } from 'vitest'

import type { SortingNodeWithDependencies } from '../../utils/sort-nodes-by-dependencies'

import { sortNodesByDependencies } from '../../utils/sort-nodes-by-dependencies'

describe('sortNodesByDependencies', () => {
  it('keeps non-circular prerequisites before circular nodes', () => {
    let alpha = createNode('Alpha', ['Beta', 'Zebra'])
    let beta = createNode('Beta', ['Alpha'])
    let zebra = createNode('Zebra')

    expect(
      sortNodesByDependencies([alpha, beta, zebra], {
        ignoreEslintDisabledNodes: false,
      }),
    ).toEqual([zebra, alpha, beta])
  })

  it('skips disabled prerequisites when requested', () => {
    let alpha = createNode('Alpha', ['Beta', 'Zebra'])
    let beta = createNode('Beta', ['Alpha'])
    let zebra = createNode('Zebra', [], true)

    expect(
      sortNodesByDependencies([alpha, beta, zebra], {
        ignoreEslintDisabledNodes: true,
      }),
    ).toEqual([alpha, beta, zebra])
  })
})

function createNode(
  name: string,
  dependencies: string[] = [],
  isEslintDisabled = false,
): SortingNodeWithDependencies {
  return {
    dependencyNames: [name],
    isEslintDisabled,
    dependencies,
  } as SortingNodeWithDependencies
}
