import { type Context } from 'hono'

export type AppType = { 
    Bindings: CloudflareBindings
}

export type AppContext = Context<AppType>