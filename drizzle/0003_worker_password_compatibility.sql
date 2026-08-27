UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$100000$uSptmnsgZfojI5KVCHSncg$_iFFZxYxufeCKyCCLe7eYHkldzKK8-M-fFuqBbr5_Ao',
    `must_change_password` = 0
WHERE `username` = 'furkan';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$100000$YkhC4wuO-u4aOL-ukz0piw$_T2OkJ2eINLyqO-8Bu1UMdKM8qWMsc_VC8yE5pQAfS0',
    `must_change_password` = 0
WHERE `username` = 'sertug';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$100000$4xpkNdEFdqNOYuWvHVKW8g$_-aRhfduOf3YtfnN5NEh06m9pV7kT856PPtAZH9sJQc',
    `must_change_password` = 0
WHERE `username` = 'gekuscu';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$100000$DwDvsyuDyDmJ6swTquJYTg$NReyrLa6uE9eeDNoEaALt9znxIA7Q7nS1JEzeP3IVCA',
    `must_change_password` = 0
WHERE `username` = 'nafi4';
--> statement-breakpoint
DELETE FROM `sessions`;
