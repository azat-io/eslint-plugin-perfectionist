import { describe, expect, it, vi } from 'vitest'

import { passesHasNumericKeysOnlyFilter } from '../../../utils/context-matching/passes-has-numeric-keys-only-filter'

describe('passesHasNumericKeysOnlyFilter', () => {
  it('returns true without invoking the callback when the filter is undefined', () => {
    let hasNumericKeysOnly = vi.fn(() => false)

    expect(
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnlyFilter: undefined,
        hasNumericKeysOnly,
      }),
    ).toBe(true)
    expect(hasNumericKeysOnly).not.toHaveBeenCalled()
  })

  it('matches when the filter is true or false', () => {
    expect(
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnly: () => true,
        hasNumericKeysOnlyFilter: true,
      }),
    ).toBe(true)
    expect(
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnly: () => false,
        hasNumericKeysOnlyFilter: true,
      }),
    ).toBe(false)
    expect(
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnly: () => false,
        hasNumericKeysOnlyFilter: false,
      }),
    ).toBe(true)
    expect(
      passesHasNumericKeysOnlyFilter({
        hasNumericKeysOnlyFilter: false,
        hasNumericKeysOnly: () => true,
      }),
    ).toBe(false)
  })
})
