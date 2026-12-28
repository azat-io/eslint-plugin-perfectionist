import type { TSESLint } from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/types'

import { AST_NODE_TYPES } from '@typescript-eslint/types'
import { describe, expect, it } from 'vitest'

import { computeNodeName } from '../../../rules/sort-object-types/compute-node-name'

describe('computeNodeName', () => {
  it('formats call and construct signatures by trimming trailing delimiters', () => {
    let sourceCode = buildSourceCodeMock('(value: string): void;')
    let callSignature: Partial<TSESTree.TSCallSignatureDeclaration> = {
      type: AST_NODE_TYPES.TSCallSignatureDeclaration,
    }
    let constructSignature: Partial<TSESTree.TSConstructSignatureDeclaration> =
      {
        type: AST_NODE_TYPES.TSConstructSignatureDeclaration,
      }

    expect(
      computeNodeName({
        node: callSignature as TSESTree.TypeElement,
        sourceCode,
      }),
    ).toBe('(value: string): void')
    expect(
      computeNodeName({
        node: constructSignature as TSESTree.TypeElement,
        sourceCode,
      }),
    ).toBe('(value: string): void')
  })

  function buildSourceCodeMock(text: string): TSESLint.SourceCode {
    let sourceCode: Partial<TSESLint.SourceCode> = {
      getText: () => text,
    }
    return sourceCode as TSESLint.SourceCode
  }
})
