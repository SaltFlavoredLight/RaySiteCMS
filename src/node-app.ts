import { createApp } from './app'
import storage from './adapter/node'

export default createApp(() => storage)
