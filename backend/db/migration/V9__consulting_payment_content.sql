-- AI 컨설팅: Paddle 결제(멤버십 구독·시간당 컨설팅), 환불, 랜딩 콘텐츠(DB)
CREATE TABLE IF NOT EXISTS `consulting_subscription` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `paddle_subscription_id` VARCHAR(64) NOT NULL,
    `identity_user_id` VARCHAR(64) NULL,
    `email` VARCHAR(255) NULL,
    `status` VARCHAR(20) NOT NULL,
    `price_id` VARCHAR(64) NULL,
    `next_billed_at` DATETIME(3) NULL,
    `current_period_ends_at` DATETIME(3) NULL,
    `scheduled_cancel` BOOLEAN NOT NULL DEFAULT false,
    `canceled_at` DATETIME(3) NULL,
    `event_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_consulting_subscription_paddle`(`paddle_subscription_id`),
    INDEX `idx_consulting_subscription_user`(`identity_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consulting_payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `paddle_transaction_id` VARCHAR(64) NOT NULL,
    `paddle_subscription_id` VARCHAR(64) NULL,
    `identity_user_id` VARCHAR(64) NULL,
    `email` VARCHAR(255) NULL,
    `product` VARCHAR(20) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `amount` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'COMPLETED',
    `refund_adjustment_id` VARCHAR(64) NULL,
    `refund_reason` VARCHAR(500) NULL,
    `billed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_consulting_payment_paddle`(`paddle_transaction_id`),
    INDEX `idx_consulting_payment_user`(`identity_user_id`),
    INDEX `idx_consulting_payment_status`(`status`),
    INDEX `idx_consulting_payment_created`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consulting_content` (
    `locale` VARCHAR(10) NOT NULL,
    `content` LONGTEXT NOT NULL,
    `updated_by` VARCHAR(255) NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`locale`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
