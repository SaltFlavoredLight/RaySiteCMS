import { Hono } from 'hono'

import globalTemplate from '/src/theme/base.html?raw'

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

const app = new Hono()

app.get('/api/health', (c) => c.json({ ok: true }))

const extractTemplateContent = (html: string, name: string) => {
	const openingTag = `<raysite:${name}template>`
	const closingTag = `</raysite:${name}template>`
	const contentStart = html.indexOf(openingTag)
	const contentEnd = html.indexOf(closingTag, contentStart + openingTag.length)

	if (contentStart === -1 || contentEnd === -1) return undefined

	return html.slice(contentStart + openingTag.length, contentEnd)
}

const renderTheme = (html: string) => {
	const headContent = extractTemplateContent(html, 'head')
	const mainContent = extractTemplateContent(html, 'body')

	if (headContent === undefined || mainContent === undefined) return html

	return globalTemplate
		.replace('{{ raysite:head:content:HTML }}', headContent)
		.replace('{{ raysite:main:content:HTML }}', mainContent)
}

// Serve imported files from the assets folder.
app.on(['GET', 'HEAD'], '/*', (c) => {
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
		const responseText = extension === 'html' ? renderTheme(text) : text
		return c.body(responseText, 200, { 'Content-Type': contentTypes[extension] ?? 'text/plain; charset=utf-8' })
	}

	const dataUrl = binaryAssets[key] ?? binaryAssets[indexKey]
	if (!dataUrl) return c.notFound()

	const [metadata, base64] = dataUrl.split(',', 2)
	const content = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
	return c.body(content, 200, { 'Content-Type': metadata.slice(5).split(';')[0] })
})

app.notFound((c) => {
	const text = textAssets[`/assets/404.html`]
	return c.body(renderTheme(text), 200, { 'Content-Type': 'text/html; charset=utf-8' })
})

app.onError((err, c) => {
    console.error(err) 
    return c.body('500 Internal Server Error', 500, { 'Content-Type': 'text/plain; charset=utf-8' })
})

export default app