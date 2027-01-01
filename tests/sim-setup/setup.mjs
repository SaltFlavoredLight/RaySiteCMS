import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const appOrigin = process.env.RAYSITE_SAMPLE_ORIGIN ?? 'http://localhost:2237'
const apiRoot = (
    process.env.RAYSITE_EXPLORER_API ??
    `${appOrigin}/cdn-cgi/local/explorer/api`
).replace(/\/+$/, '')
const databaseName = 'raysite-cms-d1'
const bucketName = 'raysite-cms-r2'
const siteId = 'c0ffee00-0000-4000-8000-000000000001'
const themeId = '1001'
const themeName = 'RaySite Sample Theme'
const resourceName = 'raysite-sample'
const assetId = 'c0ffee00-0000-4000-8000-000000000002'
const domain = new URL(appOrigin).hostname
const siteUrl = `${appOrigin}/`
const mediaUrl = `/_raysite/medias/${assetId}.webp`
const stylesUrl = `/_raysite/themes/${themeId}/static/styles.css`

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const fixtureRoot = path.join(root, 'tests', 'sim-setup', 'testing-data', 'site')

const request = async (url, options) => {
    let response
    try {
        response = await fetch(url, options)
    } catch (error) {
        throw new Error(
            `Could not connect to ${url}. Start the dev server with "npm run dev" first.`,
            { cause: error },
        )
    }

    const body = await response.text()
    if (!response.ok) {
        throw new Error(`${options?.method ?? 'GET'} ${url} failed (${response.status}): ${body}`)
    }

    return { response, body }
}

const getJson = async (url) => {
    const { body } = await request(url)
    return JSON.parse(body)
}

const apiJson = async (route, options) => {
    const { body } = await request(`${apiRoot}${route}`, options)
    const result = JSON.parse(body)
    if (result.success === false) {
        throw new Error(`${options?.method ?? 'GET'} ${route} failed: ${JSON.stringify(result.errors)}`)
    }
    return result
}

