import { App } from '../../../src/app'
import { NodeRuntime } from './runtime'

const runtime = new NodeRuntime()
runtime.attach(App(runtime.services))

export default runtime
