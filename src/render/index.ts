import type { Context } from 'hono'
import { markdownToHTML } from './markdown'
import renderEngine from './engine'

const gernarteHTMLRequest = function (markdown: string, c: Context, template: string) {
    const contentData = markdownToHTML(markdown)

    const settings = {
        logoPath: {
            type: 'image',
            name: 'logo.webp',
            path: '/raysite-static/uploads/logo.webp',
        },
    }

    // got data.
    const data = {
        template: template,
        content: contentData,
        meta: {
            url: c.req.url,
            relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
            ...contentData.frontmatter
        },
        settings: settings
    }

    // create HTML based on data passed in.
    const html = renderEngine(data)

    return html
}

export { gernarteHTMLRequest }