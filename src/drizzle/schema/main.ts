import { sql } from "drizzle-orm";
import {
    sqliteTable,
    text,
    integer,
    real,
    index,
    uniqueIndex,
} from "drizzle-orm/sqlite-core";
// import * from "#/drizzle/schema/auth"; // stand by...... Auth is disabled right now; wire up user relations only after the merge happens

// Supported field types for user-defined custom collections (e.g., House Product, Events, etc.)
export type CollectionFieldType =
    | "text"
    | "number"
    | "boolean"
    | "date"
    | "select"
    | "asset"
    | "relation";

// Schema definition for a single dynamic field inside a custom collection
export interface CollectionFieldSchema {
    key: string;
    label: string;
    type: CollectionFieldType;
    required?: boolean;
    filterable?: boolean; // Indexes scalar values into collection_item_facets on save for fast filtering
    searchable?: boolean; // Marks field for keyword/text search
    options?: string[]; // Allowed options when type is "select"
}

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
        // better-auth user ID of who published/scheduled the page (auth disabled until after merge)
        publishedBy: text("published_by"),
        /**
        // Enable after auth merge so publishedBy enforces a foreign key to user.id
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
        // Speeds up public page lookups by site, published status, and slug
        index("idx_pages_site_status_slug").on(
            table.siteId,
            table.status,
            table.slug
        ),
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
        // better-auth user ID of who uploaded the asset (auth disabled until after merge)
        uploadedBy: text("uploaded_by"),
        /**
        // Enable after auth merge so uploadedBy enforces a foreign key to user.id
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
        // Speeds up filtering/ordering assets by uploader and upload time
        index("idx_assets_uploaded_created").on(table.uploadedBy, table.createdAt),
    ]
);

// 5A. COLLECTIONS (User-customizable content types & field schemas; slug supports template matching without hardcoding "article")
export const collections = sqliteTable(
    "collections",
    {
        // UUID primary key
        id: text("id")
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),
        // Owning site
        siteId: text("site_id")
            .notNull()
            .references(() => sites.id, { onDelete: "cascade" }),
        // Collection slug used in routes/queries and default render template resolution (e.g., "house-product")
        slug: text("slug").notNull(),
        // Optional explicit render template slug; falls back to collection slug when null
        templateSlug: text("template_slug"),
        // Human-readable collection name
        name: text("name").notNull(),
        // Editable field definitions so users can customize collection fields without D1 schema migrations
        fields: text("fields", { mode: "json" })
            .$type<CollectionFieldSchema[]>()
            .notNull()
            .default(sql`'[]'`),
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
        uniqueIndex("uq_collections_site_slug").on(table.siteId, table.slug),
        index("idx_collections_template_slug").on(table.templateSlug),
    ]
);

// 5B. COLLECTION ITEMS (Entries with dynamic JSON payload so users can edit any field anytime)
// status: 0 = draft, 1 = pending, 2 = schedule, 3 = published
export const collectionItems = sqliteTable(
    "collection_items",
    {
        // UUID primary key kept stable even if slug changes
        id: text("id")
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),
        // Parent custom collection
        collectionId: text("collection_id")
            .notNull()
            .references(() => collections.id, { onDelete: "cascade" }),
        // Item slug within the collection
        slug: text("slug").notNull(),
        // Primary display title for admin lists and previews
        title: text("title").notNull(),
        // Full editable field values keyed by CollectionFieldSchema.key
        data: text("data", { mode: "json" })
            .$type<Record<string, unknown>>()
            .notNull()
            .default(sql`'{}'`),
        // Workflow status: 0 = draft, 1 = pending, 2 = schedule, 3 = published
        status: integer("status").notNull().default(0),
        // Scheduled or actual publish timestamp (Unix seconds)
        publishedAt: integer("published_at", { mode: "timestamp" }),
        // better-auth user ID of who published/scheduled the item (auth disabled until after merge)
        publishedBy: text("published_by"),
        /**
        // Enable after auth merge so publishedBy enforces a foreign key to user.id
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
        uniqueIndex("uq_collection_items_slug").on(table.collectionId, table.slug),
        index("idx_collection_items_status").on(table.collectionId, table.status),
        // Speeds up read-heavy public lookups by collection, published status, and slug
        index("idx_items_col_status_slug").on(
            table.collectionId,
            table.status,
            table.slug
        ),
    ]
);

// 5C. COLLECTION ITEM FACETS (Extracted filterable scalar rows for fast indexed search without altering table columns)
export const collectionItemFacets = sqliteTable(
    "collection_item_facets",
    {
        // UUID primary key
        id: text("id")
            .primaryKey()
            .$defaultFn(() => crypto.randomUUID()),
        // Parent collection item
        itemId: text("item_id")
            .notNull()
            .references(() => collectionItems.id, { onDelete: "cascade" }),
        // Owning collection for scoped facet queries
        collectionId: text("collection_id")
            .notNull()
            .references(() => collections.id, { onDelete: "cascade" }),
        // Field key matching CollectionFieldSchema.key (e.g., "price", "bedrooms", "city")
        fieldKey: text("field_key").notNull(),
        // Normalized text/select/boolean facet value
        valueText: text("value_text"),
        // Numeric/date facet value for range and comparison queries
        valueNum: real("value_num"),
    },
    (table) => [
        // Speeds up numeric/date range filters within a collection and field
        index("idx_facets_col_key_num_item").on(
            table.collectionId,
            table.fieldKey,
            table.valueNum,
            table.itemId
        ),
        // Speeds up text/select/boolean facet filters within a collection and field
        index("idx_facets_col_key_text_item").on(
            table.collectionId,
            table.fieldKey,
            table.valueText,
            table.itemId
        ),
        // Speeds up deleting/rebuilding facets when an item is updated or removed
        index("idx_facets_item").on(table.itemId),
    ]
);