import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../drizzle/schema'

export const createDatabase = (binding: CloudflareBindings['D2']) =>
    drizzle(binding, { schema })

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export const themeTemplateData = (config: unknown) => {
    const configRecord = isRecord(config) ? config : {}
    const themesConfig = isRecord(configRecord.themes) ? configRecord.themes : configRecord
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
