import { type Context, type Next } from 'hono'

type HonoVariables = {
    session: any
    user: any
    database: any
    bucket: any
}

export type AppType = { 
    Bindings: Cloudflare.Env
    Variables: HonoVariables
}

export type AppContext = Context<AppType>

export { Next }
export type AppNext = Next