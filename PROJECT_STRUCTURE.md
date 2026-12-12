# Project structure

Tree of project files, excluding Git metadata and generated/dependency directories (`.git/`, `node_modules/`, `dist/`, and `.wrangler/`).

```text
RaySiteCMS/
├── .github/
│   └── workflows/
│       └── astro.yml
├── .vscode/
│   ├── extensions.json
│   ├── launch.json
│   └── settings.json
├── adapters/
│   ├── cloudflare/                         [npm workspace: @raysite/adapter-cloudflare]
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── runtime.ts
│   │   │   └── storage.ts
│   │   ├── drizzle.config.ts
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   └── wrangler.jsonc
│   └── node/                               [npm workspace: @raysite/adapter-node]
│       ├── src/
│       │   ├── api.ts
│       │   ├── index.ts
│       │   ├── runtime.ts
│       │   └── storage.ts
│       ├── drizzle.config.ts
│       ├── package.json
│       └── server.mjs
├── drizzle/
│   └── kv/
│       ├── meta/
│       │   ├── 0000_snapshot.json
│       │   └── _journal.json
│       └── 0000_lowly_dakota_north.sql
├── drizzle.kv.config.ts
├── public/
│   ├── favicon.ico
│   └── favicon.png
├── src/
│   ├── db/
│   │   └── schema.ts
│   ├── theme/
│   │   ├── static/
│   │   │   └── styles.css
│   │   ├── base.html
│   │   ├── options.json
│   │   └── page.html
│   ├── app.ts
│   ├── engine.ts
│   ├── isValidString.ts
│   ├── markdown.ts
│   ├── pages.ts
│   ├── storage.ts
│   └── themeAssets.ts
├── users/
│   ├── pages/
│   │   ├── 404.md
│   │   ├── about.md
│   │   └── index.md
│   └── uploads/
│       └── logo.webp
├── .gitattributes
├── .gitignore
├── license.txt
├── package-lock.json
├── package.json                          [npm workspace root: raysite-cms; private]
├── pnpm-workspace.yaml
├── project.code-workspace
├── tsconfig.json
└── what.gif
```

## Direct npm packages

- `@raysite/adapter-cloudflare`
  - Dependencies: `drizzle-orm`, `hono`, `markdown-it`
  - Development: `@cloudflare/vite-plugin`, `@cloudflare/workers-types`, `@types/node`, `drizzle-kit`, `typescript`, `vite`, `wrangler`
- `@raysite/adapter-node`
  - Dependencies: `@hono/node-server`, `better-sqlite3`, `drizzle-orm`, `hono`, `markdown-it`
  - Development: `@cloudflare/workers-types`, `@types/better-sqlite3`, `@types/node`, `drizzle-kit`, `typescript`, `vite`

The root workspace defines scripts but no direct dependencies. Transitive packages are recorded in `package-lock.json` and are not listed individually here.
