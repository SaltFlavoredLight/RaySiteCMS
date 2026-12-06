import { Hono } from 'hono'

import globalTemplate from '/src/theme/base.html?raw';

// 1. Your original extraction function (kept temporarily as requested)
const extractTemplateContent = (html: string, name: string) => {
	const openingTag = `<raysite:${name}template>`
	const closingTag = `</raysite:${name}template>`
	const contentStart = html.indexOf(openingTag)
	const contentEnd = html.indexOf(closingTag, contentStart + openingTag.length)

	if (contentStart === -1 || contentEnd === -1) return undefined

	return html.slice(contentStart + openingTag.length, contentEnd)
}

// 2. The new dynamic renderer using colon-splitting and regex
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

// 3. The updated renderTheme function combining both worlds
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
            }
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


// #region assets

// Serve imported files from the assets folder.
const textAssets = import.meta.glob<string>('/assets/**/*.{css,html,md,mjs,txt,xml}', {
	eager: true,
	query: '?raw',
	import: 'default',
})
const binaryAssets = import.meta.glob<string>('/assets/**/*.{ico,png,webp}', {
	eager: true,
	query: '?inline',
	import: 'default',
})

app.get('/*', (c) => {
	const path = c.req.path
	const key = `/assets${path}`
	const indexKey = `/assets${path.replace(/\/+$/, '')}/index.html`
	const text = textAssets[key] ?? textAssets[indexKey]

	if (text !== undefined) {
		const extension = (key in textAssets ? key : indexKey).split('.').pop() ?? ''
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

	const dataUrl = binaryAssets[key] ?? binaryAssets[indexKey]
	if (!dataUrl) return c.notFound()

	const [metadata, base64] = dataUrl.split(',', 2)
	const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
	return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
})

// #endregion

// #region Errors
app.notFound((c) => {
	const text = textAssets[`/assets/404.html`]
	return c.body(renderTheme(text, globalTemplate), 200, { 'Content-Type': 'text/html; charset=utf-8' })
})

app.onError((err, c) => {
    console.error(err) 
    return c.body('500 Internal Server Error', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})
// #endregion

export default app