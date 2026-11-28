import { createMarkdownEndpoint } from '../../utils/create-markdown-endpoint'

export const { getStaticPaths, GET } = createMarkdownEndpoint('guide')
