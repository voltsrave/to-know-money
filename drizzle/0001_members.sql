-- ADR 0004: หลายสมาชิก แต่ละคนมีสมุดของตัวเอง
-- เขียนเองแทนที่ drizzle-kit สร้าง เพื่อย้ายข้อมูลเดิมเข้าสมุดของผู้ดูแล
-- (D1 เปิด foreign key ตลอด จึงเพิ่ม book_id แบบ nullable แล้วให้แอปใส่ค่าเสมอ)
ALTER TABLE `user` ADD `role` text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE `user` ADD `deactivated_at` integer;--> statement-breakpoint
UPDATE `user` SET `role` = 'admin' WHERE `id` = (SELECT `id` FROM `user` ORDER BY `created_at`, `id` LIMIT 1);--> statement-breakpoint
CREATE TABLE `books` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `books_owner_idx` ON `books` (`owner_id`);--> statement-breakpoint
INSERT INTO `books` (`owner_id`, `name`, `created_at`) SELECT `id`, 'สมุดของ ' || `name`, `created_at` FROM `user` ORDER BY `created_at`, `id`;--> statement-breakpoint
CREATE TABLE `invites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token_hash` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`used_by` text,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`used_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invites_token_hash_unique` ON `invites` (`token_hash`);--> statement-breakpoint
ALTER TABLE `categories` ADD `book_id` integer REFERENCES `books`(`id`) ON DELETE cascade;--> statement-breakpoint
UPDATE `categories` SET `book_id` = (SELECT b.`id` FROM `books` b JOIN `user` u ON u.`id` = b.`owner_id` WHERE u.`role` = 'admin');--> statement-breakpoint
CREATE INDEX `categories_book_idx` ON `categories` (`book_id`);--> statement-breakpoint
ALTER TABLE `entries` ADD `book_id` integer REFERENCES `books`(`id`) ON DELETE cascade;--> statement-breakpoint
UPDATE `entries` SET `book_id` = (SELECT b.`id` FROM `books` b JOIN `user` u ON u.`id` = b.`owner_id` WHERE u.`role` = 'admin');--> statement-breakpoint
CREATE INDEX `entries_book_date_idx` ON `entries` (`book_id`,`entry_date`);--> statement-breakpoint
CREATE TABLE `__new_category_hints` (
	`book_id` integer NOT NULL,
	`keyword` text NOT NULL,
	`category_id` integer NOT NULL,
	`learned` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`book_id`, `keyword`),
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_category_hints` (`book_id`, `keyword`, `category_id`, `learned`) SELECT c.`book_id`, h.`keyword`, h.`category_id`, h.`learned` FROM `category_hints` h JOIN `categories` c ON c.`id` = h.`category_id` WHERE c.`book_id` IS NOT NULL;--> statement-breakpoint
DROP TABLE `category_hints`;--> statement-breakpoint
ALTER TABLE `__new_category_hints` RENAME TO `category_hints`;--> statement-breakpoint
CREATE TABLE `__new_settings` (
	`book_id` integer NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`book_id`, `key`),
	FOREIGN KEY (`book_id`) REFERENCES `books`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_settings` (`book_id`, `key`, `value`) SELECT b.`id`, s.`key`, s.`value` FROM `settings` s JOIN `books` b JOIN `user` u ON u.`id` = b.`owner_id` WHERE u.`role` = 'admin';--> statement-breakpoint
DROP TABLE `settings`;--> statement-breakpoint
ALTER TABLE `__new_settings` RENAME TO `settings`;
