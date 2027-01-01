import { and, eq, isNull, lte, or, sql } from 'drizzle-orm'
import renderEngine from '#/render/engine'
import { pages, sites, themes } from '#/drizzle'
import database from '#/drizzle'
import processContent from '#/render/contentProcesser'
import type { AppContext } from '#/honoContextType'
import { isRecord } from '#src/utils/isRecord.ts'

// Resolve and render the public page for the requested host and route.
export const pageRequest = async (c: AppContext) => {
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

    // Resolve the site associated with the request host.
    const [site] = await database
        .select()
        .from(sites)
        .where(sql`lower(${sites.domain}) = ${host}`)
        .limit(1)

    if (!site) return c.notFound()

    // Load the published page matching the route and publication time.
    const [page] = await database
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
    const [theme] = await database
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
    const content = processContent(page.content, page.contentMode)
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

    const configRecord = isRecord(theme.config) ? theme.config : {}
    const themesConfig = isRecord(configRecord.themes) ? configRecord.themes : configRecord

    // Accept either the singular token key or the plural tokens key.
    const tokens = isRecord(themesConfig.token)
        ? themesConfig.token
        : isRecord(themesConfig.tokens)
            ? themesConfig.tokens
            : themesConfig

    const themeData = {
        raysite: {
            themes: {
                token: tokens,
            },
        },
    }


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
