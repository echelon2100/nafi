UPDATE `users`
SET `username` = 'sertuğ',
    `display_name` = 'Sertuğ Dinçer'
WHERE `id` = 'user_sertug';
--> statement-breakpoint
UPDATE `users`
SET `username` = 'gökhan',
    `display_name` = 'Gökhan'
WHERE `id` = 'user_gekuscu';
--> statement-breakpoint
UPDATE `users`
SET `username` = 'taner',
    `display_name` = 'Taner'
WHERE `id` = 'user_nafi4';
--> statement-breakpoint
DELETE FROM `login_attempts`;
