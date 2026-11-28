import type { Modifier } from '../types'

export function computeDecoratedModifier(isDecorated: boolean): Modifier[] {
  return isDecorated ? ['decorated'] : []
}
