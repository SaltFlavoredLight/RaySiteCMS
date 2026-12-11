import Database from 'better-sqlite3'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { cwd } from 'node:process'
import { and, asc, eq, gt, lte, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { kvEntries } from '../../../src/db/schema'
import type { NodeStorageAPI } from './api'

const projectDirectory = cwd()
const usersDirectory = resolve(projectDirectory, 'users')
const themeDirectory = resolve(projectDirectory, 'src', 'theme')
const databaseDirectory = resolve(usersDirectory, 'database')
const objectMetadataDirectory = resolve(usersDirectory, '.r2-metadata')
const multipartDirectory = resolve(usersDirectory, '.r2-multipart')

mkdirSync(databaseDirectory, { recursive: true })

const sqlite = new Database(resolve(databaseDirectory, 'database.sqlite'))
const keyvalueSqlite = new Database(resolve(databaseDirectory, 'keyvalue.sqlite'))
const database = drizzle(sqlite)
const keyvalueDatabase = drizzle(keyvalueSqlite, { schema: { kvEntries } })

migrate(keyvalueDatabase, { migrationsFolder: resolve(projectDirectory, 'drizzle', 'kv') })

type KVEntry = typeof kvEntries.$inferSelect

type ObjectMetadata = {
    version: string
    uploaded: number
    httpMetadata?: R2HTTPMetadata
    customMetadata?: Record<string, string>
    checksums?: Partial<Record<'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512', string>>
    storageClass: string
}

const validateKVKey = (key: string): void => {
    if (!key || key === '.' || key === '..' || Buffer.byteLength(key, 'utf8') > 512) {
        throw new TypeError('Invalid KV key.')
    }
}

const readKVEntry = (key: string): KVEntry | null => {
    validateKVKey(key)
    const entry = keyvalueDatabase.select().from(kvEntries).where(eq(kvEntries.key, key)).get()
    if (!entry) return null

    if (entry.expiration !== null && entry.expiration <= Math.floor(Date.now() / 1000)) {
        keyvalueDatabase.delete(kvEntries).where(eq(kvEntries.key, key)).run()
        return null
    }

    return entry
}

const toKVBytes = async (value: string | ArrayBuffer | ArrayBufferView | ReadableStream): Promise<Buffer> => {
    if (typeof value === 'string') return Buffer.from(value)
    if (value instanceof ArrayBuffer) return Buffer.from(value)
    if (ArrayBuffer.isView(value)) {
        return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    }

    return Buffer.from(await new Response(value).arrayBuffer())
}

const decodeKVValue = (value: Buffer, type: string): unknown => {
    if (type === 'json') return JSON.parse(value.toString('utf8'))
    if (type === 'arrayBuffer') {
        return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength)
    }
    if (type === 'stream') return new Blob([value]).stream()
    return value.toString('utf8')
}

class LocalKeyValue implements KVNamespace {
    get(key: string, options?: Partial<KVNamespaceGetOptions<undefined>>): Promise<string | null>
    get(key: string, type: 'text'): Promise<string | null>
    get<ExpectedValue = unknown>(key: string, type: 'json'): Promise<ExpectedValue | null>
    get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>
    get(key: string, type: 'stream'): Promise<ReadableStream | null>
    get(key: string, options?: KVNamespaceGetOptions<'text'>): Promise<string | null>
    get<ExpectedValue = unknown>(key: string, options?: KVNamespaceGetOptions<'json'>): Promise<ExpectedValue | null>
    get(key: string, options?: KVNamespaceGetOptions<'arrayBuffer'>): Promise<ArrayBuffer | null>
    get(key: string, options?: KVNamespaceGetOptions<'stream'>): Promise<ReadableStream | null>
    get(key: string[], type: 'text'): Promise<Map<string, string | null>>
    get<ExpectedValue = unknown>(key: string[], type: 'json'): Promise<Map<string, ExpectedValue | null>>
    get(key: string[], options?: Partial<KVNamespaceGetOptions<undefined>>): Promise<Map<string, string | null>>
    get(key: string[], options?: KVNamespaceGetOptions<'text'>): Promise<Map<string, string | null>>
    get<ExpectedValue = unknown>(key: string[], options?: KVNamespaceGetOptions<'json'>): Promise<Map<string, ExpectedValue | null>>
    async get<ExpectedValue = unknown>(
        key: string | string[],
        typeOrOptions?: string | KVNamespaceGetOptions<string> | Partial<KVNamespaceGetOptions<undefined>>,
    ): Promise<any> {
        const type = typeof typeOrOptions === 'string' ? typeOrOptions : typeOrOptions?.type ?? 'text'

        if (Array.isArray(key)) {
            if (type !== 'text' && type !== 'json') {
                throw new TypeError('KV multi-get only supports text and JSON values.')
            }
            const values = await Promise.all(key.map(async (item) => {
                const entry = readKVEntry(item)
                return [item, entry ? decodeKVValue(entry.value, type) : null] as const
            }))
            return new Map(values)
        }

        const entry = readKVEntry(key)
        return entry ? decodeKVValue(entry.value, type) : null
    }

