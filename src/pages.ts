import { type Context } from 'hono'
import type { AppEnv } from './service'

import { markdownToHTML } from "./markdown"
import renderEngine from './engine'
import { isValidString, stringSwitcher } from "./isValidString"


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

export const pageRequest = async (c: Context<AppEnv>) => {
    const services = c.get('services')

    const cleanPath = c.req.path.replace(/^\/+|\/+$/g, '');

    // prevent someone XSS the URL.
    if (cleanPath.split('/').some((part) => part === '..' || part.startsWith('..'))) {
        return c.notFound();
    }

    const basePrefix = 'site/users/pages';
    const normalizedName = cleanPath.replace(/\.md$/i, '');

    const candidates = normalizedName
        ? [`${basePrefix}/${normalizedName}.md`, `${basePrefix}/${normalizedName}/index.md`]
        : [`${basePrefix}/index.md`];

    let markdownContent: string | null = null;

    for (const key of candidates) {
        const object = await services.r2.get(key);
        if (object) {
            markdownContent = await object.text();
            break;
        }
    }

    if (isValidString(markdownContent)) {
        const pageTemplateObj = await services.r2.get('site/theme/page.html')
        const pageTemplate = pageTemplateObj ? await pageTemplateObj.text() : '<div>{{content:html}}</div>'

        return c.html(gernarteHTMLRequest(markdownContent, c, pageTemplate), 200);
    } else {
        return c.notFound();
    }
};


export const notFoundRequest = async (c: Context<AppEnv>) => {
    const default404Message = `
        --- \n\n
        title: Page did not exist \n\n
        description: this page did nto exist anymore. \n\n
        --- \n\n
        Error 404: Page Not Found \n\n
        \n\n
        The page you are looking for does not exist. \n\n
        \n\n
        You can go back to [Home Page](/)
    `.replace(/^[ \t]+/gm, '').trim();

    const services = c.get('services')
    const custom404Object = await services.r2.get('site/users/pages/404.md')
    const custom404Message = custom404Object ? await custom404Object.text() : null
    const markdown = stringSwitcher(custom404Message, default404Message)

    const pageTemplateObj = await services.r2.get('site/theme/page.html')
    const pageTemplate = pageTemplateObj ? await pageTemplateObj.text() : '<div>{{content:html}}</div>'

    // temp.
    return c.html(gernarteHTMLRequest(markdown, c, pageTemplate), 404);
}
