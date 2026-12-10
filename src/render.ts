import { type Context } from 'hono'

import { markdownToHTML } from "./markdown"
import renderEngine from './engine'
import storage from './storage'
import pageTemplate from '/src/theme/page.html?raw';
import { isValidString, stringSwitcher } from "./isValidString"


type assets = string | Uint8Array | null


const gernarteHTMLRequest = function (markdown: string, c: Context) {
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

const textContentTypes: Record<string, string> = {
    css: 'text/css; charset=utf-8',
    csv: 'text/csv; charset=utf-8',
    html: 'text/html; charset=utf-8',
    js: 'text/javascript; charset=utf-8',
    json: 'application/json; charset=utf-8',
    md: 'text/plain; charset=utf-8',
    mjs: 'text/javascript; charset=utf-8',
    rss: 'application/rss+xml; charset=utf-8',
    svg: 'image/svg+xml; charset=utf-8',
    txt: 'text/plain; charset=utf-8',
    xml: 'application/xml; charset=utf-8',
}

const binaryContentTypes: Record<string, string> = {
    aac: 'audio/aac',
    avif: 'image/avif',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    eot: 'application/vnd.ms-fontobject',
    flac: 'audio/flac',
    gif: 'image/gif',
    ico: 'image/x-icon',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    mp3: 'audio/mpeg',
    mp4: 'video/mp4',
    ogg: 'audio/ogg',
    otf: 'font/otf',
    pdf: 'application/pdf',
    png: 'image/png',
    ttf: 'font/ttf',
    wasm: 'application/wasm',
    wav: 'audio/wav',
    webm: 'video/webm',
    webp: 'image/webp',
    woff: 'font/woff',
    woff2: 'font/woff2',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    zip: 'application/zip',
}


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



export const pageRequest = async (c: Context) => {
    const cleanPath = c.req.path.replace(/^\/+/, '').replace(/\/+$/, '');
    if (cleanPath.split('/').some((part) => part === '..' || part.startsWith('..'))) {
        return c.notFound();
    }

    const candidates = cleanPath
        ? [`/src/users/pages/${cleanPath}.md`, `/src/users/pages/${cleanPath}/index.md`]
        : ['/src/users/pages/index.md'];

    let markdownContent: string | null = null;
    for (const path of candidates) {
        const content = await storage.objects.read(path);
        if (typeof content === 'string') {
            markdownContent = content;
            break;
        }
    }

    if (typeof markdownContent !== 'string') {
        return c.notFound();
    }

    return c.html(gernarteHTMLRequest(markdownContent, c), 200);
};


export const notFoundRequest = async (c: Context) => {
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

    const custom404Message = await storage.objects.read('/src/users/pages/404.md')
    const markdown = stringSwitcher(custom404Message, default404Message)

    // temp.
    return c.html(gernarteHTMLRequest(markdown, c), 404);
}
