import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import database, { assets } from '#/drizzle'
import type { AppContext } from '#src/honoAppType.js'

// Serve a single media asset using its UUID and stored file extension.
// accapt any File Extension, even it it's in wrong type and encoded.
// This handler will serve the media asset regardless of its actual MIME type.
const mediaHandler = async function(c: AppContext) {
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

    const object = await env.BUCKET.get(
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

export { mediaHandler }
export default mediaHandler