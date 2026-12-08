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

const getTags = (markdown: string) => {
    const frontmatter = markdown.trimStart().match(/^---([\s\S]*?)---/)
    if (!frontmatter) return []

    const tags: string[] = []
    let readingTags = false
    const addTag = (value: string) => {
        const tag = value.trim().replace(/^["']|["']$/g, '')
        if (tag && !tags.includes(tag)) tags.push(tag)
    }

    for (const line of frontmatter[1].split(/\r?\n/)) {
        const tagField = line.match(/^tags\s*:\s*(.*)$/i)

        if (tagField) {
            const inlineTags = tagField[1].trim()
            readingTags = inlineTags.length === 0

            if (inlineTags.startsWith('[') && inlineTags.endsWith(']')) {
                inlineTags.slice(1, -1).split(',').forEach(addTag)
            } else if (inlineTags) {
                addTag(inlineTags)
            }

            continue
        }

        if (readingTags) {
            const listItem = line.match(/^\s+-\s*(.*?)\s*$/)
            if (listItem) {
                addTag(listItem[1])
            } else if (line.trim() && !/^\s/.test(line)) {
                readingTags = false
            }
        }
    }

    return tags
}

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

const tagSlug = (tag: string) => tag
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export const createCollectionRoutes = (renderPage: MarkdownPageRenderer) => {
    const app = new Hono()
    const collections = [...new Set(pages.map((page) => page.collection))]
    const tags = new Map<string, { name: string; posts: CollectionPage[] }>()

    for (const page of pages) {
        for (const name of getTags(page.markdown)) {
            const slug = tagSlug(name)
            if (!slug) continue

            const tag = tags.get(slug) ?? { name, posts: [] }
            if (!tag.posts.includes(page)) tag.posts.push(page)
            tags.set(slug, tag)
        }
    }

    const tagLink = (name: string) => {
        const slug = tagSlug(name)
        return `<a href="/tag/${encodeURIComponent(slug)}">${escapeHtml(name)}</a>`
    }

    app.get('/tag', (c) => {
        const tagList = [...tags.entries()]
            .sort((left, right) => left[1].name.localeCompare(right[1].name))
            .map(([slug, tag]) =>
                `<li><a href="/tag/${encodeURIComponent(slug)}">${escapeHtml(tag.name)}</a> (${tag.posts.length})</li>`,
            )
            .join('\n')
        const markdown = `---
title: Tags
description: Browse posts by tag.
---
<ul>
${tagList}
</ul>`

        return c.html(renderPage(markdown, c.req.url, 'tag'))
    })

    for (const [slug, tag] of tags) {
        app.get(`/tag/${slug}`, (c) => {
            const title = escapeHtml(tag.name)
            const postList = tag.posts
                .map((page) => {
                    const fallback = page.slug.split('/').pop() ?? page.slug
                    const title = escapeHtml(getTitle(page.markdown, fallback))
                    const relativeUrl = page.slug.split('/').map(encodeURIComponent).join('/')

                    return `<li><a href="/${encodeURIComponent(page.collection)}/${relativeUrl}">${title}</a></li>`
                })
                .join('\n')
            const markdown = `---
title: ${title}
description: Posts tagged ${title}.
---
<ul>
${postList}
</ul>`

            return c.html(renderPage(markdown, c.req.url, `tag/${slug}`))
        })
    }

    for (const collection of collections) {
        app.get(`/${collection}`, (c) => {
            const posts = pages
                .filter((page) => page.collection === collection && page.slug !== 'index')
                .sort((left, right) => left.slug.localeCompare(right.slug))
                .map((page) => {
                    const fallback = page.slug.split('/').pop() ?? page.slug
                    const title = escapeHtml(getTitle(page.markdown, fallback))
                    const relativeUrl = page.slug.split('/').map(encodeURIComponent).join('/')
                    const postTags = getTags(page.markdown)
                        .map(tagLink)
                        .join(', ')

                    return `<li><a href="/${encodeURIComponent(collection)}/${relativeUrl}">${title}</a>${postTags ? ` <span>(${postTags})</span>` : ''}</li>`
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

            const postTags = getTags(page.markdown)
                .map(tagLink)
                .join(', ')
            const markdown = postTags
                ? `${page.markdown}\n\n<p class="tags">Tags: ${postTags}</p>`
                : page.markdown

            return c.html(renderPage(markdown, c.req.url, page.path))
        })
    }

    return app
}
