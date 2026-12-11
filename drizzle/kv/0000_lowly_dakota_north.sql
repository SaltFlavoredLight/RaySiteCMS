CREATE TABLE `kv_entries` (
	`key` text PRIMARY KEY NOT NULL,
	`value` blob NOT NULL,
	`metadata` text,
	`expiration` integer
);
