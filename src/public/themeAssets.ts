import { eq } from 'drizzle-orm'
import { type Context } from 'hono'
import { assets, themes } from '#/drizzle/schema'
import { createDatabase, themeTemplateData } from '#/public/database'
import { renderDynamicTemplate } from '#/render/engine'

type PublicContext = Context<{ Bindings: CloudflareBindings }>

// MIME types for text-based assets served directly from the theme bucket.
const textContentTypes: Record<string, string> = {
    css: 'text/css; charset=utf-8',
    csv: 'text/csv; charset=utf-8',
    html: 'text/html; charset=utf-8',
    js: 'text/javascript; charset=utf-8',
    json: 'application/json; charset=utf-8',
    md: 'text/plain; charset=utf-8',
    mjs: 'text/javascript; charset=utf-8',
    rss: 'application/rss+xml; charset=utf-8',
    svg: 'image/svg+xml; charset=utf-8',
    txt: 'text/plain; charset=utf-8',
    xml: 'application/xml; charset=utf-8',
}

// MIME types for binary assets served directly from the theme bucket.
const binaryContentTypes: Record<string, string> = {
    aac: 'audio/aac',
    avif: 'image/avif',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    eot: 'application/vnd.ms-fontobject',
    flac: 'audio/flac',
    gif: 'image/gif',
    ico: 'image/x-icon',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    mp3: 'audio/mpeg',
    mp4: 'video/mp4',
    ogg: 'audio/ogg',
    otf: 'font/otf',
    pdf: 'application/pdf',
    png: 'image/png',
    ttf: 'font/ttf',
    wasm: 'application/wasm',
    wav: 'audio/wav',
    webm: 'video/webm',
    webp: 'image/webp',
    woff: 'font/woff',
    woff2: 'font/woff2',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    zip: 'application/zip',
}

// Read the final path segment to determine an asset's file extension.
const getExtension = (path: string) => path.split('.').pop()?.toLowerCase() ?? ''

// Detect text formats that should be rendered through the dynamic template engine.
const isTextContentType = (contentType: string) =>
    contentType.startsWith('text/') ||
    contentType === 'application/json' ||
    contentType === 'application/javascript' ||
    contentType.endsWith('+json') ||
    contentType.endsWith('+xml')

// Serve a single media asset using its UUID and stored file extension.
export const mediaHandler = async (c: PublicContext) => {
    // Extract a single filename from the media route.
    const rawPath = c.req.path.slice('/_raysite/medias/'.length)
    if (!rawPath || rawPath.includes('/')) return c.notFound()

    // Decode and validate the media filename.
    let mediaPath: string
    try {
        mediaPath = decodeURIComponent(rawPath)
    } catch {
        return c.notFound()
    }
    if (mediaPath.includes('/') || mediaPath.includes('\\')) return c.notFound()

    const uuid = mediaPath.replace(/\.[^.]*$/, '')
    if (!uuid) return c.notFound()

    // Resolve the media record and serve its stored object.
    const db = createDatabase(c.env.D2)
    const [asset] = await db.select().from(assets).where(eq(assets.id, uuid)).limit(1)
    if (!asset) return c.notFound()

    const object = await c.env.BUCKET.get(
        `raysite/medias/content/${asset.id}.${asset.extension}`,
    )
    if (!object) return c.notFound()

    return new Response(object.body, {
        headers: {
            'Content-Type': asset.mimeType,
        },
    })
}

// Serve a theme resource after validating the theme and resource path.
export const themeHandler = async (c: PublicContext) => {
    // Parse the theme ID and resource path from the route.
    const route = c.req.path.slice('/_raysite/themes/'.length)
    const [idPart, ...pathParts] = route.split('/')
    const themeId = Number(idPart)

    if (
        !Number.isInteger(themeId) ||
        pathParts.length === 0 ||
        pathParts.some((part) => !part)
    ) {
        return c.notFound()
    }

    // Decode every path segment without allowing traversal or separators.
    let decodedParts: string[]
    try {
        decodedParts = pathParts.map((part) => decodeURIComponent(part))
    } catch {
        return c.notFound()
    }

    if (decodedParts.some((part) =>
        part === '.' ||
        part === '..' ||
        part.includes('/') ||
        part.includes('\\')
    )) {
        return c.notFound()
    }

    // Resolve the theme and determine the resource's MIME type.
    const db = createDatabase(c.env.D2)
    const [theme] = await db
        .select()
        .from(themes)
        .where(eq(themes.id, themeId))
        .limit(1)

    if (!theme) return c.notFound()

    const extension = getExtension(decodedParts[decodedParts.length - 1])
    const object = await c.env.BUCKET.get(
        `raysite/themes/resource/${theme.resourceName}/${decodedParts.join('/')}`,
    )
    if (!object) return c.notFound()

    const contentType =
        textContentTypes[extension] ??
        binaryContentTypes[extension] ??
        object.httpMetadata?.contentType ??
        'application/octet-stream'

    // Render text assets through the theme template engine.
    if (textContentTypes[extension] || isTextContentType(contentType)) {
        const content = await object.text()
        return c.body(renderDynamicTemplate(content, themeTemplateData(theme.config)), 200, {
            'Content-Type': contentType,
        })
    }

    return new Response(object.body, {
        headers: {
            'Content-Type': contentType,
        },
    })
}
