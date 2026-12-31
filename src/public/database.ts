import { drizzle } from 'drizzle-orm/d1'
import * as schema from '#/drizzle/schema'

// Create the D1 database instance with the RaySite schema available to Drizzle.
export const createDatabase = (binding: CloudflareBindings['DATABASE']) =>
    drizzle(binding, { schema })

// Normalize unknown values before reading theme configuration fields.
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

// Build the template data used to expose theme tokens to the render engine.
export const themeTemplateData = (config: unknown) => {
    const configRecord = isRecord(config) ? config : {}
    const themesConfig = isRecord(configRecord.themes) ? configRecord.themes : configRecord

    // Accept either the singular token key or the plural tokens key.
    const tokens = isRecord(themesConfig.token)
        ? themesConfig.token
        : isRecord(themesConfig.tokens)
            ? themesConfig.tokens
            : themesConfig

    return {
        raysite: {
            themes: {
                token: tokens,
            },
        },
    }
}
