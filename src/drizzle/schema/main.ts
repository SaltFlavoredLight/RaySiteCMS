import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
// import * from "./auth"; // stand by......


// 1. SITES
export const sites = sqliteTable(
    "sites",
    {
        // Unique site identifier
        id: text("id")
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),
        // Display name of the site
        name: text("name").notNull(),
        // Unique custom or host domain for the site
        domain: text("domain").unique(),
        // 2-letter language code (e.g., "en", "es", "ja", "fr")
        language: text("language").notNull().default("en"),
        // Global theme linked to themes.id (declared below as table 3)
        themeId: integer("theme_id").references(() => themes.id, {
            onDelete: "set null",
        }),
    },
    (table) => [index("idx_sites_theme_id").on(table.themeId)]
);

// 2. PAGES
// contentMode: 1 = Markdown, 2 = JSON, 3 = HTML
// status: 0 = draft, 1 = pending, 2 = schedule, 3 = published
export const pages = sqliteTable(
    "pages",
    {
        // Slug used directly as primary key
        slug: text("slug").primaryKey(),
        // Owning site
        siteId: text("site_id")
            .notNull()
            .references(() => sites.id, { onDelete: "cascade" }),
        // Page title
        title: text("title").notNull(),
        // Short summary / meta description
        description: text("description"),
        // Raw content stored as a string
        content: text("content").notNull(),
        // Render mode: 1 = Markdown, 2 = JSON, 3 = HTML
        contentMode: integer("content_mode").notNull().default(1),
        // Workflow status: 0 = draft, 1 = pending, 2 = schedule, 3 = published
        status: integer("status").notNull().default(0),
        // Scheduled or actual publish timestamp (Unix seconds)
        publishedAt: integer("published_at", { mode: "timestamp" }),
        // better-auth user ID of who published/scheduled the page
        publishedBy: text("published_by"),
        /**
        publishedBy: text("published_by").references(() => user.id, {
            onDelete: "set null",
        }),
         */
        // Creation timestamp (Unix seconds)
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        // Last updated timestamp (Unix seconds)
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (table) => [
        index("idx_pages_site_id").on(table.siteId),
        index("idx_pages_published_by").on(table.publishedBy),
        index("idx_pages_status_published_at").on(table.status, table.publishedAt),
    ]
);

// 3. THEMES (Numeric ID primary key; holds theme name, R2 resource slug, design tokens, and mode)
export const themes = sqliteTable("themes", {
    // Numeric primary key for the theme
    id: integer("id").primaryKey(),
    // Display name of the theme
    name: text("name").notNull(),
    // Corresponding slug/key name in R2 storage
    resourceName: text("resource_name").notNull(),
    // Design tokens & theme configuration as JSON
    config: text("config", { mode: "json" })
        .$type<Record<string, unknown>>()
        .notNull()
        .default(sql`'{}'`),
    // Theme mode (currently 1 only; reserved for future expansion)
    mode: integer("mode").notNull().default(1),
});

// 4. ASSETS (Shared across all sites; UUID primary key; plain string tags; supports any media type)
export const assets = sqliteTable(
    "assets",
    {
        // UUID primary key
        id: text("id")
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),
        // Human-readable asset name or filename
        name: text("name").notNull(),
        // Optional public or CDN URL for delivery
        url: text("url"),
        // Exact MIME type for filtering (e.g., "image/webp", "video/mp4", "application/pdf")
        mimeType: text("mime_type").notNull(),
        // Lowercase file extension without leading dot (kept explicitly even when predictable from MIME/name)
        extension: text("extension").notNull(),
        // File size in bytes for filtering/sorting
        fileSizeBytes: integer("file_size_bytes").notNull().default(0),
        // Freeform string tags array (no separate tags table or colors needed)
        tags: text("tags", { mode: "json" })
            .$type<string[]>()
            .notNull()
            .default(sql`'[]'`),
        // Filterable extra metadata (e.g., { "campaign": "launch", "format": "16:9", "author": "studio" })
        metadata: text("metadata", { mode: "json" })
            .$type<Record<string, unknown>>()
            .notNull()
            .default(sql`'{}'`),
        // better-auth user ID of who uploaded the asset
        uploadedBy: text("uploaded_by"),
        /**
        uploadedBy: text("uploaded_by").references(() => user.id, {
            onDelete: "set null",
        }),
         */
        // Creation timestamp (Unix seconds)
        createdAt: integer("created_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
        // Last updated timestamp (Unix seconds)
        updatedAt: integer("updated_at", { mode: "timestamp" })
            .notNull()
            .default(sql`(unixepoch())`),
    },
    (table) => [
        index("idx_assets_mime_ext").on(table.mimeType, table.extension),
        index("idx_assets_mime_type").on(table.mimeType),
        index("idx_assets_created_at").on(table.createdAt),
        index("idx_assets_uploaded_by").on(table.uploadedBy),
    ]
);