import { openGraph } from '../../utils/open-graph'

export function GET(): Response {
  return openGraph('Playground')
}
