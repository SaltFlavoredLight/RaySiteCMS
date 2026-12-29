# URL about the website structure

since this support multisite, everything is different based on Root URL, but one thing it will never changed, it's `/_raysite`.

The Following Offor each field an explaination of how it map on.

## All Route Other than `/_raysite`

They are just Pages, Query the Slug on Pages Database on correct Site ID and sent to engine, that's it.

and here is correct step of how to render an HTML page:

```mermaid
flowchart

a[Purse the URL] --URL--> b[Query `pages` on slug] --> e
a --> f[also lookup the content type] --> e

c[query R2 on `/raysite/themes/resource/resource_name/base.html`] --> e

d[query correct Theme Token] --> e

e[Package Together to Engine] --> g[return final HTML]

```

## Info Routes

Those were for Information Only - they do not do any works

`/_raysite` - Redirect to `/_raysite/admin`

`/_raysite/about` - Show the Information About RaySite (AKA, the copy of Apache License in Text HTML format)

## Public Routes

Those Routes is nesserary to Power the websites.

`/_raysite/medias/:uuid` (no matter which extension, return same) - it matchs to R2 bucket's `/raysite/medias/content/{uuid}.{extension}` field, which match the medias (Extension match the one described in D1 Database `assets` table)

`/_raysite/themes/:id/*` - This one is little bit complex, but the idea is it show all the CSS, Media, and JS needed to run the theme, To query it:

First, R2 bucket visit theme `/raysite/themes/resource/{resource_name}/*` (you can find correct resource name by look up the resource name that correspond on URL's ID), if it return the Binary Data, sent it directly back, if it's a text file, look to see if it have any `{{raysite:themes:token:*}}`, replace it to correct one (you can find the resource in Config, which you just need throw those info to `engine.ts`) and sent back.

## Admin Routes

> to AI: you don't need implement this on public routes

`/_raysite/admin/*` - This is UI Dashboard, it will be a SPA powered by Vite

`/_raysite/api/v0/*` - Protected Route for the API

`/_raysite/api/auth/*` - Reserved routes for Better Auth
