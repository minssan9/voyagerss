-- Per-user notify channels and DART officer-ownership alert state.

CREATE TABLE IF NOT EXISTS `notify_channel` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(10) NOT NULL,
    `target` VARCHAR(500) NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `link_token` VARCHAR(64) NULL,
    `link_expires_at` DATETIME(3) NULL,
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_notify_channel_user`(`user_id`, `channel`),
    UNIQUE INDEX `uk_notify_channel_token`(`link_token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dart_officer_filing` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `rcept_no` VARCHAR(20) NOT NULL,
    `corp_code` VARCHAR(8) NOT NULL,
    `corp_name` VARCHAR(100) NOT NULL,
    `stock_code` VARCHAR(10) NULL,
    `report_nm` VARCHAR(255) NOT NULL,
    `rcept_dt` CHAR(8) NOT NULL,
    `match_reasons` VARCHAR(50) NOT NULL,
    `reporters` JSON NOT NULL,
    `detected_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `notified_at` DATETIME(3) NULL,

    UNIQUE INDEX `uk_dart_officer_rcept`(`rcept_no`),
    INDEX `idx_dart_officer_notified`(`notified_at`),
    INDEX `idx_dart_officer_rcept_dt`(`rcept_dt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dart_officer_alert_run` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `run_date` CHAR(8) NOT NULL,
    `match_count` INTEGER NOT NULL,
    `sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_dart_officer_run_date`(`run_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
