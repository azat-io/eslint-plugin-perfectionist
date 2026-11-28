import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'

import { buildRegexJsonSchema } from './build-common-json-schemas'
import { regexScopes } from '../../types/scoped-regex-option'

export let scopedRegexJsonSchema: JSONSchema4 = buildRegexJsonSchema({
  additionalProperties: {
    scope: {
      enum: [...regexScopes],
      type: 'string',
    },
  },
})
