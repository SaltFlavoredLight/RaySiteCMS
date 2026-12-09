import { type Context } from 'hono'

import { markdownToHTML } from "./markdown"
import renderEngine from './engine'
import storage from './storage'
import pageTemplate from '/src/theme/page.html?raw';

export const pageRequest = async (c: Context) => {
    const cleanPath = c.req.path.replace(/^\/+/, '').replace(/\/+$/, '');

    // Handle root path ("") explicitly
    const targetPath = cleanPath ? `/src/users/pages/${cleanPath}.md` : '/src/users/pages/index.md';
    const indexTargetPath = cleanPath ? `/src/users/pages/${cleanPath}/index.md` : '/src/users/pages/index.md';

    const markdownContent = await storage.objects.read(targetPath)
        ?? await storage.objects.read(indexTargetPath);

    if (typeof markdownContent !== 'string') {
        return c.notFound() // sorry, no resources
    }

    const contentData = markdownToHTML(markdownContent);

    // got data.
    const data = {
        template: pageTemplate,
        content: contentData,
        meta: {
            url: c.req.url,
            relativeUrl: cleanPath,
            ...contentData.frontmatter
        },
        settings: {
            logoPath: {
                type: 'image',
                name: 'logo.webp',
                path: '/raysite-static/uploads/logo.webp',
            },
            theme: 'green'
        },
    }

    // temp.
    return c.html(renderEngine(data), 200);
};

export const assetsUploadsHandling = async (c: Context) => {
    const cleanPath = c.req.path.slice('/raysite-static/uploads/'.length).replace(/^\/+/, '') || 'index.html'

    let assetPath = `/src/users/uploads/${cleanPath}`
    let content = await storage.objects.read(assetPath)
    if (content === null) {
        assetPath = `/src/users/uploads/${cleanPath.replace(/\/+$/, '')}/index.html`
        content = await storage.objects.read(assetPath)
    }
    if (content === null) return c.notFound()

    const extension = assetPath.split('.').pop()?.toLowerCase() ?? ''
    const textContentTypes: Record<string, string> = {
        css: 'text/css; charset=utf-8',
        html: 'text/html; charset=utf-8',
        md: 'text/plain; charset=utf-8',
        mjs: 'text/javascript; charset=utf-8',
        txt: 'text/plain; charset=utf-8',
        xml: 'application/xml; charset=utf-8',
    }
    const binaryContentTypes: Record<string, string> = {
        ico: 'image/x-icon',
        png: 'image/png',
        webp: 'image/webp',
    }

    if (typeof content === 'string' && textContentTypes[extension]) {
        return c.body(content, 200, { 'Content-Type': textContentTypes[extension] })
    }
    if (content instanceof Uint8Array && binaryContentTypes[extension]) {
        const body = new Uint8Array(content.byteLength)
        body.set(content)
        return c.body(body, 200, { 'Content-Type': binaryContentTypes[extension] })
    }
    return c.notFound()
}

export const themeHandler = async (c: Context) => {
    const cleanPath = c.req.path.slice('/raysite-static/theme/'.length).replace(/^\/+/, '') || 'index.html'

    let assetPath = `/src/theme/static/${cleanPath}`
    let content = await storage.objects.read(assetPath)
    if (content === null) {
        assetPath = `/src/theme/static/${cleanPath.replace(/\/+$/, '')}/index.html`
        content = await storage.objects.read(assetPath)
    }
    if (content === null) return c.notFound()

    const extension = assetPath.split('.').pop()?.toLowerCase() ?? ''
    const textContentTypes: Record<string, string> = {
        css: 'text/css; charset=utf-8',
        html: 'text/html; charset=utf-8',
        md: 'text/plain; charset=utf-8',
        mjs: 'text/javascript; charset=utf-8',
        txt: 'text/plain; charset=utf-8',
        xml: 'application/xml; charset=utf-8',
    }
    const binaryContentTypes: Record<string, string> = {
        ico: 'image/x-icon',
        png: 'image/png',
        webp: 'image/webp',
    }

    if (typeof content === 'string' && textContentTypes[extension]) {
        return c.body(content, 200, { 'Content-Type': textContentTypes[extension] })
    }
    if (content instanceof Uint8Array && binaryContentTypes[extension]) {
        const body = new Uint8Array(content.byteLength)
        body.set(content)
        return c.body(body, 200, { 'Content-Type': binaryContentTypes[extension] })
    }
    return c.notFound()
}

export const notFoundRequest = async (c: Context) => {
    const fallbackMarkdown = await storage.objects.read('/src/users/pages/404.md')
    const markdown = (typeof fallbackMarkdown === 'string' ? fallbackMarkdown : null) ?? `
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

    const contentData = markdownToHTML(markdown);

    // got data.
    const data = {
        template: pageTemplate,
        content: contentData,
        meta: {
            url: c.req.url,
            relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
            ...contentData.frontmatter
        },
        settings: {
            logoPath: {
                type: 'image',
                name: 'logo.webp',
                path: '/raysite-static/uploads/logo.webp',
            },
            theme: 'green'
        },
    }

    // temp.
    return c.html(renderEngine(data), 404);
}
