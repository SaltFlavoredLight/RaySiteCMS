// Normalize unknown values before reading theme configuration fields.
export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export default isRecord