const queryDatabase = async (databaseId, sql, params = []) => {
    const result = await apiJson(`/d1/database/${encodeURIComponent(databaseId)}/raw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params: params.map(String) }),
    })
    const queryResult = result.result?.[0]
    if (!queryResult?.success) {
        throw new Error(`D1 query failed: ${JSON.stringify(queryResult)}`)
    }
    return queryResult.results
}

const uploadObject = async (key, contentType, content) => {
    await apiJson(
        `/r2/buckets/${encodeURIComponent(bucketName)}/objects/${encodeURIComponent(key)}`,
        {
            method: 'PUT',
            headers: { 'Content-Type': contentType },
            body: content,
        },
    )
}

const frontmatterValue = (markdown, key) => {
    const frontmatter = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]
    const value = frontmatter?.match(new RegExp(`^${key}:\\s*(.*?)\\s*$`, 'm'))?.[1]
    return value?.replace(/^["']|["']$/g, '') ?? ''
}

const assertNoOwnershipConflicts = async (databaseId) => {
    const siteRows = await queryDatabase(
        databaseId,
        'SELECT id, domain FROM sites WHERE id = ?1 OR domain = ?2',
        [siteId, domain],
    )
    if (siteRows.rows.some(([id, foundDomain]) => foundDomain === domain && id !== siteId)) {
        throw new Error(`A different site already uses the sample ID or domain ${domain}.`)
    }

    const themeRows = await queryDatabase(
        databaseId,
        'SELECT resource_name FROM themes WHERE id = ?1',
        [themeId],
    )
    if (themeRows.rows.some(([foundResource]) => foundResource !== resourceName)) {
        throw new Error(`Theme ID ${themeId} is already assigned to another theme.`)
    }

    const pageRows = await queryDatabase(
        databaseId,
        'SELECT slug, site_id FROM pages WHERE slug IN (?1, ?2)',
        ['index', 'about'],
    )
    if (pageRows.rows.some(([, foundSiteId]) => foundSiteId !== siteId)) {
        throw new Error('A different site already owns the sample page slug "index" or "about".')
    }

    const assetRows = await queryDatabase(
        databaseId,
        'SELECT name FROM assets WHERE id = ?1',
        [assetId],
    )
    if (assetRows.rows.some(([name]) => name !== 'logo.webp')) {
        throw new Error(`Asset ID ${assetId} is already assigned to another asset.`)
    }
}

const verifySample = async () => {
    const page = await request(siteUrl)
    if (
        !page.body.includes('Welcome to my Blog!') ||
        !page.body.includes('theme-rose') ||
        !page.body.includes(stylesUrl) ||
        !page.body.includes(mediaUrl) ||
        page.body.includes('{{')
    ) {
        throw new Error('The sample home page rendered, but its content or theme tokens are incomplete.')
    }

    const about = await request(`${appOrigin}/about`)
    if (!about.body.includes('About Me')) {
        throw new Error('The sample about page did not render its expected content.')
    }

    const styles = await request(`${appOrigin}${stylesUrl}`)
    if (!styles.body.includes('body')) {
        throw new Error('The sample theme stylesheet was not returned.')
    }

    const media = await request(`${appOrigin}${mediaUrl}`)
    if (!media.response.headers.get('content-type')?.startsWith('image/webp')) {
        throw new Error('The sample logo was not returned as WebP media.')
    }
}

const main = async () => {
    const openapi = await getJson(apiRoot)
    if (
        !openapi.paths?.['/d1/database']?.get ||
        !openapi.paths?.['/d1/database/{database_id}/raw']?.post ||
        !openapi.paths?.['/r2/buckets/{bucket_name}/objects/{object_key}']?.put
    ) {
        throw new Error('The local Explorer API is missing the D1 or R2 operations needed by this setup.')
    }

    const databases = await apiJson('/d1/database')
    const databaseEntries = databases.result ?? []
    const database =
        databaseEntries.find((entry) => entry.name === databaseName) ??
        databaseEntries.find((entry) => entry.name === 'DATABASE' || entry.uuid === 'DATABASE') ??
        (databaseEntries.length === 1 ? databaseEntries[0] : undefined)
    if (!database) {
        throw new Error(
            `Local D1 database "${databaseName}" was not found. Available databases: ${
                databaseEntries.map((entry) => entry.name).join(', ') || 'none'
            }.`,
        )
    }

    const buckets = await apiJson('/r2/buckets')
    if (!buckets.result.buckets.some((entry) => entry.name === bucketName)) {
        throw new Error(`Local R2 bucket "${bucketName}" was not found.`)
    }

    const databaseId = database.uuid ?? database.name
    const tableRows = await queryDatabase(
        databaseId,
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('pages', 'assets', 'sites', 'themes')",
    )
    const availableTables = new Set(tableRows.rows.map(([name]) => name))
    const missingTables = ['pages', 'assets', 'sites', 'themes'].filter(
        (name) => !availableTables.has(name),
    )
    if (missingTables.length) {
        throw new Error(`Local D1 schema is missing ${missingTables.join(', ')}; run "npm run db:migrate:local".`)
    }

    await assertNoOwnershipConflicts(databaseId)

    const indexMarkdown = await readFile(
        path.join(fixtureRoot, 'users', 'pages', 'index.md'),
        'utf8',
    )
    const aboutMarkdown = await readFile(
        path.join(fixtureRoot, 'users', 'pages', 'about.md'),
        'utf8',
    )
    const baseTemplate = await readFile(
        path.join(fixtureRoot, 'theme', 'base.html'),
        'utf8',
    )
    const stylesheet = await readFile(
        path.join(fixtureRoot, 'theme', 'static', 'styles.css'),
    )
    const logoPath = path.join(fixtureRoot, 'users', 'uploads', 'logo.webp')
    const logo = await readFile(logoPath)
    const logoStats = await stat(logoPath)
    const themeOptions = JSON.parse(
        await readFile(path.join(fixtureRoot, 'theme', 'options.json'), 'utf8'),
    )

    const themeConfig = JSON.stringify({
        ...themeOptions,
        themes: {
            token: {
                theme: themeOptions.settings?.theme?.default ?? 'rose',
                logoPath: mediaUrl,
                stylesPath: stylesUrl,
            },
        },
    })

    const statements = [
        {
            sql: `INSERT INTO themes (id, name, resource_name, config, mode)
                VALUES (?1, ?2, ?3, ?4, 1)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    resource_name = excluded.resource_name,
                    config = excluded.config,
                    mode = excluded.mode`,
            params: [themeId, themeName, resourceName, themeConfig],
        },
        {
            sql: `INSERT INTO sites (id, name, domain, language, theme_id)
                VALUES (?1, ?2, ?3, 'en', ?4)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    domain = excluded.domain,
                    language = excluded.language,
                    theme_id = excluded.theme_id`,
            params: [siteId, 'RaySite Sample', domain, themeId],
        },
        {
            sql: `INSERT INTO assets (id, name, url, mime_type, extension, file_size_bytes, tags, metadata)
                VALUES (?1, 'logo.webp', ?2, 'image/webp', 'webp', ?3, '["logo"]', '{"source":"sim-setup"}')
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    url = excluded.url,
                    mime_type = excluded.mime_type,
                    extension = excluded.extension,
                    file_size_bytes = excluded.file_size_bytes,
                    tags = excluded.tags,
                    metadata = excluded.metadata`,
            params: [assetId, mediaUrl, String(logoStats.size)],
        },
        {
            sql: `INSERT INTO pages (slug, site_id, title, description, content, content_mode, status)
                VALUES ('index', ?1, ?2, ?3, ?4, 1, 3)
                ON CONFLICT(slug) DO UPDATE SET
                    title = excluded.title,
                    description = excluded.description,
                    content = excluded.content,
                    content_mode = excluded.content_mode,
                    status = excluded.status
                WHERE pages.site_id = excluded.site_id`,
            params: [
                siteId,
                frontmatterValue(indexMarkdown, 'title'),
                frontmatterValue(indexMarkdown, 'description'),
                indexMarkdown,
            ],
        },
        {
            sql: `INSERT INTO pages (slug, site_id, title, description, content, content_mode, status)
                VALUES ('about', ?1, ?2, ?3, ?4, 1, 3)
                ON CONFLICT(slug) DO UPDATE SET
                    title = excluded.title,
                    description = excluded.description,
                    content = excluded.content,
                    content_mode = excluded.content_mode,
                    status = excluded.status
                WHERE pages.site_id = excluded.site_id`,
            params: [
                siteId,
                frontmatterValue(aboutMarkdown, 'title'),
                frontmatterValue(aboutMarkdown, 'description'),
                aboutMarkdown,
            ],
        },
    ]

    const objects = [
        {
            key: `raysite/themes/resource/${resourceName}/base.html`,
            contentType: 'text/html; charset=utf-8',
            content: baseTemplate,
        },
        {
            key: `raysite/themes/resource/${resourceName}/static/styles.css`,
            contentType: 'text/css; charset=utf-8',
            content: stylesheet,
        },
        {
            key: `raysite/medias/content/${assetId}.webp`,
            contentType: 'image/webp',
            content: logo,
        },
    ]

    for (const object of objects) {
        await uploadObject(object.key, object.contentType, object.content)
    }

    const applied = await apiJson(
        `/d1/database/${encodeURIComponent(databaseId)}/raw`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batch: statements }),
        },
    )
    if (applied.result.some((entry) => !entry.success)) {
        throw new Error(`Could not seed sample D1 records: ${JSON.stringify(applied.result)}`)
    }

    await verifySample()

    console.log('Sample RaySite CMS data is ready.')
    console.log(`Site: ${siteUrl}`)
    console.log(`About: ${appOrigin}/about`)
    console.log(`Theme: ${appOrigin}${stylesUrl}`)
    console.log(`Logo: ${appOrigin}${mediaUrl}`)
    console.log('Seeded: 2 pages, 1 asset, 1 site, 1 theme. CMS collections were not seeded.')
}

main().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
