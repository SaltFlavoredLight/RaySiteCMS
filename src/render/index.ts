import type { AppContext } from '#/honoContextType'
import renderEngine from '#/render/engine'
import processContent from '#/render/contentProcesser'

type Content = {
    html: string;
    style: string;
    frontmatter: Record<string, string>;
};

const gernarteHTMLRequest = function (resource: string, c: AppContext, template: string, mode: number) {

    const content = processContent(resource, mode)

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