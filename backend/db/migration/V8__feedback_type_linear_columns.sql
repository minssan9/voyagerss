-- Align feedback columns with Prisma Feedback model (idempotent).
-- V1 baseline omitted type / linear_issue_* ; legacy prisma/migrations only.

SET @db := DATABASE();
SET @ddl := (
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'feedback' AND COLUMN_NAME = 'type') = 0,
    'ALTER TABLE `feedback` ADD COLUMN `type` VARCHAR(20) NOT NULL DEFAULT ''IMPROVEMENT''',
    'SELECT 1'
  )
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @ddl := (
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'feedback' AND COLUMN_NAME = 'linear_issue_id') = 0,
    'ALTER TABLE `feedback` ADD COLUMN `linear_issue_id` VARCHAR(64) NULL',
    'SELECT 1'
  )
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @ddl := (
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'feedback' AND COLUMN_NAME = 'linear_issue_url') = 0,
    'ALTER TABLE `feedback` ADD COLUMN `linear_issue_url` VARCHAR(500) NULL',
    'SELECT 1'
  )
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
