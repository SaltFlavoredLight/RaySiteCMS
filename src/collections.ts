import { Hono } from 'hono'

const collectionPages = import.meta.glob<string>('/src/users/collactions/**/*.md', {
    eager: true,
    query: '?raw',
    import: 'default',
})

type CollectionPage = {
    collection: string
    slug: string
    path: string
    markdown: string
}

type MarkdownPageRenderer = (markdown: string, url: string, relativeUrl: string) => string

const pages: CollectionPage[] = Object.entries(collectionPages).flatMap(([key, markdown]) => {
    const marker = '/src/users/collactions/'
    const markerIndex = key.lastIndexOf(marker)

    if (markerIndex === -1) return []

    const path = key.slice(markerIndex + marker.length).replace(/\.md$/i, '')
    const [collection, ...slugParts] = path.split('/')

    if (!collection || slugParts.length === 0) return []

    return [{
        collection,
        slug: slugParts.join('/'),
        path,
        markdown,
    }]
})

const getTitle = (markdown: string, fallback: string) => {
    const frontmatter = markdown.trimStart().match(/^---([\s\S]*?)---/)
    const title = frontmatter?.[1].match(/^title:\s*(.+)$/m)?.[1].trim()

    return title?.replace(/^["']|["']$/g, '') || fallback
}

const escapeHtml = (value: string) => value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

export const createCollectionRoutes = (renderPage: MarkdownPageRenderer) => {
    const app = new Hono()
    const collections = [...new Set(pages.map((page) => page.collection))]

    for (const collection of collections) {
        app.get(`/${collection}`, (c) => {
            const posts = pages
                .filter((page) => page.collection === collection && page.slug !== 'index')
                .sort((left, right) => left.slug.localeCompare(right.slug))
                .map((page) => {
                    const fallback = page.slug.split('/').pop() ?? page.slug
                    const title = escapeHtml(getTitle(page.markdown, fallback))
                    const relativeUrl = page.slug.split('/').map(encodeURIComponent).join('/')

                    return `<li><a href="/${encodeURIComponent(collection)}/${relativeUrl}">${title}</a></li>`
                })
                .join('\n')
            const markdown = `---
title: ${collection.charAt(0).toUpperCase()}${collection.slice(1)}
description: Posts in the ${collection} collection.
---
<ul>
${posts}
</ul>`

            return c.html(renderPage(markdown, c.req.url, collection))
        })

        app.get(`/${collection}/*`, (c) => {
            const relativePath = c.req.path
                .slice(`/${collection}/`.length)
                .replace(/^\/+|\/+$/g, '')
            const path = `${collection}/${relativePath}`
            const page = pages.find((candidate) =>
                candidate.path === path || candidate.path === `${path}/index`,
            )

            if (!page) return c.notFound()

            return c.html(renderPage(page.markdown, c.req.url, page.path))
        })
    }

    return app
}
