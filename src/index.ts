import { Hono } from 'hono'

const app = new Hono()

const HTML = `

<!DOCTYPE html>
<html>
<head>
    <title>My App</title>
    <link rel="stylesheet" href="/style.css">
</head>
<body>
    <h1>Hello World</h1>
    <script src="/script.js"></script>
</body>
</html>

`

const CSS = `

body {
    background: black;
    color: white;
}

`

const JS = `

console.log('Hello World!')

`

app.get('/', (c) => c.html(HTML))

app.get('/style.css', (c) => c.body(CSS, 200, {
    'Content-Type': 'text/css; charset=utf-8'
}))

app.get('/script.js', (c) => c.body(JS, 200, {
    'Content-Type': 'application/javascript; charset=utf-8'
}))

export default app