import { type CompilerOptions, resolveModuleName, sys } from 'typescript'
import { vi } from 'vitest'

import * as readClosestTsConfigUtilities from '../../utils/tsconfig/read-closest-ts-config-by-path'

export function mockReadClosestTsConfigByPathWith(
  compilerOptions: CompilerOptions,
): void {
  vi.spyOn(
    readClosestTsConfigUtilities,
    'readClosestTsConfigByPath',
  ).mockReturnValue({
    resolveModule: (name, containingFile) =>
      resolveModuleName(name, containingFile, compilerOptions, sys)
        .resolvedModule,
    compilerOptions,
  })
}
