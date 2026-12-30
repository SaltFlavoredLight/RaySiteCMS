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
    <title>About RaySite</title>
</head>
<body>
    <h1>About RaySite</h1>
    <p>This Website is running on RaySite. RaySite is a CMS designed for everyone who want simple management of their website content.</p>
    <p>RaySite Do not Own, or Control the content of the websites it manages. Nor have copyright on this website. please reach out to the owner for any concerns.</p>
    <hr>
    <p> The Following is the Copy of License of RaySite</p>
    <p>Copyright (C) 2026-present Ray, All rights reserved.</p>
    <pre>${escapeHtml(licenseText)}</pre>
</body>
</html>`)
