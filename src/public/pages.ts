import { and, eq, isNull, lte, or, sql } from 'drizzle-orm'
import { type Context } from 'hono'
import renderEngine from '#/render/engine'
import htmlRender from '#/render/html'
import markdownToHTML from '#/render/markdown'
import { pages, sites, themes } from '#/drizzle/schema'
import { createDatabase, themeTemplateData } from '#/public/database'

type PublicContext = Context<{ Bindings: CloudflareBindings }>

// Check whether an unknown value is a plain object before using its properties.
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

// Convert stored page content into the shape expected by the render engine.
const renderContent = (content: string, mode: number) => {
    if (mode === 1) return markdownToHTML(content)
    if (mode === 3) return htmlRender(content)
    if (mode === 2) {
        const parsed: unknown = JSON.parse(content)
        const json = isRecord(parsed) ? parsed : { value: parsed }
        return {
            html: '',
            style: '',
            frontmatter: {},
            json,
            jsonText: content,
        }
    }

    throw new Error(`Unsupported page content mode: ${mode}`)
}

// Resolve and render the public page for the requested host and route.
export const pageRequest = async (c: PublicContext) => {
    const route = c.req.path.replace(/^\/+|\/+$/g, '')

    // Reject internal routes and traversal-like path segments.
    if (
        route === '_raysite' ||
        route.startsWith('_raysite/') ||
        route.split('/').some((part) => part === '..' || part.startsWith('..'))
    ) {
        return c.notFound()
    }

    // Derive the current host and page slug, then open the site database.
    const host = new URL(c.req.url).hostname.toLowerCase().replace(/\.$/, '')
    const slug = route.replace(/\.md$/i, '') || 'index'
    const db = createDatabase(c.env.DATABASE)

    // Resolve the site associated with the request host.
    const [site] = await db
        .select()
        .from(sites)
        .where(sql`lower(${sites.domain}) = ${host}`)
        .limit(1)

    if (!site) return c.notFound()

    // Load the published page matching the route and publication time.
    const [page] = await db
        .select()
        .from(pages)
        .where(and(
            eq(pages.siteId, site.id),
            eq(pages.slug, slug),
            eq(pages.status, 3),
            or(isNull(pages.publishedAt), lte(pages.publishedAt, new Date())),
        ))
        .limit(1)

    if (!page || site.themeId === null) return c.notFound()

    // Resolve the theme configured by the site.
    const [theme] = await db
        .select()
        .from(themes)
        .where(eq(themes.id, site.themeId))
        .limit(1)

    if (!theme) return c.notFound()

    // Load the theme's base template from the content bucket.
    const baseTemplate = await c.env.BUCKET.get(
        `raysite/themes/resource/${theme.resourceName}/base.html`,
    )
    if (!baseTemplate) return c.notFound()

    // Convert page content and assemble the template context.
    const content = renderContent(page.content, page.contentMode)
    const pageData = {
        slug: page.slug,
        title: page.title,
        description: page.description ?? '',
    }
    const metaData = {
        url: c.req.url,
        relativeUrl: c.req.path.replace(/^\/+/, '').replace(/\/+$/, ''),
        ...content.frontmatter,
        title: page.title,
        description: page.description ?? '',
    }
    const themeData = themeTemplateData(theme.config)
    const templateData = {
        template: await baseTemplate.text(),
        ...themeData,
        raysite: {
            ...themeData.raysite,
            page: pageData,
            content: {
                html: content.html,
            },
            meta: metaData,
        },
        page: pageData,
        content: {
            ...content,
            frontmatter: {
                ...content.frontmatter,
                title: page.title,
                description: page.description ?? '',
            },
        },
        meta: metaData,
        settings: {},
    }

    return c.html(renderEngine(templateData), 200)
}
