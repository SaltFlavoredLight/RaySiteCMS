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
