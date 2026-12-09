const sourceTextFiles = import.meta.glob<string>('/src/**/*', {
    eager: true,
    query: '?raw',
    import: 'default',
})

const sourceBinaryFiles = import.meta.glob<string>('/src/**/*.{avif,gif,ico,jpeg,jpg,png,webp}', {
    eager: true,
    query: '?inline',
    import: 'default',
})

const normalizeSourcePath = (path: string): string | null => {
    const normalizedPath = path.replace(/\\/g, '/').replace(/^\/+/, '')

    if (normalizedPath.includes('\0') || normalizedPath.split('/').includes('..')) {
        return null
    }

    return normalizedPath.startsWith('src/') ? `/${normalizedPath}` : null
}

const decodeInlineAsset = (dataUrl: string): Uint8Array => {
    const separator = dataUrl.indexOf(',')
    if (!dataUrl.startsWith('data:') || separator < 0) {
        throw new Error('Unable to read source asset: expected an inline data URL.')
    }

    const metadata = dataUrl.slice(0, separator)
    const payload = dataUrl.slice(separator + 1)

    if (metadata.endsWith(';base64')) {
        return Uint8Array.from(atob(payload), (character) => character.charCodeAt(0))
    }

    return new TextEncoder().encode(decodeURIComponent(payload))
}

/**
 * Reads a text or supported image asset from `/src`.
 * @param path A source path, such as `/src/users/pages/index.md`.
 * @returns The file contents, or `null` when the path is invalid or missing.
 */
const readSourceObject = async (path: string): Promise<string | Uint8Array | null> => {
    const sourcePath = normalizeSourcePath(path)
    if (!sourcePath) return null

    const inlineAsset = sourceBinaryFiles[sourcePath]
    if (inlineAsset) return decodeInlineAsset(inlineAsset)

    return sourceTextFiles[sourcePath] ?? null
}

const storage = {
    db: null,
    kv: null,
    objects: {
        read: readSourceObject,
    },
}

export { storage }
export default storage
