import { type Context } from 'hono'

import renderEngine from './engine'
import pageTemplate from '/src/theme/page.html?raw';
import MarkdownIt from 'markdown-it'

// setup MarkdownIt
const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
})

// theme static assets - no one here.
const themeTextAssets = import.meta.glob<string>('/src/theme/static/**/*.{css,html,md,mjs,txt,xml}', {
    eager: true,
    query: '?raw',
    import: 'default',
})
const themeBinaryAssets = import.meta.glob<string>('/src/theme/static/**/*.{ico,png,webp}', {
    eager: true,
    query: '?inline',
    import: 'default',
})

const usersTextAssets = import.meta.glob<string>('/src/users/uploads/**/*.{css,html,md,mjs,txt,xml}', {
    eager: true,
    query: '?raw',
    import: 'default',
})
const usersBinaryAssets = import.meta.glob<string>('/src/users/uploads/**/*.{ico,png,webp}', {
    eager: true,
    query: '?inline',
    import: 'default',
})

export const pagesInMarkdown = import.meta.glob<string>('/src/users/pages/**/*.md', {
    eager: true,
    query: '?raw',
    import: 'default',
})


export const pageRequest = (c: Context) => {
    const cleanPath = c.req.path.replace(/^\/+/, '').replace(/\/+$/, '');

    // Handle root path ("") explicitly
    const targetSuffix = cleanPath ? `src/users/pages/${cleanPath}.md` : 'src/users/pages/index.md';
    const indexTargetSuffix = cleanPath ? `src/users/pages/${cleanPath}/index.md` : 'src/users/pages/index.md';

    const markdownKey = Object.keys(pagesInMarkdown).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix));

    if (!markdownKey) {
        return c.notFound() // sorry, no resources
    }

    const markdown = pagesInMarkdown[markdownKey].replace(/^[ \t]+/gm, '').trim();

    //kick out frontmatter
    const newMarkdown = markdown.replace(/^---[\s\S]*?---\s*/, '');
    const frontmatter = markdown.match(/^---([\s\S]*?)---/);

    // get metadata
    const extractedFrontmatter = frontmatter ? frontmatter[1].split('\n').reduce((acc: any, line: string) => {
        const [key, ...rest] = line.split(':');
        if (key && rest.length > 0) {
            acc[key.trim()] = rest.join(':').trim();
        }
        return acc;
    }, {}) : null;

    // got data.
    const data = {
        template: pageTemplate,
        content: {
            markdown: newMarkdown,
            html: md.render(newMarkdown),
        },
        meta: {
            url: c.req.url,
            relativeUrl: cleanPath,
            ...extractedFrontmatter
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

export const assetsUploadsHandling = (c: Context) => {
    const cleanPath = c.req.path.slice('/raysite-static/uploads/'.length).replace(/^\/+/, '') || 'index.html'

    // Target suffix to look for
    const targetSuffix = `src/users/uploads/${cleanPath}`
    const indexTargetSuffix = `src/users/uploads/${cleanPath.replace(/\/+$/, '')}/index.html`

    // Find matching key dynamically in the theme asset maps.
    const textKey = Object.keys(usersTextAssets).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix))
    const binaryKey = Object.keys(usersBinaryAssets).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix))

    if (textKey) {
        const text = usersTextAssets[textKey]
        const extension = textKey.split('.').pop() ?? ''
        const contentTypes: Record<string, string> = {
            css: 'text/css; charset=utf-8',
            html: 'text/html; charset=utf-8',
            mjs: 'text/javascript; charset=utf-8',
            txt: 'text/plain; charset=utf-8',
            xml: 'application/xml; charset=utf-8',
        }
        return c.body(text, 200, { 'Content-Type': contentTypes[extension] ?? 'text/plain; charset=utf-8' })
    }

    const dataUrl = binaryKey ? usersBinaryAssets[binaryKey] : ""
    if (!dataUrl) return c.notFound()

    const [metadata, base64] = dataUrl.split(',', 2)
    const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
}

export const themeHandler = (c: Context) => {
    const cleanPath = c.req.path.slice('/raysite-static/theme/'.length).replace(/^\/+/, '') || 'index.html'

    // Target suffix to look for
    const targetSuffix = `src/theme/static/${cleanPath}`
    const indexTargetSuffix = `src/theme/static/${cleanPath.replace(/\/+$/, '')}/index.html`

    // Find matching key dynamically in the theme asset maps.
    const textKey = Object.keys(themeTextAssets).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix))
    const binaryKey = Object.keys(themeBinaryAssets).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix))

    if (textKey) {
        const text = themeTextAssets[textKey]
        const extension = textKey.split('.').pop() ?? ''
        const contentTypes: Record<string, string> = {
            css: 'text/css; charset=utf-8',
            html: 'text/html; charset=utf-8',
            mjs: 'text/javascript; charset=utf-8',
            txt: 'text/plain; charset=utf-8',
            xml: 'application/xml; charset=utf-8',
        }
        return c.body(text, 200, { 'Content-Type': contentTypes[extension] ?? 'text/plain; charset=utf-8' })
    }

    const dataUrl = binaryKey ? themeBinaryAssets[binaryKey] : ""
    if (!dataUrl) return c.notFound()

    const [metadata, base64] = dataUrl.split(',', 2)
    const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
}

export const notFoundRequest = (c: Context) => {
    const targetSuffix = `/src/users/pages/404.md`;
    const markdown = pagesInMarkdown[targetSuffix] ?? `
        --- \n\n
        title: Page did not exist \n\n
        description: this page did nto exist anymore. \n\n
        --- \n\n
        Error 404: Page Not Found \n\n
        \n\n
        The page you are looking for does not exist. \n\n
        \n\n
        **Path: ${c.req.path}** \n\n 
        \n\n
        St. Anthony is on the way to help you.
    `.replace(/^[ \t]+/gm, '').trim();

    //kick out frontmatter
    const newMarkdown = markdown.replace(/^---[\s\S]*?---\s*/, '');
    const frontmatter = markdown.match(/^---([\s\S]*?)---/);

    // get metadata
    const extractedFrontmatter = frontmatter ? frontmatter[1].split('\n').reduce((acc: any, line: string) => {
        const [key, ...rest] = line.split(':');
        if (key && rest.length > 0) {
            acc[key.trim()] = rest.join(':').trim();
        }
        return acc;
    }, {}) : {};

    // got data.
    const data = {
        template: pageTemplate,
        content: {
            markdown: newMarkdown,
            html: md.render(newMarkdown),
        },
        meta: {
            url: c.req.url,
            relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
            ...extractedFrontmatter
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
