UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$310000$L8gA9GxOnABahPytWBkvXg$1XEkdXNNB9iWLGedQ87q9Pmd9V-97WWjAy82875ivLA',
    `must_change_password` = 0
WHERE `username` = 'furkan';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$310000$3cozoNuATWNv-cQTYB5u4g$JSLDFA0Rvpz-7CA3hTu6VYiJ30bmG-mSSq_-I6wfB94',
    `must_change_password` = 0
WHERE `username` = 'sertug';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$310000$ibrQXG1RtfFLO_3-TZ2_gw$vDbH1Wx8Unw6exGFGczZkeRLStXJAOa0_6FB0xOPw7s',
    `must_change_password` = 0
WHERE `username` = 'gekuscu';
--> statement-breakpoint
UPDATE `users`
SET `password_hash` = 'pbkdf2_sha256$310000$-56hHmLAiXyqwcSRIp3G9Q$UrxyJG9kz5F1gkcNrwV5fDFtLtARp5ypP4ysyQo0piw',
    `must_change_password` = 0
WHERE `username` = 'nafi4';
--> statement-breakpoint
DELETE FROM `sessions`;
