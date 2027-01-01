import { eq } from 'drizzle-orm'
import database, { assets } from '#/drizzle'
import type { AppContext } from '#/honoContextType'

/**
 * Hono route handler that serves a media asset binary from the storage bucket
 * based on the requested filename in `/_raysite/medias/<filename>`.
 *
 * Extracts the asset ID (`uuid`) by decoding the URL segment, blocking path
 * separators (`/` and `\`), and stripping the trailing `.extension` (if any).
 * Looks up the matching record in `assets`, retrieves the stored object at
 * `raysite/medias/content/<asset.id>.<asset.extension>`, and returns its
 * body with `Content-Type` set to `asset.mimeType`.
 *
 * Returns `404 Not Found` if the path is empty, contains path separators,
 * has invalid percent-encoding, has no matching `assets` row, or is missing
 * from `c.env.BUCKET`.
 * 
 * There have correct ways to acsess the data, or some unexpected ways to do it.
 *
 * @param c - Hono application context providing the request path and bucket binding (`c.env.BUCKET`).
 * @returns A `Response` streaming the stored asset with its `Content-Type` header, or a `404` response.
 */
// Serve a single media asset using its UUID and stored file extension.
export const mediaHandler = async (c: AppContext) => {
    // Extract a single filename from the media route.
    const rawPath = c.req.path.slice('/_raysite/medias/'.length)
    if (!rawPath || rawPath.includes('/')) return c.notFound() // RaySite never have leveled path

    // Decode and validate the media filename.
    let mediaPath: string
    try {
        mediaPath = decodeURIComponent(rawPath)
    } catch {
        return c.notFound()
    }
    if (mediaPath.includes('/') || mediaPath.includes('\\')) return c.notFound() // nice try for XSS

    const uuid = mediaPath.replace(/\.[^.]*$/, '')
    if (!uuid) return c.notFound() // no valid UUID extracted from the media path

    // Resolve the media record and serve its stored object.
    const [asset] = await database
        .select()
        .from(assets)
        .where(eq(assets.id, uuid))
        .limit(1)

    if (!asset) return c.notFound()

    const object = await c.env.BUCKET.get(
        `raysite/medias/content/${asset.id}.${asset.extension}`,
    )

    if (!object) return c.notFound() // no Object.......

    const result = object.body

    return c.body(result, {
        headers: {
            'Content-Type': asset.mimeType,
        },
    })
}
