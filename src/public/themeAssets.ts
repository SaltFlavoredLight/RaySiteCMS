import type { AppContext } from '#/honoContextType'
import { eq } from 'drizzle-orm'
import { themes } from '#/drizzle/schema/index'
import database from '#/drizzle'
import { renderDynamicTemplate } from '#/render/engine'
import { textContentTypes, binaryContentTypes, isTextContentType, getExtension } from '#/utils/contentTypes'
import { isRecord } from '#src/utils/isRecord'

// Serve a theme resource after validating the theme and resource path.
const themeHandler = async function (c: AppContext) {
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
    const [theme] = await database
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
        const configRecord = isRecord(theme.config) ? theme.config : {}
        const themesConfig = isRecord(configRecord.themes) ? configRecord.themes : configRecord
        const tokens = isRecord(themesConfig.token)
            ? themesConfig.token
            : isRecord(themesConfig.tokens)
                ? themesConfig.tokens
                : themesConfig

        return c.body(
            renderDynamicTemplate(
                content,
                {
                    raysite: {
                        themes: {
                            token: tokens,
                        },
                    },
                }
            ),
            200,
            {
                'Content-Type': contentType,
            },
        )
    }

    return new Response(object.body, {
        headers: {
            'Content-Type': contentType,
        },
    })
}

export { themeHandler }
export default themeHandler