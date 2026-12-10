import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { mkdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { cwd } from 'node:process'

const projectDirectory = cwd()
const usersDirectory = resolve(projectDirectory, 'users')
const themeDirectory = resolve(projectDirectory, 'src', 'theme')
const databaseDirectory = resolve(usersDirectory, 'database')

mkdirSync(databaseDirectory, { recursive: true })

const sqlite = new Database(resolve(databaseDirectory, 'database.sqlite'))
const db = drizzle(sqlite)

const binaryExtensions = new Set(['.avif', '.gif', '.ico', '.jpeg', '.jpg', '.png', '.webp'])

const objectDirectories = [
    { prefix: 'users/', directory: usersDirectory },
    { prefix: 'src/users/', directory: usersDirectory },
    { prefix: 'src/theme/', directory: themeDirectory },
]

const readObject = async (path: string): Promise<string | Uint8Array | null> => {
    const normalizedPath = path.replace(/\\/g, '/').replace(/^\/+/, '')

    if (normalizedPath.includes('\0') || normalizedPath.split('/').includes('..')) {
        return null
    }

    const objectDirectory = objectDirectories.find(({ prefix }) => normalizedPath.startsWith(prefix))
    if (!objectDirectory) return null

    const objectPath = resolve(objectDirectory.directory, normalizedPath.slice(objectDirectory.prefix.length))
    const relativePath = relative(objectDirectory.directory, objectPath)
    if (
        relativePath === '' ||
        relativePath === '..' ||
        relativePath.startsWith(`..${sep}`) ||
        isAbsolute(relativePath)
    ) {
        return null
    }

    try {
        if (binaryExtensions.has(extname(objectPath).toLowerCase())) {
            return await readFile(objectPath)
        }

        return await readFile(objectPath, 'utf8')
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
            return null
        }

        throw error
    }
}

const storage = {
    db,
    kv: null,
    objects: {
        read: readObject,
    },
}

export default storage
