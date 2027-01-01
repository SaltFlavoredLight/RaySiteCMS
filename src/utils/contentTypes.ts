/**
 * Get the file extension from a given path.
 * Returns the extension in lowercase, or an empty string if none is found.
 * 
 * @param path The file path to extract the extension from.
 * @returns The file extension in lowercase, or an empty string if none is found.
 */
export const getExtension = (path: string) => path.split('.').pop()?.toLowerCase() ?? ''


/**
 * Text Content Types
 * Maps file extensions to their corresponding MIME types for text-based assets.
 */
export const textContentTypes: Record<string, string> = {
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

/**
 * Binary Content Types
 * Maps file extensions to their corresponding MIME types for binary assets.
 */
export const binaryContentTypes: Record<string, string> = {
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

/**
 * All Content Types
 * Combines text and binary content types into a single mapping.
 */
export const contentTypes: Record<string, string> = {
    ...textContentTypes,
    ...binaryContentTypes,
}


/**
 * Determines if a given content type is considered text-based.
 * @param contentType The MIME type to check.
 * @returns True if the content type is text-based, false otherwise.
 */
export const isTextContentType = function(contentType: string) {
    const result = contentType.startsWith('text/') ||
        contentType === 'application/json' ||
        contentType === 'application/javascript' ||
        contentType.endsWith('+json') ||
        contentType.endsWith('+xml')

    return result
}

/**
 * ContentTypeSet
 * A collection of all content type mappings, including text, binary, and combined types.
 */
const ContentTypeSet = {
    textContentTypes: textContentTypes,
    binaryContentTypes: binaryContentTypes,
    contentTypes: contentTypes,
    isTextContentType: isTextContentType,
    getExtension: getExtension,
}

export default ContentTypeSet