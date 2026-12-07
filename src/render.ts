import { Hono } from 'hono'
import MarkdownIt from 'markdown-it'

import globalTemplate from '/src/theme/base.html?raw';
import pageTemplate from '/src/theme/page.html?raw';

// setup MarkdownIt
const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
})

const siteSettings = {
    logoPath: {
        type: 'image',
        name: 'logo.webp',
        path: '/raysite-static/uploads/logo.webp',
    },
    theme: 'green'
}

// #region Template Rendering Engine
const renderDynamicTemplate = (template: string, data: any) => {
    return template.replace(/\{\{([\s\S]*?)\}\}/g, (match, pathString) => {
        const keys = pathString.split(':').map((k: string) => k.trim());
        let current = data;

        // Skip 'raysite' namespace prefix if it's not a root key
        if (keys.length > 0 && current && !(keys[0] in current) && keys[0].toLowerCase() === 'raysite') {
            keys.shift();
        }

        for (const key of keys) {
            if (current == null) return '';

            // Case-insensitive fallback match (e.g., 'HTML' vs 'html')
            let targetKey = key;
            if (!(key in current)) {
                const matched = Object.keys(current).find(k => k.toLowerCase() === key.toLowerCase());
                if (matched) targetKey = matched;
            }

            current = current[targetKey];
        }

        return current !== undefined && current !== null ? current : '';
    });
}
// #endregion

const extractTemplateContent = (html: string, name: string) => {
    const openingTag = `<raysite:${name}template>`
    const closingTag = `</raysite:${name}template>`
    const contentStart = html.indexOf(openingTag)
    const contentEnd = html.indexOf(closingTag, contentStart + openingTag.length)

    if (contentStart === -1 || contentEnd === -1) return undefined

    return html.slice(contentStart + openingTag.length, contentEnd)
}

const renderTheme = (html: string, globalTemplate: string) => {
    const headContent = extractTemplateContent(html, 'head')
    const mainContent = extractTemplateContent(html, 'body')

    if (headContent === undefined || mainContent === undefined) return html

    // Build the object tree matching your schema format from the extracted strings
    const pageData = {
        head: {
            content: { html: headContent }
        },
        main: {
            content: { html: mainContent }
        },
        settings: {
            logoPath: {
                type: 'image',
                name: 'logo.webp',
                path: '/raysite-static/uploads/logo.webp',
            },
            theme: 'green'
        }
    }
    // Run through the new dynamic template engine
    return renderDynamicTemplate(globalTemplate, pageData)
}


/* ----------------------------------------
 * Get Hono App Instance to start!!!!
 * ---------------------------------------- */

const app = new Hono()

// system static assets
app.get('/raysite-static/system/*', (c) => {
    return c.notFound() // There have no System Static Assets - and it maybe will never have system assets.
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

app.get('/raysite-static/theme/*', (c) => {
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
        const responseText = extension === 'html' ? renderTheme(text, globalTemplate) : text
        return c.body(responseText, 200, { 'Content-Type': contentTypes[extension] ?? 'text/plain; charset=utf-8' })
    }

    const dataUrl = binaryKey ? themeBinaryAssets[binaryKey] : ""
    if (!dataUrl) return c.notFound()

    const [metadata, base64] = dataUrl.split(',', 2)
    const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
})

// user uploads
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

app.get('/raysite-static/uploads/*', (c) => {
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
        const responseText = extension === 'html' ? renderTheme(text, globalTemplate) : text
        return c.body(responseText, 200, { 'Content-Type': contentTypes[extension] ?? 'text/plain; charset=utf-8' })
    }

    const dataUrl = binaryKey ? usersBinaryAssets[binaryKey] : ""
    if (!dataUrl) return c.notFound()

    const [metadata, base64] = dataUrl.split(',', 2)
    const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
})

// all other route - place holder right now.\
const pagesInMarkdown = import.meta.glob<string>('/src/users/pages/**/*.md', {
    eager: true,
    query: '?raw',
    import: 'default',
})

app.get('/*', (c) => {
    const cleanPath = c.req.path.replace(/^\/+/, '').replace(/\/+$/, '');

    // Handle root path ("") explicitly
    const targetSuffix = cleanPath ? `src/users/pages/${cleanPath}` : 'src/users/pages/index.md';
    const indexTargetSuffix = cleanPath ? `src/users/pages/${cleanPath}/index.md` : 'src/users/pages/index.md';

    const markdownKey = Object.keys(pagesInMarkdown).find(k => k.endsWith(targetSuffix) || k.endsWith(indexTargetSuffix));

    // FOUND the PAGE!
    if (markdownKey) {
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
            content: {
                markdown: newMarkdown,
                html: md.render(newMarkdown),
            },
            meta: {
                url: c.req.url,
                relativeUrl: cleanPath,
                ...extractedFrontmatter
            },
            settings: siteSettings,
        }

        // temp.
        return c.body(renderDynamicTemplate(pageTemplate, data), 200, { 'Content-Type': 'text/html; charset=utf-8' });
    }

    // If not found, fallback to showing the cleanPath or a 404 message instead of an empty string
    return c.notFound()
})

// #region Errors

app.notFound((c) => {
    const targetSuffix = `src/users/pages/404.md`;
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
        content: {
            markdown: newMarkdown,
            html: md.render(newMarkdown),
        },
        meta: {
            url: c.req.url,
            relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
            ...extractedFrontmatter
        },
        settings: siteSettings,
    }

    // temp.
    return c.html(renderDynamicTemplate(pageTemplate, data), 404);
})

app.onError((err, c) => {
    console.error(err)
    return c.body('500 Internal Server Error', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})
// #endregion

export default app