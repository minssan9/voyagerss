-- 모듈별 상품 가격 (Paddle 카탈로그 원본). 금액은 최소 통화 단위 (USD cent)
CREATE TABLE IF NOT EXISTS `product_price` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `module` VARCHAR(30) NOT NULL,
    `product_code` VARCHAR(30) NOT NULL,
    `product_name` VARCHAR(100) NOT NULL,
    `billing_period` VARCHAR(10) NOT NULL,
    `unit` VARCHAR(10) NOT NULL DEFAULT 'EACH',
    `currency` VARCHAR(3) NOT NULL DEFAULT 'USD',
    `amount` INTEGER NOT NULL,
    `price_overrides` JSON NULL,
    `trial_days` INTEGER NULL,
    `paddle_product_id` VARCHAR(64) NULL,
    `paddle_price_id` VARCHAR(64) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_product_price_period`(`module`, `product_code`, `billing_period`),
    UNIQUE INDEX `uk_product_price_paddle`(`paddle_price_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO `product_price`
    (`module`, `product_code`, `product_name`, `billing_period`, `unit`, `currency`, `amount`, `price_overrides`, `trial_days`, `sort_order`)
VALUES
    ('consulting', 'MEMBERSHIP', 'AI Consulting Annual Membership', 'YEAR', 'EACH', 'USD', 2000,
     '[{"country":"GB","currency":"GBP","amount":1500},{"country":"IE","currency":"EUR","amount":1800},{"country":"AU","currency":"AUD","amount":3000}]',
     7, 1),
    ('consulting', 'HOURLY', 'AI Consulting Hour', 'ONE_TIME', 'HOUR', 'USD', 4000,
     '[{"country":"GB","currency":"GBP","amount":3000},{"country":"IE","currency":"EUR","amount":3500},{"country":"AU","currency":"AUD","amount":5900}]',
     NULL, 2);
