// run: npx vitest run tests/unit/service1.test.ts --run --reporter verbose
import { describe, it, expect, beforeAll } from 'vitest'
import { Services, type ServicesEnv } from '../../src/service'

const TEST_PREFIX = `test-run-${Date.now()}`

function createTestEnv(): ServicesEnv {
    const kvStore = new Map<string, string>()
    const r2Store = new Map<string, string | ArrayBuffer | ArrayBufferView | ReadableStream | Blob>()

    const kv = {
        get: async (key: string) => kvStore.get(key) ?? null,
        put: async (key: string, value: string) => {
            kvStore.set(key, value)
        },
        delete: async (key: string) => {
            kvStore.delete(key)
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
                text: async () => (typeof val === 'string' ? val : String(val)),
            }
        },
        put: async (key: string, value: string | ArrayBuffer | ArrayBufferView | ReadableStream | Blob) => {
            r2Store.set(key, value)
            return { key }
        },
        delete: async (_keys: string | string[]) => {
            // Non-destructive: never delete existing objects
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

describe('Services inspection & non-destructive tests', () => {
    let services: Services

    beforeAll(() => {
        services = new Services(createTestEnv())
    })

    it('views initial state and bindings', async () => {
        const kvInitial = await services.kv.list()
        const r2Initial = await services.r2.list()

        console.log('[initial] d1 ready:', Boolean(services.d1))
        console.log('[initial] kv keys:', kvInitial.keys.map((k) => k.name))
        console.log('[initial] r2 objects:', r2Initial.objects.map((o) => o.key))

        expect(services.d1).toBeDefined()
        expect(Array.isArray(kvInitial.keys)).toBe(true)
        expect(Array.isArray(r2Initial.objects)).toBe(true)
    })

    it('writes, reads back, and logs KV results', async () => {
        const key1 = `${TEST_PREFIX}:kv:greeting`
        const key2 = `${TEST_PREFIX}:kv:count`

        await services.kv.put(key1, 'hello from test')
        await services.kv.put(key2, '42')

        const val1 = await services.kv.get(key1)
        const val2 = await services.kv.get(key2)
        const missing = await services.kv.get(`${TEST_PREFIX}:kv:does-not-exist`)
        const afterList = await services.kv.list()

        console.log('[kv] read back:', { [key1]: val1, [key2]: val2, missing })
        console.log('[kv] total keys now:', afterList.keys.length)

        expect(val1).toBe('hello from test')
        expect(val2).toBe('42')
        expect(missing).toBeNull()
    })

    it('writes, reads back, and logs R2 results', async () => {
        const keyA = `${TEST_PREFIX}/r2/note-a.txt`
        const keyB = `${TEST_PREFIX}/r2/note-b.txt`

        await services.r2.put(keyA, 'first local object')
        await services.r2.put(keyB, 'second local object')

        const objA = await services.r2.get(keyA)
        const objB = await services.r2.get(keyB)
        const missingObj = await services.r2.get(`${TEST_PREFIX}/r2/missing.txt`)
        const afterList = await services.r2.list()

        const textA = objA ? await objA.text() : null
        const textB = objB ? await objB.text() : null

        console.log('[r2] read back:', { [keyA]: textA, [keyB]: textB, missingObj })
        console.log('[r2] total objects now:', afterList.objects.length)

        expect(textA).toBe('first local object')
        expect(textB).toBe('second local object')
        expect(missingObj).toBeNull()
    })
})