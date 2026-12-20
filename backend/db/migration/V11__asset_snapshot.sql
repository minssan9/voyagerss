-- 증권 계좌 일별 스냅샷 (토스증권 Open API). 금액은 거래통화 기준, *_krw 는 원화 환산
CREATE TABLE IF NOT EXISTS `asset_daily_summary` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `snapshot_date` DATE NOT NULL,
    `broker` VARCHAR(20) NOT NULL,
    `account_seq` BIGINT NOT NULL,
    `usd_krw` DECIMAL(12, 4) NULL,
    `purchase_krw` DECIMAL(20, 2) NOT NULL,
    `market_value_krw` DECIMAL(20, 2) NOT NULL,
    `profit_krw` DECIMAL(20, 2) NOT NULL,
    `daily_profit_krw` DECIMAL(20, 2) NOT NULL,
    `cash_krw` DECIMAL(20, 2) NOT NULL DEFAULT 0,
    `cash_usd` DECIMAL(20, 4) NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_asset_summary_day`(`snapshot_date`, `broker`, `account_seq`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `asset_holding_snapshot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `snapshot_date` DATE NOT NULL,
    `broker` VARCHAR(20) NOT NULL,
    `account_seq` BIGINT NOT NULL,
    `symbol` VARCHAR(20) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `market_country` VARCHAR(5) NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `quantity` DECIMAL(24, 8) NOT NULL,
    `avg_price` DECIMAL(20, 4) NOT NULL,
    `last_price` DECIMAL(20, 4) NOT NULL,
    `purchase_amount` DECIMAL(20, 4) NOT NULL,
    `market_value` DECIMAL(20, 4) NOT NULL,
    `profit_amount` DECIMAL(20, 4) NOT NULL,
    `profit_rate` DECIMAL(12, 6) NOT NULL,
    `daily_profit_amount` DECIMAL(20, 4) NOT NULL,
    `daily_profit_rate` DECIMAL(12, 6) NOT NULL,
    `market_value_krw` DECIMAL(20, 2) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_asset_holding_day`(`snapshot_date`, `broker`, `account_seq`, `symbol`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
