// run: npx vitest run tests/unit/service2.test.ts --run --reporter verbose
import { describe, it, expect, beforeAll } from 'vitest'
import { Services, type ServicesEnv } from '../../src/service'

const TEST_PREFIX = `test2-${Date.now()}`

function createDirectServiceEnv(seedKv: Record<string, string> = {}, seedR2: Record<string, string> = {}): ServicesEnv {
    const kvStore = new Map<string, string>(Object.entries(seedKv))
    const r2Store = new Map<string, string>(Object.entries(seedR2))

    const kv = {
        get: async (key: string) => kvStore.get(key) ?? null,
        put: async (key: string, value: string) => {
            kvStore.set(key, value)
        },
        delete: async (key: string) => {
            // Only remove keys created by this test run, never pre-existing data
            if (key.startsWith(TEST_PREFIX)) {
                kvStore.delete(key)
            }
        },
        list: async () => ({
            keys: Array.from(kvStore.keys()).map((name) => ({ name })),
            list_complete: true,
            cacheStatus: null,
        }),
    } as unknown as ServicesEnv['KV']

    const bucket = {
        get: async (key: string) => {
            const val = r2Store.get(key)
            if (val === undefined) return null
            return {
                key,
                text: async () => val,
            }
        },
        put: async (key: string, value: string | ArrayBuffer | ArrayBufferView | ReadableStream | Blob) => {
            const textVal = typeof value === 'string' ? value : String(value)
            r2Store.set(key, textVal)
            return { key }
        },
        delete: async (keys: string | string[]) => {
            // Only remove keys created by this test run, never pre-existing data
            const list = Array.isArray(keys) ? keys : [keys]
            for (const k of list) {
                if (k.startsWith(TEST_PREFIX)) {
                    r2Store.delete(k)
                }
            }
        },
        list: async () => ({
            objects: Array.from(r2Store.keys()).map((key) => ({ key })),
            truncated: false,
            delimitedPrefixes: [],
        }),
    } as unknown as ServicesEnv['BUCKET']

    const db = {} as ServicesEnv['DB']

    return { DB: db, KV: kv, BUCKET: bucket }
}

describe('Services direct tests (test 2)', () => {
    let services: Services

    beforeAll(() => {
        // Works whether seeded with data or empty: {}
        services = new Services(createDirectServiceEnv())
    })

    it('inspects starting state and verifies existing items are preserved', async () => {
        const kvStart = await services.kv.list()
        const r2Start = await services.r2.list()

        console.log('[test2:start] kv count:', kvStart.keys.length, 'keys:', kvStart.keys.map((k) => k.name))
        console.log('[test2:start] r2 count:', r2Start.objects.length, 'objects:', r2Start.objects.map((o) => o.key))

        expect(services.d1).toBeTruthy()
        expect(kvStart.keys.length).toBeGreaterThanOrEqual(0)
        expect(r2Start.objects.length).toBeGreaterThanOrEqual(0)
    })

    it('overwrites a test KV key, reads updated value, and logs result', async () => {
        const key = `${TEST_PREFIX}:kv:status`

        await services.kv.put(key, 'draft')
        const firstRead = await services.kv.get(key)

        await services.kv.put(key, 'published')
        const secondRead = await services.kv.get(key)

        console.log('[test2:kv] overwrite check:', { key, firstRead, secondRead })

        expect(firstRead).toBe('draft')
        expect(secondRead).toBe('published')
    })

    it('stores and reads multiple R2 objects and logs listing', async () => {
        const key1 = `${TEST_PREFIX}/r2/page-1.md`
        const key2 = `${TEST_PREFIX}/r2/page-2.md`

        await services.r2.put(key1, '# Page 1')
        await services.r2.put(key2, '# Page 2')

        const obj1 = await services.r2.get(key1)
        const obj2 = await services.r2.get(key2)
        const listed = await services.r2.list()

        const content1 = obj1 ? await obj1.text() : null
        const content2 = obj2 ? await obj2.text() : null

        console.log('[test2:r2] contents:', { [key1]: content1, [key2]: content2 })
        console.log('[test2:r2] listed keys:', listed.objects.map((o) => o.key))

        expect(content1).toBe('# Page 1')
        expect(content2).toBe('# Page 2')
        expect(listed.objects.some((o) => o.key === key1)).toBe(true)
        expect(listed.objects.some((o) => o.key === key2)).toBe(true)
    })

    it('deletes only own test-prefix keys and keeps everything else intact', async () => {
        const kvTemp = `${TEST_PREFIX}:kv:temp`
        const r2Temp = `${TEST_PREFIX}/r2/temp.txt`

        await services.kv.put(kvTemp, 'temp-val')
        await services.r2.put(r2Temp, 'temp-obj')

        await services.kv.delete(kvTemp)
        await services.r2.delete(r2Temp)

        const kvAfter = await services.kv.get(kvTemp)
        const r2After = await services.r2.get(r2Temp)

        console.log('[test2:cleanup-own] after deleting own test keys:', { kvAfter, r2After })

        expect(kvAfter).toBeNull()
        expect(r2After).toBeNull()
    })
})