    getWithMetadata<Metadata = unknown>(key: string, options?: Partial<KVNamespaceGetOptions<undefined>>): Promise<KVNamespaceGetWithMetadataResult<string, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, type: 'text'): Promise<KVNamespaceGetWithMetadataResult<string, Metadata>>
    getWithMetadata<ExpectedValue = unknown, Metadata = unknown>(key: string, type: 'json'): Promise<KVNamespaceGetWithMetadataResult<ExpectedValue, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, type: 'arrayBuffer'): Promise<KVNamespaceGetWithMetadataResult<ArrayBuffer, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, type: 'stream'): Promise<KVNamespaceGetWithMetadataResult<ReadableStream, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, options: KVNamespaceGetOptions<'text'>): Promise<KVNamespaceGetWithMetadataResult<string, Metadata>>
    getWithMetadata<ExpectedValue = unknown, Metadata = unknown>(key: string, options: KVNamespaceGetOptions<'json'>): Promise<KVNamespaceGetWithMetadataResult<ExpectedValue, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, options: KVNamespaceGetOptions<'arrayBuffer'>): Promise<KVNamespaceGetWithMetadataResult<ArrayBuffer, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string, options: KVNamespaceGetOptions<'stream'>): Promise<KVNamespaceGetWithMetadataResult<ReadableStream, Metadata>>
    getWithMetadata<Metadata = unknown>(key: string[], type: 'text'): Promise<Map<string, KVNamespaceGetWithMetadataResult<string, Metadata>>>
    getWithMetadata<ExpectedValue = unknown, Metadata = unknown>(key: string[], type: 'json'): Promise<Map<string, KVNamespaceGetWithMetadataResult<ExpectedValue, Metadata>>>
    getWithMetadata<Metadata = unknown>(key: string[], options?: Partial<KVNamespaceGetOptions<undefined>>): Promise<Map<string, KVNamespaceGetWithMetadataResult<string, Metadata>>>
    getWithMetadata<Metadata = unknown>(key: string[], options?: KVNamespaceGetOptions<'text'>): Promise<Map<string, KVNamespaceGetWithMetadataResult<string, Metadata>>>
    getWithMetadata<ExpectedValue = unknown, Metadata = unknown>(key: string[], options?: KVNamespaceGetOptions<'json'>): Promise<Map<string, KVNamespaceGetWithMetadataResult<ExpectedValue, Metadata>>>
    async getWithMetadata<ExpectedValue = unknown, Metadata = unknown>(
        key: string | string[],
        typeOrOptions?: string | KVNamespaceGetOptions<string> | Partial<KVNamespaceGetOptions<undefined>>,
    ): Promise<any> {
        const type = typeof typeOrOptions === 'string' ? typeOrOptions : typeOrOptions?.type ?? 'text'
        const read = (item: string) => {
            const entry = readKVEntry(item)
            return {
                value: entry ? decodeKVValue(entry.value, type) : null,
                metadata: entry?.metadata ? JSON.parse(entry.metadata) : null,
                cacheStatus: null,
            }
        }

        if (Array.isArray(key)) {
            if (type !== 'text' && type !== 'json') {
                throw new TypeError('KV multi-get only supports text and JSON values.')
            }
            return new Map(key.map((item) => [item, read(item)]))
        }

        return read(key)
    }

    async put(key: string, value: string | ArrayBuffer | ArrayBufferView | ReadableStream, options?: KVNamespacePutOptions): Promise<void> {
        validateKVKey(key)
        const bytes = await toKVBytes(value)
        if (bytes.byteLength > 25 * 1024 * 1024) throw new RangeError('KV values cannot exceed 25 MiB.')
        if (options?.expiration !== undefined && options.expirationTtl !== undefined) {
            throw new TypeError('Specify either expiration or expirationTtl, not both.')
        }

        const now = Math.floor(Date.now() / 1000)
        const expiration = options?.expirationTtl !== undefined
            ? now + validateExpiration(options.expirationTtl)
            : options?.expiration !== undefined
                ? validateAbsoluteExpiration(options.expiration, now)
                : null
        const metadata = options?.metadata == null ? null : JSON.stringify(options.metadata)
        if (options?.metadata != null && metadata === undefined) {
            throw new TypeError('KV metadata must be JSON serializable.')
        }
        if (metadata !== null && Buffer.byteLength(metadata, 'utf8') > 1024) {
            throw new RangeError('KV metadata cannot exceed 1024 bytes.')
        }

        keyvalueDatabase.insert(kvEntries).values({ key, value: bytes, metadata, expiration })
            .onConflictDoUpdate({
                target: kvEntries.key,
                set: { value: bytes, metadata, expiration },
            })
            .run()
    }

    async delete(key: string): Promise<void> {
        validateKVKey(key)
        keyvalueDatabase.delete(kvEntries).where(eq(kvEntries.key, key)).run()
    }

    async list<Metadata = unknown>(options?: KVNamespaceListOptions): Promise<KVNamespaceListResult<Metadata, string>> {
        const limit = options?.limit ?? 1000
        if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
            throw new RangeError('KV list limit must be between 1 and 1000.')
        }
        keyvalueDatabase.delete(kvEntries)
            .where(lte(kvEntries.expiration, Math.floor(Date.now() / 1000)))
            .run()

        const cursor = options?.cursor ? decodeCursor(options.cursor) : null
        const prefix = options?.prefix ?? ''
        const conditions = [
            prefix ? sql`${kvEntries.key} LIKE ${escapeLike(prefix) + '%'} ESCAPE '!'` : undefined,
            cursor === null ? undefined : gt(kvEntries.key, cursor),
        ]
        const entries = keyvalueDatabase.select({
            key: kvEntries.key,
            metadata: kvEntries.metadata,
            expiration: kvEntries.expiration,
        })
            .from(kvEntries)
            .where(and(...conditions))
            .orderBy(asc(kvEntries.key))
            .limit(limit + 1)
            .all()
        const hasMore = entries.length > limit
        const keys = entries.slice(0, limit).map((entry) => ({
            name: entry.key,
            ...(entry.expiration === null ? {} : { expiration: entry.expiration }),
            ...(entry.metadata === null ? {} : { metadata: JSON.parse(entry.metadata) as Metadata }),
        }))

        if (hasMore) {
            const lastKey = keys[keys.length - 1]?.name
            return {
                keys,
                list_complete: false as const,
                cursor: encodeCursor(lastKey ?? ''),
                cacheStatus: null,
            } as KVNamespaceListResult<Metadata, string>
        }

        return { keys, list_complete: true, cacheStatus: null }
    }
}

