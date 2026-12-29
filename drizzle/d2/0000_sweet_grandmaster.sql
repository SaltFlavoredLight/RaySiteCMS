CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`url` text,
	`mime_type` text NOT NULL,
	`extension` text NOT NULL,
	`file_size_bytes` integer DEFAULT 0 NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`uploaded_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_assets_mime_ext` ON `assets` (`mime_type`,`extension`);--> statement-breakpoint
CREATE INDEX `idx_assets_mime_type` ON `assets` (`mime_type`);--> statement-breakpoint
CREATE INDEX `idx_assets_created_at` ON `assets` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_assets_uploaded_by` ON `assets` (`uploaded_by`);--> statement-breakpoint
CREATE INDEX `idx_assets_uploaded_created` ON `assets` (`uploaded_by`,`created_at`);--> statement-breakpoint
CREATE TABLE `collection_item_facets` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`collection_id` text NOT NULL,
	`field_key` text NOT NULL,
	`value_text` text,
	`value_num` real,
	FOREIGN KEY (`item_id`) REFERENCES `collection_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_facets_col_key_num_item` ON `collection_item_facets` (`collection_id`,`field_key`,`value_num`,`item_id`);--> statement-breakpoint
CREATE INDEX `idx_facets_col_key_text_item` ON `collection_item_facets` (`collection_id`,`field_key`,`value_text`,`item_id`);--> statement-breakpoint
CREATE INDEX `idx_facets_item` ON `collection_item_facets` (`item_id`);--> statement-breakpoint
CREATE TABLE `collection_items` (
	`id` text PRIMARY KEY NOT NULL,
	`collection_id` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	`status` integer DEFAULT 0 NOT NULL,
	`published_at` integer,
	`published_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_collection_items_slug` ON `collection_items` (`collection_id`,`slug`);--> statement-breakpoint
CREATE INDEX `idx_collection_items_status` ON `collection_items` (`collection_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_items_col_status_slug` ON `collection_items` (`collection_id`,`status`,`slug`);--> statement-breakpoint
CREATE TABLE `collections` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`slug` text NOT NULL,
	`template_slug` text,
	`name` text NOT NULL,
	`fields` text DEFAULT '[]' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_collections_site_slug` ON `collections` (`site_id`,`slug`);--> statement-breakpoint
CREATE INDEX `idx_collections_template_slug` ON `collections` (`template_slug`);--> statement-breakpoint
CREATE TABLE `pages` (
	`slug` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`content` text NOT NULL,
	`content_mode` integer DEFAULT 1 NOT NULL,
	`status` integer DEFAULT 0 NOT NULL,
	`published_at` integer,
	`published_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_pages_site_id` ON `pages` (`site_id`);--> statement-breakpoint
CREATE INDEX `idx_pages_published_by` ON `pages` (`published_by`);--> statement-breakpoint
CREATE INDEX `idx_pages_status_published_at` ON `pages` (`status`,`published_at`);--> statement-breakpoint
CREATE INDEX `idx_pages_site_status_slug` ON `pages` (`site_id`,`status`,`slug`);--> statement-breakpoint
CREATE TABLE `sites` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`domain` text,
	`language` text DEFAULT 'en' NOT NULL,
	`theme_id` integer,
	FOREIGN KEY (`theme_id`) REFERENCES `themes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sites_domain_unique` ON `sites` (`domain`);--> statement-breakpoint
CREATE INDEX `idx_sites_theme_id` ON `sites` (`theme_id`);--> statement-breakpoint
CREATE TABLE `themes` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`resource_name` text NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`mode` integer DEFAULT 1 NOT NULL
);
