import { and, eq, isNull, lte, or, sql } from 'drizzle-orm'
import { type Context } from 'hono'
import renderEngine from '#/render/engine'
import htmlRender from '#/render/html'
import markdownToHTML from '#/render/markdown'
import { pages, sites, themes } from '#/drizzle/schema'
import { createDatabase, themeTemplateData } from '#/public/database'

type PublicContext = Context<{ Bindings: CloudflareBindings }>

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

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

export const pageRequest = async (c: PublicContext) => {
    const route = c.req.path.replace(/^\/+|\/+$/g, '')

    if (
        route === '_raysite' ||
        route.startsWith('_raysite/') ||
        route.split('/').some((part) => part === '..' || part.startsWith('..'))
    ) {
        return c.notFound()
    }

    const host = new URL(c.req.url).hostname.toLowerCase().replace(/\.$/, '')
    const slug = route.replace(/\.md$/i, '') || 'index'
    const db = createDatabase(c.env.D2)

    const [site] = await db
        .select()
        .from(sites)
        .where(sql`lower(${sites.domain}) = ${host}`)
        .limit(1)

    if (!site) return c.notFound()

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

    const [theme] = await db
        .select()
        .from(themes)
        .where(eq(themes.id, site.themeId))
        .limit(1)

    if (!theme) return c.notFound()

    const baseTemplate = await c.env.BUCKET.get(
        `raysite/themes/resource/${theme.resourceName}/base.html`,
    )
    if (!baseTemplate) return c.notFound()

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
