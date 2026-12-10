import { type Context } from 'hono'

import type { CloudflareAppEnvironment } from './storage'
import { isValidString } from "./isValidString"


type assets = string | Uint8Array | null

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


export const assetsUploadsHandling = async (c: Context<CloudflareAppEnvironment>) => {
    const cleanPath = c.req.path.slice('/raysite-static/uploads/'.length).replace(/^\/+/, '') || 'index.html'

    const storage = c.get('storage')
    let assetPath = `/src/users/uploads/${cleanPath}`
    let content = await readObjectContent(assetPath, storage)
    if (content === null) {
        assetPath = `/src/users/uploads/${cleanPath.replace(/\/+$/, '')}/index.html`
        content = await readObjectContent(assetPath, storage)
    }
    if (content === null) return c.notFound()

    const extension = assetPath.split('.').pop()?.toLowerCase() ?? ''

    if (typeof content === 'string' && textContentTypes[extension]) {
        return c.body(content, 200, { 'Content-Type': textContentTypes[extension] })
    }
    if (content instanceof Uint8Array && binaryContentTypes[extension]) {
        const body = new Uint8Array(content.byteLength)
        body.set(content)
        return c.body(body, 200, { 'Content-Type': binaryContentTypes[extension] })
    }
    return c.notFound()
}

export const themeHandler = async (c: Context<CloudflareAppEnvironment>) => {
    const cleanPath = c.req.path.slice('/raysite-static/theme/'.length).replace(/^\/+/, '') || 'index.html'

    const storage = c.get('storage')
    let assetPath = `/src/theme/static/${cleanPath}`
    let content = await readObjectContent(assetPath, storage)
    if (content === null) {
        assetPath = `/src/theme/static/${cleanPath.replace(/\/+$/, '')}/index.html`
        content = await readObjectContent(assetPath, storage)
    }
    if (content === null) return c.notFound()

    const extension = assetPath.split('.').pop()?.toLowerCase() ?? ''

    if (typeof content === 'string' && textContentTypes[extension]) {
        return c.body(content, 200, { 'Content-Type': textContentTypes[extension] })
    }
    if (content instanceof Uint8Array && binaryContentTypes[extension]) {
        const body = new Uint8Array(content.byteLength)
        body.set(content)
        return c.body(body, 200, { 'Content-Type': binaryContentTypes[extension] })
    }
    return c.notFound()
}

const readObjectContent = async (
    path: string,
    storage: CloudflareAppEnvironment['Variables']['storage'],
): Promise<assets> => {
    const object = await storage.objects.get(path)
    if (!object) return null

    const extension = path.split('.').pop()?.toLowerCase() ?? ''
    if (binaryContentTypes[extension]) {
        return new Uint8Array(await object.arrayBuffer())
    }

    return object.text()
}