const keyvalue = new LocalKeyValue()

function validateExpiration(seconds: number): number {
    if (!Number.isInteger(seconds) || seconds < 60) {
        throw new RangeError('KV expiration must be at least 60 seconds in the future.')
    }
    return seconds
}

function validateAbsoluteExpiration(expiration: number, now: number): number {
    if (!Number.isInteger(expiration) || expiration < now + 60) {
        throw new RangeError('KV expiration must be at least 60 seconds in the future.')
    }
    return expiration
}

function escapeLike(value: string): string {
    return value.replace(/[!%_]/g, '!$&')
}

function encodeCursor(value: string): string {
    return Buffer.from(value, 'utf8').toString('base64url')
}

function decodeCursor(value: string): string {
    try {
        return Buffer.from(value, 'base64url').toString('utf8')
    } catch {
        throw new TypeError('Invalid KV list cursor.')
    }
}

const resolveObjectPath = (key: string, allowTheme = true): { path: string; storageKey: string } | null => {
    const normalizedKey = key.replace(/\\/g, '/').replace(/^\/+/, '')
    if (!normalizedKey || normalizedKey.includes('\0') || normalizedKey.split('/').some((part) => part === '..' || part === '.')) {
        return null
    }

    let root = usersDirectory
    let storageKey = normalizedKey
    if (normalizedKey.startsWith('src/users/')) {
        storageKey = normalizedKey.slice('src/users/'.length)
    } else if (normalizedKey.startsWith('users/')) {
        storageKey = normalizedKey.slice('users/'.length)
    } else if (allowTheme && normalizedKey.startsWith('src/theme/')) {
        root = themeDirectory
        storageKey = normalizedKey.slice('src/theme/'.length)
    }

    if (root === usersDirectory && (
        storageKey === 'database' ||
        storageKey.startsWith('database/') ||
        storageKey === '.r2-metadata' ||
        storageKey.startsWith('.r2-metadata/') ||
        storageKey === '.r2-multipart' ||
        storageKey.startsWith('.r2-multipart/')
    )) {
        return null
    }

    const path = resolve(root, storageKey)
    const relativePath = relative(root, path)
    if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
        return null
    }

    return { path, storageKey: root === usersDirectory ? relativePath.replace(/\\/g, '/') : normalizedKey }
}

