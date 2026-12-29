import { type Context } from 'hono'
import licenseText from '../../license.txt?raw'

const htmlEntities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
}

const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => htmlEntities[character] ?? character)

export const aboutHandler = (c: Context) =>
    c.html(`<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>RaySite License</title>
</head>
<body>
    <h1>RaySite License</h1>
    <pre>${escapeHtml(licenseText)}</pre>
</body>
</html>`)
