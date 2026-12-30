import type { Mock } from 'vitest'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

import type { getNativeTypescriptApi as testedFunction } from '../../../utils/tsconfig/get-native-typescript-api'

let mockCreateRequire: Mock<(moduleId: string) => unknown> = vi.fn()

/**
 * A bare mock function does not carry `Require`'s own members.
 */
let mockRequire: unknown = mockCreateRequire

vi.mock(import('node:module'), _ => ({
  createRequire: (_path: string | URL) => mockRequire as NodeJS.Require,
}))

describe('getNativeTypescriptApi', () => {
  let getNativeTypescriptApi: typeof testedFunction

  let startApi: Mock<() => void> = vi.fn()

  let sendRequest: Mock<() => void> = vi.fn()

  beforeEach(async () => {
    vi.resetAllMocks()
    vi.resetModules()
    ;({ getNativeTypescriptApi } =
      await import('../../../utils/tsconfig/get-native-typescript-api'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts the api once', () => {
    mockCreateRequire.mockReturnValue({ API: createApiClass() })

    let api = getNativeTypescriptApi()

    expect(api).not.toBeNull()
    expect(getNativeTypescriptApi()).toBe(api)
    expect(startApi).toHaveBeenCalledExactlyOnceWith()
    expect(mockCreateRequire).toHaveBeenCalledExactlyOnceWith('typescript/sync')
  })

  it('returns null and tries once when typescript has no such api', () => {
    mockCreateRequire.mockImplementation(() => {
      throw new Error('Package subpath is not defined')
    })

    expect(getNativeTypescriptApi()).toBeNull()
    expect(getNativeTypescriptApi()).toBeNull()
    expect(mockCreateRequire).toHaveBeenCalledExactlyOnceWith('typescript/sync')
  })

  it('returns null and tries once when the api fails to start', () => {
    startApi.mockImplementation(() => {
      throw new Error('Could not obtain pipe file descriptors')
    })
    mockCreateRequire.mockReturnValue({ API: createApiClass() })

    expect(getNativeTypescriptApi()).toBeNull()
    expect(getNativeTypescriptApi()).toBeNull()
    expect(startApi).toHaveBeenCalledExactlyOnceWith()
  })

  it('returns null and tries once when the process of the api ends', () => {
    sendRequest.mockImplementation(() => {
      throw new Error('Unexpected EOF while reading from child process')
    })
    mockCreateRequire.mockReturnValue({ API: createApiClass() })

    expect(getNativeTypescriptApi()).toBeNull()
    expect(getNativeTypescriptApi()).toBeNull()
    expect(startApi).toHaveBeenCalledExactlyOnceWith()
  })

  it("doesn't start the api in bun", () => {
    vi.stubGlobal('Bun', {})
    mockCreateRequire.mockReturnValue({ API: createApiClass() })

    expect(getNativeTypescriptApi()).toBeNull()
    expect(startApi).not.toHaveBeenCalled()
  })

  it("doesn't start the api when it lacks a required method", () => {
    mockCreateRequire.mockReturnValue({
      API: createApiClass(['readConfigFile']),
    })

    expect(getNativeTypescriptApi()).toBeNull()
    expect(startApi).not.toHaveBeenCalled()
  })

  /**
   * As in TypeScript, the methods are on the prototype.
   *
   * @param methods - Names of the methods that the class has.
   * @returns A class that calls `startApi` when it's created.
   */
  function createApiClass(
    methods = [
      'parseJsonConfigFileContent',
      'createModuleResolver',
      'readConfigFile',
    ],
  ): new () => object {
    class ApiDouble {
      public constructor() {
        startApi()
      }
    }
    for (let method of methods) {
      Object.defineProperty(ApiDouble.prototype, method, { value: sendRequest })
    }
    return ApiDouble
  }
})