const getMetadataRecord = async (storageKey: string): Promise<ObjectMetadata | null> => {
    const metadataPath = resolve(objectMetadataDirectory, `${Buffer.from(storageKey, 'utf8').toString('base64url')}.json`)
    try {
        return JSON.parse(await readFile(metadataPath, 'utf8')) as ObjectMetadata
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null
        throw error
    }
}

const getHttpMetadata = (record: ObjectMetadata | null): R2HTTPMetadata | undefined => {
    if (!record?.httpMetadata) return undefined
    const metadata = record.httpMetadata as R2HTTPMetadata & { cacheExpiry?: string | Date }
    if (!metadata.cacheExpiry) return metadata
    return {
        ...metadata,
        cacheExpiry: metadata.cacheExpiry instanceof Date
            ? metadata.cacheExpiry
            : new Date(metadata.cacheExpiry),
    }
}

const getCustomMetadata = (record: ObjectMetadata | null): Record<string, string> | undefined => {
    return record?.customMetadata
}

const getObjectInfo = async (key: string, location: { path: string; storageKey: string }, bytes?: Buffer): Promise<R2Object | null> => {
    try {
        const fileInfo = await stat(location.path)
        if (!fileInfo.isFile()) return null
        const contents = bytes ?? await readFile(location.path)
        const record = await getMetadataRecord(location.storageKey)
        const etag = createHash('md5').update(contents).digest('hex')
        const checksumStrings: R2StringChecksums = { md5: createHash('md5').update(contents).digest('hex') }
        const checksumBytes = (algorithm: keyof R2StringChecksums): ArrayBuffer => {
            const checksum = createHash(algorithm).update(contents).digest()
            return checksum.buffer.slice(checksum.byteOffset, checksum.byteOffset + checksum.byteLength) as ArrayBuffer
        }
        const checksums: R2Checksums = {
            md5: checksumBytes('md5'),
            ...(record?.checksums?.sha1 ? { sha1: checksumBytes('sha1') } : {}),
            ...(record?.checksums?.sha256 ? { sha256: checksumBytes('sha256') } : {}),
            ...(record?.checksums?.sha384 ? { sha384: checksumBytes('sha384') } : {}),
            ...(record?.checksums?.sha512 ? { sha512: checksumBytes('sha512') } : {}),
            toJSON: () => ({
                ...checksumStrings,
                ...(record?.checksums?.sha1 ? { sha1: createHash('sha1').update(contents).digest('hex') } : {}),
                ...(record?.checksums?.sha256 ? { sha256: createHash('sha256').update(contents).digest('hex') } : {}),
                ...(record?.checksums?.sha384 ? { sha384: createHash('sha384').update(contents).digest('hex') } : {}),
                ...(record?.checksums?.sha512 ? { sha512: createHash('sha512').update(contents).digest('hex') } : {}),
            }),
        }

        return {
            key,
            version: record?.version ?? etag,
            size: fileInfo.size,
            etag,
            httpEtag: `"${etag}"`,
            checksums,
            uploaded: record ? new Date(record.uploaded) : fileInfo.mtime,
            httpMetadata: getHttpMetadata(record),
            customMetadata: getCustomMetadata(record),
            storageClass: record?.storageClass ?? 'Standard',
            writeHttpMetadata(headers: Headers) {
                writeHttpMetadata(headers, getHttpMetadata(record))
            },
        } as R2Object
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null
        throw error
    }
}

