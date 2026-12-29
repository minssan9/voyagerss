-- Convert Team-Shop from 1:N to N:N via team_shop join table while preserving legacy shop.team_id as nullable.

ALTER TABLE `shop`
  MODIFY COLUMN `team_id` INTEGER NULL;

CREATE TABLE IF NOT EXISTS `team_shop` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `team_id` INTEGER NOT NULL,
  `shop_id` INTEGER NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  PRIMARY KEY (`id`),
  UNIQUE INDEX `uq_team_shop_team_id_shop_id`(`team_id`, `shop_id`),
  INDEX `idx_team_shop_team_id`(`team_id`),
  INDEX `idx_team_shop_shop_id`(`shop_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO `team_shop` (`team_id`, `shop_id`)
SELECT `team_id`, `id`
FROM `shop`
WHERE `team_id` IS NOT NULL;
