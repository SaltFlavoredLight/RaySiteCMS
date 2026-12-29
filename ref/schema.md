# Drizzle D1 Schema & Custom Collections Reference

## Overview

* **Database:** Cloudflare D1 (SQLite) with `drizzle-orm/sqlite-core`.
* **Auth status:** Auth is disabled for now (`better-auth` foreign-key references to `user.id` are commented out until after the auth merge happens).
* **Custom collections model:** Uses `collections` (schema & field definitions + slug/template mapping), `collection_items` (editable JSON `data` payload per item), and `collection_item_facets` (extracted scalar values for indexed filtering across collections without altering table columns).

---

## Entity Relationships

| Parent / Source | Target | Relationship / Behavior |
| --- | --- | --- |
| `themes.id` | `sites.theme_id` | Optional global theme (`onDelete: "set null"`). |
| `sites.id` | `pages.site_id` | Owning site (`onDelete: "cascade"`). |
| `sites.id` | `collections.site_id` | Owning site (`onDelete: "cascade"`). |
| `collections.id` | `collection_items.collection_id` | Parent collection (`onDelete: "cascade"`). |
| `collection_items.id` | `collection_item_facets.item_id` | Parent item (`onDelete: "cascade"`). |
| `collections.id` | `collection_item_facets.collection_id` | Scoped collection (`onDelete: "cascade"`). |
| `user.id` *(standby)* | `pages.published_by`, `assets.uploaded_by`, `collection_items.published_by` | Commented out until auth merge (`onDelete: "set null"`). |

---

## Tables & Columns

### 1. `sites`

Represents a site/tenant in the CMS.

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `text` | `id` | Primary key; defaults to `crypto.randomUUID()`. |
| `name` | `text` | `name` | Not null; display name of the site. |
| `domain` | `text` | `domain` | Unique; custom or host domain. |
| `language` | `text` | `language` | Not null; default `"en"` (2-letter code). |
| `theme_id` | `integer` | `themeId` | References `themes.id` (`onDelete: "set null"`). |

* **Indexes:** `idx_sites_theme_id` on `(theme_id)`.

---

### 2. `pages`

Stores site pages across content render modes and workflow statuses.

* **Content modes (`content_mode`):** `1` = Markdown, `2` = JSON, `3` = HTML
* **Workflow statuses (`status`):** `0` = draft, `1` = pending, `2` = schedule, `3` = published

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `slug` | `text` | `slug` | Primary key. |
| `site_id` | `text` | `siteId` | Not null; references `sites.id` (`onDelete: "cascade"`). |
| `title` | `text` | `title` | Not null. |
| `description` | `text` | `description` | Nullable summary / meta description. |
| `content` | `text` | `content` | Not null; raw content string. |
| `content_mode` | `integer` | `contentMode` | Not null; default `1`. |
| `status` | `integer` | `status` | Not null; default `0`. |
| `published_at` | `integer` | `publishedAt` | Timestamp mode (`mode: "timestamp"`), Unix seconds. |
| `published_by` | `text` | `publishedBy` | `better-auth` user ID (FK to `user.id` on standby until auth merge). |
| `created_at` | `integer` | `createdAt` | Not null; timestamp default `sql`(unixepoch())``. |
| `updated_at` | `integer` | `updatedAt` | Not null; timestamp default `sql`(unixepoch())``. |

* **Indexes:**
* `idx_pages_site_id` on `(site_id)`
* `idx_pages_published_by` on `(published_by)`
* `idx_pages_status_published_at` on `(status, published_at)`
* `idx_pages_site_status_slug` on `(site_id, status, slug)`

---

### 3. `themes`

Holds theme metadata, R2 resource slug, JSON design tokens, and mode.

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `integer` | `id` | Primary key (numeric ID). |
| `name` | `text` | `name` | Not null; display name. |
| `resource_name` | `text` | `resourceName` | Not null; slug/key name in R2 storage. |
| `config` | `text` | `config` | JSON mode (`Record<string, unknown>`), not null, default `'{}'`. |
| `mode` | `integer` | `mode` | Not null; default `1` (currently `1` only). |

---

### 4. `assets`

Shared media/file pool across all sites using a UUID primary key, plain string `tags`, and flexible `metadata`.

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `text` | `id` | Primary key (UUID); defaults to `crypto.randomUUID()`. |
| `name` | `text` | `name` | Not null; asset name or filename. |
| `url` | `text` | `url` | Optional public or CDN URL. |
| `mime_type` | `text` | `mimeType` | Not null (e.g., `"image/webp"`, `"video/mp4"`, `"application/pdf"`). |
| `extension` | `text` | `extension` | Not null; lowercase extension without leading dot. |
| `file_size_bytes` | `integer` | `fileSizeBytes` | Not null; default `0`. |
| `tags` | `text` | `tags` | JSON mode (`string[]`), not null, default `'[]'`. |
| `metadata` | `text` | `metadata` | JSON mode (`Record<string, unknown>`), not null, default `'{}'`. |
| `uploaded_by` | `text` | `uploadedBy` | `better-auth` user ID (FK to `user.id` on standby until auth merge). |
| `created_at` | `integer` | `createdAt` | Not null; timestamp default `sql`(unixepoch())``. |
| `updated_at` | `integer` | `updatedAt` | Not null; timestamp default `sql`(unixepoch())``. |

