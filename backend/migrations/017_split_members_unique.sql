-- One row per person per event, so two invites sent at once cannot both land.
-- Any existing repeats are collapsed first. The most advanced row stays
-- (accepted over pending over rejected), so an accepted member is never the one dropped;
-- on a tie the older row stays.
DELETE m1 FROM `split_members` m1
JOIN `split_members` m2
  ON m1.`event_id` = m2.`event_id` AND m1.`user_id` = m2.`user_id` AND m1.`id` <> m2.`id`
 AND (
      FIELD(m2.`status`, 'rejected', 'pending', 'accepted') > FIELD(m1.`status`, 'rejected', 'pending', 'accepted')
      OR (m2.`status` = m1.`status` AND m2.`id` < m1.`id`)
 );

ALTER TABLE `split_members` ADD UNIQUE KEY `uniq_split_member` (`event_id`, `user_id`);
