import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import { describe, expect, it } from 'vitest'

import type { SortingNode } from '../../types/sorting-node'

import { addSortingNodeToGroups } from '../../utils/add-sorting-node-to-groups'

describe('addSortingNodeToGroups', () => {
  it('appends to the current partition and starts a new one on partition boundaries', () => {
    let sortingNodeGroups: SortingNode[][] = [[]]
    let sourceCode = buildSourceCodeMock()
    let options = {
      partitionByComment: false,
      partitionByNewLine: true,
    }

    addSortingNodeToGroups({
      sortingNode: createNode('a', 1),
      sortingNodeGroups,
      sourceCode,
      options,
    })
    addSortingNodeToGroups({
      sortingNode: createNode('b', 2),
      sortingNodeGroups,
      sourceCode,
      options,
    })
    addSortingNodeToGroups({
      sortingNode: createNode('c', 4),
      sortingNodeGroups,
      sourceCode,
      options,
    })

    expect(sortingNodeGroups).toHaveLength(2)
    expect(sortingNodeGroups[0]![0]!.partitionId).toBe(1)
    expect(sortingNodeGroups[0]![1]!.partitionId).toBe(1)
    expect(sortingNodeGroups[1]![0]!.partitionId).toBe(2)
  })

  function buildSourceCodeMock(): TSESLint.SourceCode {
    let sourceCode: Partial<TSESLint.SourceCode> = {
      getCommentsBefore: () => [],
      lines: ['a', 'b', '', 'c'],
    }
    return sourceCode as TSESLint.SourceCode
  }

  function createNode(
    name: string,
    line: number,
  ): Omit<SortingNode, 'partitionId'> {
    let node: Partial<TSESTree.Node> = {
      loc: {
        start: { column: 0, line },
        end: { column: 1, line },
      },
      range: [line, line + 1],
    }
    return {
      node: node as TSESTree.Node,
      isEslintDisabled: false,
      group: 'unknown',
      size: 1,
      name,
    }
  }
})
