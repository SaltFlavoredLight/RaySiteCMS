export interface StoredObject {
    text(): Promise<string>
    arrayBuffer(): Promise<ArrayBuffer>
}

export interface StorageAPI {
    database: unknown
    keyvalue: unknown
    objects: {
        get(key: string): Promise<StoredObject | null>
    }
}

export type RuntimeEnvironment = {
    Bindings: object
    Variables: {
        storage: StorageAPI
    }
}