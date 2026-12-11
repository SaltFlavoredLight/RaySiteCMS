import { type Context } from 'hono'

import { markdownToHTML } from "./markdown"
import renderEngine from './engine'
import type { RuntimeEnvironment } from './storage'
import pageTemplate from '/src/theme/page.html?raw';
import { stringSwitcher } from "./isValidString"


const gernarteHTMLRequest = function <E extends RuntimeEnvironment>(markdown: string, c: Context<E>) {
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
        template: pageTemplate,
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

export const pageRequest = async <E extends RuntimeEnvironment>(c: Context<E>) => {
    const cleanPath = c.req.path.replace(/^\/+/, '').replace(/\/+$/, '');
    if (cleanPath.split('/').some((part) => part === '..' || part.startsWith('..'))) {
        return c.notFound();
    }

    const candidates = cleanPath
        ? [`/src/users/pages/${cleanPath}.md`, `/src/users/pages/${cleanPath}/index.md`]
        : ['/src/users/pages/index.md'];

    let markdownContent: string | null = null;
    const storage = c.get('storage')
    for (const path of candidates) {
        const object = await storage.objects.get(path);
        if (object) {
            markdownContent = await object.text();
            break;
        }
    }

    if (typeof markdownContent !== 'string') {
        return c.notFound();
    }

    return c.html(gernarteHTMLRequest(markdownContent, c), 200);
};


export const notFoundRequest = async <E extends RuntimeEnvironment>(c: Context<E>) => {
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

    const storage = c.get('storage')
    const custom404Object = await storage.objects.get('/src/users/pages/404.md')
    const custom404Message = custom404Object ? await custom404Object.text() : null
    const markdown = stringSwitcher(custom404Message, default404Message)

    // temp.
    return c.html(gernarteHTMLRequest(markdown, c), 404);
}
