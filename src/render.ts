import { Hono } from 'hono'

import globalTemplate from '/src/theme/base.html?raw';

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

// system static assets I don't hae any static assets.
app.get('/raysite-static/system/*', (c) => {
    return c.notFound()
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
        const markdown = pagesInMarkdown[markdownKey];
        
        // temp.
        return c.body(markdown, 200, { 'Content-Type': 'text/markdown; charset=utf-8' });
    }

    // If not found, fallback to showing the cleanPath or a 404 message instead of an empty string
    return c.body(cleanPath ? `Not found: ${cleanPath}` : "Root index not found", 404, { 'Content-Type': 'text/plain; charset=utf-8' });
})

// #region Errors
const text404 = /* html */`<raysite:headtemplate>
    <title>Oops!! | Rayzhi</title>
    <meta name="description"
        content="A Website About Ray. Hi! This is Ray and I love to share something! you are welcome to my website!">
    <link rel="canonical" href="http://localhost:2237/"><!-- Open Graph / Social Sharing SEO -->
    <meta property="og:title" content="Oops!!">
    <meta property="og:description"
        content="A Website About Ray. Hi! This is Ray and I love to share something! you are welcome to my website!">
    <meta property="og:url" content="http://localhost:2237/">
    <style>
        .card.astro-jup77dnq {
            --bg-color-default: var(--bg-surface);
            --bg-color-border: var(--border-color);
            --text-color-default: var(--text-primary);
            --bg-color-hover: var(--bg-alt);
            --text-color-hover: inherit;
            color: var(--text-color-default);
            background-color: var(--bg-color-default);
            border: 1px solid var(--bg-color-border);
            padding: var(--spacing-md);
            border-radius: var(--border-radius);
            width: 100%;
            height: fit-content;
            transition: all .2s ease-in-out;
            transform: translateY(0);
            box-shadow: 0 6px 20px #0003
        }

        .card-content.astro-jup77dnq :not(h1, h2, h3, h4, h5, h6, a) {
            color: inherit
        }

        div.astro-jup77dnq.has-margin {
            margin-top: var(--spacing-md);
            margin-bottom: var(--spacing-md)
        }

        div.astro-jup77dnq.padding-more {
            padding-top: var(--spacing-lg);
            padding-bottom: var(--spacing-lg)
        }

        div.astro-jup77dnq.padding-none {
            padding-top: 0;
            padding-bottom: 0
        }

        div.astro-jup77dnq.padding-bottom {
            padding-top: 0
        }

        div.astro-jup77dnq.theme-dark {
            --bg-color-default: var(--text-primary);
            --bg-color-border: var(--border-color);
            --text-color-default: var(--bg-primary);
            --bg-color-hover: var(--text-muted);
            --text-color-hover: var(--bg-primary)
        }

        div.astro-jup77dnq.theme-border {
            --bg-color-default: transparent;
            --bg-color-border: var(--border-color);
            --text-color-default: inherit;
            --bg-color-hover: var(--bg-surface);
            --text-color-hover: inherit
        }

        div.astro-jup77dnq.theme-middle {
            --bg-color-default: var(--bg-alt);
            --bg-color-border: var(--border-color);
            --text-color-default: inherit;
            --bg-color-hover: var(--theme-primary);
            --text-color-hover: var(--bg-primary)
        }

        div.astro-jup77dnq.theme-bold {
            --bg-color-default: var(--theme-primary);
            --bg-color-border: var(--border-color);
            --text-color-default: var(--bg-primary);
            --bg-color-hover: var(--bg-alt);
            --text-color-hover: inherit
        }

        div.astro-jup77dnq.borderless {
            border: 0
        }

        div.astro-jup77dnq.hover-move:hover {
            transform: translateY(-4px)
        }

        div.astro-jup77dnq.hover-color:hover {
            background-color: var(--bg-color-hover);
            color: var(--text-color-hover)
        }

        div.astro-jup77dnq.hover-both:hover {
            background-color: var(--bg-color-hover);
            color: var(--text-color-hover);
            transform: translateY(-4px);
            box-shadow: 4px 10px 24px #00000059
        }

        div.astro-jup77dnq.full {
            height: 100%
        }

        .groups.astro-yqfz6d7k {
            gap: var(--spacing-md);
            padding: var(--spacing-m);
            flex-flow: row;
            justify-content: flex-start;
            display: flex
        }

        .groups.astro-yqfz6d7k.has-margin {
            margin-bottom: var(--spacing-sm)
        }

        .groups.astro-yqfz6d7k.wrap-wrap {
            flex-wrap: wrap
        }

        .groups.astro-yqfz6d7k.wrap-wrap-reverse {
            flex-wrap: wrap-reverse
        }

        .groups.astro-yqfz6d7k.vertical {
            width: var(--lengthValue);
            flex-direction: column
        }

        .groups.astro-yqfz6d7k.horizontal {
            height: var(--lengthValue);
            flex-direction: row
        }

        .groups.astro-yqfz6d7k.take-full {
            width: 100%
        }

        .groups.astro-yqfz6d7k.align-left {
            justify-content: flex-start
        }

        .groups.astro-yqfz6d7k.align-center {
            justify-content: center
        }

        .groups.astro-yqfz6d7k.align-right {
            justify-content: flex-end
        }

        .groups.astro-yqfz6d7k.align-stretch {
            justify-content: stretch
        }

        .groups.astro-yqfz6d7k.align-space-evenly {
            justify-content: space-evenly
        }

        @media (width<=600px) {
            .groups.astro-yqfz6d7k.stack {
                flex-flow: column;
                display: flex
            }
        }
    </style>
</raysite:headtemplate>
<raysite:bodytemplate>
    <h1>Oops!!</h1>
    <p><strong>There is Noting Here......</strong></p>
    <div class="card has-margin full  astro-jup77dnq">
        <div class="card-content astro-jup77dnq">
            <p><strong>The Common Reason can be:</strong></p>
            <ul>
                <li>A Typo in URL.</li>
                <li>Page have been removed.</li>
                <li>I got an error when updating.</li>
            </ul>
        </div>
    </div>
    <p>But it's OK, I can let you go back to Home Page</p>
    <div class="groups horizontal align-left has-margin stack astro-yqfz6d7k" style=""><a href="/"
            class="btn-fill no-bottom-margin"> Home Page </a></div>
    <hr>
    <p>Error Code: 404 - Not Found</p><small> Dear St. Anthony, please come around; This
        webpage is lost and cannot be found</small>
</raysite:bodytemplate>`;

app.notFound((c) => {
	return c.body(renderTheme(text404, globalTemplate) + '<p>This is from Old Tempalte</p>', 404, { 'Content-Type': 'text/html; charset=utf-8' })
})

app.onError((err, c) => {
    console.error(err) 
    return c.body('500 Internal Server Error', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})
// #endregion

export default app