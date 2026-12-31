import isRecord from '#/utils/isRecord'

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
