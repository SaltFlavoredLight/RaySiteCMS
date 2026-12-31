import { eq } from 'drizzle-orm'
import { assets } from '#/drizzle/schema'
import { createDatabase } from '#/public/database'
import type { AppContext } from '#/honoContextType'

// Serve a single media asset using its UUID and stored file extension.
export const mediaHandler = async (c: AppContext) => {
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
    const db = createDatabase(c.env.DATABASE)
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