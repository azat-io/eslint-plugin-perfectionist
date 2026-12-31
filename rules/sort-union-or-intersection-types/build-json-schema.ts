import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'

import {
  matchesAstSelectorJsonSchema,
  buildUseConfigIfJsonSchema,
  buildCommonJsonSchemas,
} from '../../utils/json-schemas/build-common-json-schemas'
import {
  buildCustomGroupSelectorJsonSchema,
  buildCommonGroupsJsonSchemas,
} from '../../utils/json-schemas/build-common-groups-json-schemas'
import {
  partitionByCommentJsonSchema,
  partitionByNewlineJsonSchema,
} from '../../utils/json-schemas/common-partition-json-schemas'
import { allSelectors } from '../sort-union-types/types'

/**
 * Additional custom group match options JSON schema. Used by ESLint to validate
 * rule options at configuration time.
 */
let additionalCustomGroupMatchOptionsJsonSchema: Record<string, JSONSchema4> = {
  selector: buildCustomGroupSelectorJsonSchema(allSelectors),
}

export function buildJsonSchema({
  ignoreCallableTypes,
}: {
  ignoreCallableTypes: boolean
}): JSONSchema4 {
  return {
    items: {
      properties: {
        ...buildCommonJsonSchemas(),
        ...buildCommonGroupsJsonSchemas({
          additionalCustomGroupMatchProperties:
            additionalCustomGroupMatchOptionsJsonSchema,
        }),
        useConfigurationIf: buildUseConfigIfJsonSchema({
          additionalProperties: {
            matchesAstSelector: matchesAstSelectorJsonSchema,
          },
        }),
        partitionByComment: partitionByCommentJsonSchema,
        partitionByNewLine: partitionByNewlineJsonSchema,
        ...(ignoreCallableTypes && {
          ignoreCallableTypes: { type: 'boolean' },
        }),
      },
      additionalProperties: false,
      type: 'object',
    },
    uniqueItems: true,
    type: 'array',
  }
}
