import markdownToHTML from '#/render/markdown'
import htmlRender from '#/render/html'
import isRecord from '#/utils/isRecord'
import { isValidString, stringSwitcher } from '#/utils/isString'

export interface ProcessedContent {
    html: string
    style: string
    frontmatter: Record<string, unknown>
}

const processContent = (content: unknown, mode: number): ProcessedContent => {
    // as Markdown
    if (mode === 1 && isValidString(content)) return markdownToHTML(content)
    // as JSON
    if (mode === 2 && isValidString(content)) {
        throw new Error(`JSON is not supported yet!`)
    }
    // as HTML
    if (mode === 3 && isValidString(content)) return htmlRender(content)
    // as Raw
    if (mode === 4) {
        let rawContent = content
        if (typeof content === 'string') {
            try {
                rawContent = JSON.parse(content)
            } catch {
                rawContent = null
            }
        }

        if (!isRecord(rawContent)) {
            return { html: '', style: '', frontmatter: {} }
        }

        return {
            html: stringSwitcher(rawContent.html),
            style: stringSwitcher(rawContent.style),
            frontmatter: isRecord(rawContent.frontmatter) ? rawContent.frontmatter : {},
        }
    }

    throw new Error(`Unsupported page content mode: ${mode}`)
}

export default processContent