* **Indexes:**
* `idx_assets_mime_ext` on `(mime_type, extension)`
* `idx_assets_mime_type` on `(mime_type)`
* `idx_assets_created_at` on `(created_at)`
* `idx_assets_uploaded_by` on `(uploaded_by)`
* `idx_assets_uploaded_created` on `(uploaded_by, created_at)`

---

### 5A. `collections`

Defines user-customizable content types (such as `house-product`, `events`, or `products`) and their field schemas so users can customize fields without D1 schema migrations, while resolving templates by slug.

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `text` | `id` | Primary key (UUID); defaults to `crypto.randomUUID()`. |
| `site_id` | `text` | `siteId` | Not null; references `sites.id` (`onDelete: "cascade"`). |
| `slug` | `text` | `slug` | Not null; route/query identifier and default render template slug. |
| `template_slug` | `text` | `templateSlug` | Optional explicit template slug; falls back to `slug` when null. |
| `name` | `text` | `name` | Not null; human-readable collection name. |
| `fields` | `text` | `fields` | JSON mode (`CollectionFieldSchema[]`), not null, default `'[]'`. |
| `created_at` | `integer` | `createdAt` | Not null; timestamp default `sql`(unixepoch())``. |
| `updated_at` | `integer` | `updatedAt` | Not null; timestamp default `sql`(unixepoch())``. |

* **Indexes:**
* Unique index `uq_collections_site_slug` on `(site_id, slug)`
* `idx_collections_template_slug` on `(template_slug)`

---

### 5B. `collection_items`

Stores entries inside custom collections with a dynamic JSON `data` object so users can edit fields anytime.

* **Workflow statuses (`status`):** `0` = draft, `1` = pending, `2` = schedule, `3` = published

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `text` | `id` | Primary key (UUID); stays stable if `slug` changes. |
| `collection_id` | `text` | `collectionId` | Not null; references `collections.id` (`onDelete: "cascade"`). |
| `slug` | `text` | `slug` | Not null; item slug within the collection. |
| `title` | `text` | `title` | Not null; primary display title. |
| `data` | `text` | `data` | JSON mode (`Record<string, unknown>`), not null, default `'{}'`. |
| `status` | `integer` | `status` | Not null; default `0`. |
| `published_at` | `integer` | `publishedAt` | Timestamp mode (`mode: "timestamp"`), Unix seconds. |
| `published_by` | `text` | `publishedBy` | `better-auth` user ID (FK to `user.id` on standby until auth merge). |
| `created_at` | `integer` | `createdAt` | Not null; timestamp default `sql`(unixepoch())``. |
| `updated_at` | `integer` | `updatedAt` | Not null; timestamp default `sql`(unixepoch())``. |

* **Indexes:**
* Unique index `uq_collection_items_slug` on `(collection_id, slug)`
* `idx_collection_items_status` on `(collection_id, status)`
* `idx_items_col_status_slug` on `(collection_id, status, slug)`

---

### 5C. `collection_item_facets`

Stores extracted scalar values for fields marked `filterable: true` (or searchable facets) so range and text/select queries can use SQLite B-tree indexes across one or multiple collections without adding new SQL columns per user field.

| Column | SQLite Type | Drizzle Field | Notes & Constraints |
| --- | --- | --- | --- |
| `id` | `text` | `id` | Primary key (UUID); defaults to `crypto.randomUUID()`. |
| `item_id` | `text` | `itemId` | Not null; references `collection_items.id` (`onDelete: "cascade"`). |
| `collection_id` | `text` | `collectionId` | Not null; references `collections.id` (`onDelete: "cascade"`). |
| `field_key` | `text` | `fieldKey` | Not null; matches `CollectionFieldSchema.key` (e.g., `"price"`). |
| `value_text` | `text` | `valueText` | Nullable; normalized text/select/boolean facet value. |
| `value_num` | `real` | `valueNum` | Nullable; numeric/date value for range and comparison queries. |

* **Indexes:**
* `idx_facets_col_key_num_item` on `(collection_id, field_key, value_num, item_id)`
* `idx_facets_col_key_text_item` on `(collection_id, field_key, value_text, item_id)`
* `idx_facets_item` on `(item_id)`

---

## Drizzle D1 Schema (`schema.ts`)

```ts
import { sql } from "drizzle-orm";
import {
    sqliteTable,
    text,
    integer,
    real,
    index,
    uniqueIndex,
} from "drizzle-orm/sqlite-core";
// import * from "./auth"; // stand by...... Auth is disabled right now; wire up user relations only after the merge happens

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

```

---

## Multi-Collection Price Range Query Example (3–10 USD)

```sql
SELECT DISTINCT
  ci.id,
  ci.slug AS item_slug,
  ci.title,
  ci.data,
  c.id AS collection_id,
  c.slug AS collection_slug,
  c.name AS collection_name,
  COALESCE(c.template_slug, c.slug) AS render_template_slug,
  cif.value_num AS price_usd
FROM collection_item_facets cif
INNER JOIN collection_items ci
  ON ci.id = cif.item_id
INNER JOIN collections c
  ON c.id = cif.collection_id
WHERE cif.field_key = 'price'
  AND cif.value_num BETWEEN 3 AND 10
  AND ci.status = 3
ORDER BY cif.value_num ASC, ci.title ASC;

```
