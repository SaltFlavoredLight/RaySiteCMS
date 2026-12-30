import type { Context } from 'hono'
import renderEngine from '#/render/engine'
import markdownToHTML from '#/render/markdown'
import htmlRender from '#/render/html'

type Content = {
    html: string;
    style: string;
    frontmatter: Record<string, string>;
};

const gernarteHTMLRequest = function (resource: string, c: Context<{ Bindings: CloudflareBindings }>, template: string, mode: number) {

    let content: Content = {
        html: '',
        style: '',
        frontmatter: {},
    };

    // check data, 1 mean markdown, 2 mean JSON, 3 mean HTML, 4 mean markdown in JSON.
    if (mode === 1) {
        content = markdownToHTML(resource)
    } else if (mode === 2) {
        // handle JSON content - No one know how to handle it yet
    } else if (mode === 3) {
        content = htmlRender(resource)
    } else if (mode === 4) {
        // handle markdown in JSON - No one know how to handle it yet
    }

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
        content: content,
        meta: {
            url: c.req.url,
            relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
            ...content.frontmatter
        },
        settings: settings
    }

    // create HTML based on data passed in.
    const html = renderEngine(data)

    return html
}

export default gernarteHTMLRequest