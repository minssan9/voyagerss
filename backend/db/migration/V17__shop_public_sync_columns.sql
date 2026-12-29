-- Add public funeral home synchronization metadata columns to shop table for weekly upsert from e하늘 (15774129.go.kr).

ALTER TABLE `shop`
  MODIFY COLUMN `phone` VARCHAR(30) NULL,
  ADD COLUMN `external_id` VARCHAR(64) NULL,
  ADD COLUMN `source` VARCHAR(32) NULL,
  ADD COLUMN `latitude` DOUBLE NULL,
  ADD COLUMN `longitude` DOUBLE NULL,
  ADD COLUMN `synced_at` DATETIME(3) NULL,
  ADD UNIQUE INDEX `uq_shop_external_id`(`external_id`);
