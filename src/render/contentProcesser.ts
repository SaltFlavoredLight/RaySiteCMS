import markdownToHTML from '#/render/markdown'
import htmlRender from '#/render/html'
import isRecord from '#/utils/isRecord'

const processContent = (content: string, mode: number) => {
    if (mode === 1) return markdownToHTML(content)
    if (mode === 3) return htmlRender(content)
    if (mode === 4) {
        const parsed: unknown = JSON.parse(content)
        const json = isRecord(parsed) ? parsed : { value: parsed }
        return {
            html: '',
            style: '',
            frontmatter: {},
        }
    }

    throw new Error(`Unsupported page content mode: ${mode}`)
}

export default processContent