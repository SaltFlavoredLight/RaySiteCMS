import { createApp } from './app'
import { createCloudflareStorage } from './storage'

export default createApp((context) => createCloudflareStorage(context.env))