function writeHttpMetadata(headers: Headers, metadata?: R2HTTPMetadata): void {
    if (metadata?.contentType) headers.set('content-type', metadata.contentType)
    if (metadata?.contentLanguage) headers.set('content-language', metadata.contentLanguage)
    if (metadata?.contentDisposition) headers.set('content-disposition', metadata.contentDisposition)
    if (metadata?.contentEncoding) headers.set('content-encoding', metadata.contentEncoding)
    if (metadata?.cacheControl) headers.set('cache-control', metadata.cacheControl)
    if (metadata?.cacheExpiry) headers.set('expires', metadata.cacheExpiry.toUTCString())
}

const collectR2Value = async (value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob): Promise<Buffer> => {
    if (value === null) return Buffer.alloc(0)
    if (typeof value === 'string') return Buffer.from(value)
    if (value instanceof ArrayBuffer) return Buffer.from(value)
    if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    if (value instanceof Blob) return Buffer.from(await value.arrayBuffer())
    return Buffer.from(await new Response(value).arrayBuffer())
}

const normalizeHttpMetadata = (metadata?: R2HTTPMetadata | Headers): R2HTTPMetadata | undefined => {
    if (!metadata) return undefined
    if (!(metadata instanceof Headers)) return metadata
    const value: R2HTTPMetadata = {}
    const contentType = metadata.get('content-type')
    const contentLanguage = metadata.get('content-language')
    const contentDisposition = metadata.get('content-disposition')
    const contentEncoding = metadata.get('content-encoding')
    const cacheControl = metadata.get('cache-control')
    const cacheExpiry = metadata.get('expires')
    if (contentType) value.contentType = contentType
    if (contentLanguage) value.contentLanguage = contentLanguage
    if (contentDisposition) value.contentDisposition = contentDisposition
    if (contentEncoding) value.contentEncoding = contentEncoding
    if (cacheControl) value.cacheControl = cacheControl
    if (cacheExpiry) value.cacheExpiry = new Date(cacheExpiry)
    return value
}

