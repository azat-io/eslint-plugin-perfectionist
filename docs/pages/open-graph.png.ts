import { openGraph } from '../utils/open-graph'

export function GET(): Response {
  return openGraph('Take Your Code to a Beauty Salon')
}
