import { Hono } from 'hono'

/*
import publicRenderer from './render'
import AssetsServer from './assets'

// Create a new Hono app instance
const app = new Hono()

// Public Route
app.route('/', publicRenderer)

app.route('/', AssetsServer)

export default app
*/

import publicRenderer from './render'
export default publicRenderer