const conditionsMatch = (info: R2Object | null, condition?: R2Conditional | Headers): boolean => {
    if (!condition) return true
    const etag = info?.etag
    const uploaded = info?.uploaded
    const conditionEtag = (value: string | null, matches: boolean) => {
        if (value === null) return true
        if (!info) return !matches
        const tags = value.split(',').map((tag) => tag.trim().replace(/^W\//, '').replace(/^"|"$/g, ''))
        return tags.includes('*') || tags.includes(etag ?? '') ? matches : !matches
    }

    if (condition instanceof Headers) {
        if (!conditionEtag(condition.get('if-match'), true)) return false
        if (!conditionEtag(condition.get('if-none-match'), false)) return false
        const modifiedSince = condition.get('if-modified-since')
        if (modifiedSince && uploaded && uploaded <= new Date(modifiedSince)) return false
        const unmodifiedSince = condition.get('if-unmodified-since')
        if (unmodifiedSince && uploaded && uploaded > new Date(unmodifiedSince)) return false
        return true
    }

    if (condition.etagMatches !== undefined && condition.etagMatches !== '*' && condition.etagMatches !== etag) return false
    if (condition.etagMatches === '*' && !info) return false
    if (condition.etagDoesNotMatch === '*' && info) return false
    if (condition.etagDoesNotMatch !== undefined && condition.etagDoesNotMatch !== '*' && condition.etagDoesNotMatch === etag) return false
    if (condition.uploadedBefore && uploaded) {
        const timestamp = condition.secondsGranularity ? Math.floor(uploaded.getTime() / 1000) : uploaded.getTime()
        const threshold = condition.secondsGranularity ? Math.floor(condition.uploadedBefore.getTime() / 1000) : condition.uploadedBefore.getTime()
        if (timestamp >= threshold) return false
    }
    if (condition.uploadedAfter && uploaded) {
        const timestamp = condition.secondsGranularity ? Math.floor(uploaded.getTime() / 1000) : uploaded.getTime()
        const threshold = condition.secondsGranularity ? Math.floor(condition.uploadedAfter.getTime() / 1000) : condition.uploadedAfter.getTime()
        if (timestamp <= threshold) return false
    }
    return true
}

const makeR2Body = (object: R2Object, data: Buffer): R2ObjectBody => {
    const dataBuffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
    const blob = new Blob([dataBuffer])
    let bodyUsed = false
    return {
        ...object,
        body: blob.stream(),
        get bodyUsed() {
            return bodyUsed
        },
        async arrayBuffer() {
            bodyUsed = true
            return dataBuffer.slice(0)
        },
        async bytes() {
            bodyUsed = true
            return Uint8Array.from(data)
        },
        async text() {
            bodyUsed = true
            return data.toString('utf8')
        },
        async json<T>() {
            bodyUsed = true
            return JSON.parse(data.toString('utf8')) as T
        },
        async blob() {
            bodyUsed = true
            return new Blob([dataBuffer])
        },
    } as R2ObjectBody
}

const applyRange = (data: Buffer, range?: R2Range | Headers): { data: Buffer; range?: R2Range } => {
    if (!range) return { data }
    let offset: number | undefined
    let length: number | undefined
    if (range instanceof Headers) {
        const header = range.get('range')
        const match = header?.match(/^bytes=(\d*)-(\d*)$/)
        if (!match) return { data }
        if (match[1]) {
            offset = Number(match[1])
            if (match[2]) length = Number(match[2]) - offset + 1
        } else if (match[2]) {
            length = Number(match[2])
            offset = Math.max(0, data.byteLength - length)
        } else {
            return { data }
        }
    } else if ('suffix' in range) {
        length = range.suffix
        offset = Math.max(0, data.byteLength - length)
    } else {
        offset = range.offset ?? 0
        length = range.length
    }

    if (offset === undefined || offset < 0 || !Number.isInteger(offset) || (length !== undefined && (!Number.isInteger(length) || length < 0))) {
        return { data }
    }
    if (offset >= data.byteLength) throw new Error('The requested range cannot be satisfied (10039).')
    const rangedData = data.subarray(offset, length === undefined ? undefined : offset + length)
    return { data: rangedData, range: { offset, length: rangedData.byteLength } }
}

class LocalObjectBucket implements R2Bucket {
    async head(key: string): Promise<R2Object | null> {
        const location = resolveObjectPath(key)
        return location ? getObjectInfo(key, location) : null
    }

    get(key: string, options: R2GetOptions & { onlyIf: R2Conditional | Headers }): Promise<R2ObjectBody | R2Object | null>
    get(key: string, options?: R2GetOptions): Promise<R2ObjectBody | null>
    async get(key: string, options?: R2GetOptions): Promise<R2ObjectBody | R2Object | null> {
        if (options?.ssecKey !== undefined) throw new Error('Server-side encryption is not supported by filesystem storage.')
        const location = resolveObjectPath(key)
        if (!location) return null
        let data: Buffer
        try {
            const fileInfo = await stat(location.path)
            if (!fileInfo.isFile()) return null
            data = await readFile(location.path)
        } catch (error) {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null
            throw error
        }
        const info = await getObjectInfo(key, location, data)
        if (!info) return null
        if (!conditionsMatch(info, options?.onlyIf)) return info
        const ranged = applyRange(data, options?.range)
        return makeR2Body(ranged.range ? { ...info, range: ranged.range } as R2Object : info, ranged.data)
    }

    put(
        key: string,
        value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
        options: R2PutOptions & { onlyIf: R2Conditional | Headers },
    ): Promise<R2Object | null>
    put(
        key: string,
        value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
        options?: R2PutOptions,
    ): Promise<R2Object>
    async put(
        key: string,
        value: ReadableStream | ArrayBuffer | ArrayBufferView | string | null | Blob,
        options?: R2PutOptions,
    ): Promise<R2Object | null> {
        const location = resolveObjectPath(key, false)
        if (!location) throw new TypeError('Invalid object key.')
        if (options?.ssecKey !== undefined) throw new Error('Server-side encryption is not supported by filesystem storage.')

        const current = await getObjectInfo(key, location)
        if (!conditionsMatch(current, options?.onlyIf)) return null

        const data = await collectR2Value(value)
        const suppliedChecksums = [options?.md5, options?.sha1, options?.sha256, options?.sha384, options?.sha512]
            .filter((checksum) => checksum !== undefined)
        if (suppliedChecksums.length > 1) throw new TypeError('Only one R2 checksum may be provided.')
        const checksumOption = (['md5', 'sha1', 'sha256', 'sha384', 'sha512'] as const)
            .find((algorithm) => options?.[algorithm] !== undefined) ?? null
        if (checksumOption && !checksumMatches(data, checksumOption, options?.[checksumOption])) {
            throw new Error(`The supplied ${checksumOption} checksum does not match the object value.`)
        }

        await mkdirForFile(location.path)
        await writeFile(location.path, data)

        const httpMetadata = normalizeHttpMetadata(options?.httpMetadata)
        const metadata: ObjectMetadata = {
            version: randomUUID(),
            uploaded: Date.now(),
            ...(httpMetadata ? { httpMetadata } : {}),
            ...(options?.customMetadata ? { customMetadata: options.customMetadata } : {}),
            ...(checksumOption ? { checksums: { [checksumOption]: createHash(checksumOption).update(data).digest('hex') } } : {}),
            storageClass: options?.storageClass ?? 'Standard',
        }
        await mkdir(objectMetadataDirectory, { recursive: true })
        await writeFile(
            resolve(objectMetadataDirectory, `${Buffer.from(location.storageKey, 'utf8').toString('base64url')}.json`),
            JSON.stringify(metadata),
        )

        const info = await getObjectInfo(key, location, data)
        if (!info) throw new Error('Object was written but could not be read back.')
        return info
    }

    async createMultipartUpload(key: string, options?: R2MultipartOptions) {
        const location = resolveObjectPath(key, false)
        if (!location) throw new TypeError('Invalid object key.')
        if (options?.ssecKey !== undefined) throw new Error('Server-side encryption is not supported by filesystem storage.')
        const uploadId = randomUUID()
        await mkdir(resolve(multipartDirectory, Buffer.from(uploadId, 'utf8').toString('base64url')), { recursive: true })
        return createMultipartUpload(key, uploadId, options)
    }

    resumeMultipartUpload(key: string, uploadId: string) {
        const location = resolveObjectPath(key, false)
        if (!location || !uploadId) throw new TypeError('Invalid multipart upload.')
        return createMultipartUpload(key, uploadId)
    }

    async delete(keys: string | string[]) {
        const keysToDelete = Array.isArray(keys) ? keys : [keys]
        if (keysToDelete.length > 1000) throw new RangeError('R2 delete accepts at most 1000 keys.')
        for (const key of keysToDelete) {
            const location = resolveObjectPath(key, false)
            if (!location) throw new TypeError('Invalid object key.')
            try {
                const fileInfo = await stat(location.path)
                if (fileInfo.isFile()) await rm(location.path)
            } catch (error) {
                if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
            }
            await rm(
                resolve(objectMetadataDirectory, `${Buffer.from(location.storageKey, 'utf8').toString('base64url')}.json`),
                { force: true },
            )
        }
    }

    async list(options?: R2ListOptions): Promise<R2Objects> {
        const limit = Math.min(options?.limit ?? 1000, 1000)
        if (!Number.isInteger(limit) || limit < 1) throw new RangeError('R2 list limit must be between 1 and 1000.')
        const keys = await listObjectKeys(usersDirectory)
        const prefix = options?.prefix ?? ''
        const startAfter = options?.startAfter ?? ''
        const cursor = options?.cursor ? decodeCursor(options.cursor) : ''
        const delimiter = options?.delimiter
        const allItems = new Map<string, { type: 'object' | 'prefix'; key: string }>()

        for (const key of keys) {
            if (!key.startsWith(prefix) || key <= startAfter || key <= cursor) continue
            const remainder = key.slice(prefix.length)
            const delimiterIndex = delimiter ? remainder.indexOf(delimiter) : -1
            if (delimiter && delimiterIndex >= 0) {
                const commonPrefix = prefix + remainder.slice(0, delimiterIndex + delimiter.length)
                allItems.set(`p:${commonPrefix}`, { type: 'prefix', key: commonPrefix })
            } else {
                allItems.set(`o:${key}`, { type: 'object', key })
            }
        }

        const sortedItems = [...allItems.values()].sort((left, right) =>
            Buffer.compare(Buffer.from(left.key, 'utf8'), Buffer.from(right.key, 'utf8')))
        const page = sortedItems.slice(0, limit)
        const hasMore = sortedItems.length > limit
        const objectKeys = page.filter((item) => item.type === 'object').map((item) => item.key)
        const listedObjects: R2Object[] = []
        for (const key of objectKeys) {
            const location = resolveObjectPath(key, false)
            if (!location) continue
            const info = await getObjectInfo(key, location)
            if (info) {
                listedObjects.push({
                    ...info,
                    httpMetadata: options?.include?.includes('httpMetadata') ? info.httpMetadata : undefined,
                    customMetadata: options?.include?.includes('customMetadata') ? info.customMetadata : undefined,
                } as R2Object)
            }
        }
        const result = {
            objects: listedObjects,
            delimitedPrefixes: page.filter((item) => item.type === 'prefix').map((item) => item.key),
            truncated: hasMore,
            ...(hasMore ? { cursor: encodeCursor(page[page.length - 1]?.key ?? '') } : {}),
        }
        return result as R2Objects
    }
}

const objects = new LocalObjectBucket()

async function mkdirForFile(path: string): Promise<void> {
    const parentDirectory = resolve(path, '..')
    await mkdir(parentDirectory, { recursive: true })
}

function createMultipartUpload(key: string, uploadId: string, options?: R2MultipartOptions): R2MultipartUpload {
    const uploadDirectory = resolve(multipartDirectory, Buffer.from(uploadId, 'utf8').toString('base64url'))
    return {
        key,
        uploadId,
        async uploadPart(partNumber, value, uploadOptions) {
            if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
                throw new RangeError('Multipart part numbers must be between 1 and 10000.')
            }
            if (uploadOptions?.ssecKey !== undefined) {
                throw new Error('Server-side encryption is not supported by filesystem storage.')
            }
            try {
                if (!(await stat(uploadDirectory)).isDirectory()) throw new Error('Multipart upload was not found.')
            } catch (error) {
                if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                    throw new Error('Multipart upload was not found.')
                }
                throw error
            }
            const data = await collectR2Value(value)
            const etag = createHash('md5').update(data).digest('hex')
            await writeFile(resolve(uploadDirectory, `${partNumber}.part`), data)
            return { partNumber, etag }
        },
        async abort() {
            await rm(uploadDirectory, { recursive: true, force: true })
        },
        async complete(uploadedParts) {
            if (uploadedParts.length === 0) throw new TypeError('At least one multipart part is required.')
            const sortedParts = [...uploadedParts].sort((left, right) => left.partNumber - right.partNumber)
            if (new Set(sortedParts.map((part) => part.partNumber)).size !== sortedParts.length) {
                throw new TypeError('Multipart parts must have unique part numbers.')
            }
            const chunks: Buffer[] = []
            for (const part of sortedParts) {
                const data = await readFile(resolve(uploadDirectory, `${part.partNumber}.part`))
                const etag = createHash('md5').update(data).digest('hex')
                if (etag !== part.etag) throw new TypeError(`Multipart part ${part.partNumber} has an invalid etag.`)
                chunks.push(data)
            }
            const result = await objects.put(key, Buffer.concat(chunks), {
                httpMetadata: options?.httpMetadata,
                customMetadata: options?.customMetadata,
                storageClass: options?.storageClass,
            })
            if (!result) throw new Error('Multipart object could not be completed.')
            await rm(uploadDirectory, { recursive: true, force: true })
            return result
        },
    }
}

async function listObjectKeys(root: string, current = root): Promise<string[]> {
    const entries = await readdir(current, { withFileTypes: true })
    const keys: string[] = []
    for (const entry of entries) {
        if (current === root && (
            entry.name === 'database' ||
            entry.name === '.r2-metadata' ||
            entry.name === '.r2-multipart'
        )) continue
        const entryPath = resolve(current, entry.name)
        if (entry.isDirectory()) {
            keys.push(...await listObjectKeys(root, entryPath))
        } else if (entry.isFile()) {
            keys.push(relative(root, entryPath).replace(/\\/g, '/'))
        }
    }
    return keys.sort()
}

function checksumMatches(
    data: Buffer,
    algorithm: 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512',
    expected?: ArrayBuffer | ArrayBufferView | string,
): boolean {
    if (expected === undefined) return true
    const actual = createHash(algorithm).update(data).digest('hex')
    if (typeof expected === 'string') return actual.toLowerCase() === expected.toLowerCase()
    const bytes = expected instanceof ArrayBuffer
        ? Buffer.from(expected)
        : Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength)
    return actual === bytes.toString('hex')
}

const storage: NodeStorageAPI = {
    database,
    keyvalue,
    objects,
}

export default storage
