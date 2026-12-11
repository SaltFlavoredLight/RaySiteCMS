import { App } from '../../../src/app'
import { CloudflareRuntime } from './runtime'

const runtime = new CloudflareRuntime()
runtime.attach(App((context) => runtime.services(context.env)))

export default runtime.output