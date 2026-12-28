CREATE TABLE `rate_limit` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`last_request` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);--> statement-breakpoint
ALTER TABLE `session` ADD `session_type` text DEFAULT 'standard';--> statement-breakpoint
ALTER TABLE `user` ADD `user_profile` text DEFAULT '{}';--> statement-breakpoint
ALTER TABLE `user` ADD `user_roles` text DEFAULT '{}';