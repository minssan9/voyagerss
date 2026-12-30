-- Macro investment indicators master, daily observations, and sync audit logs.

CREATE TABLE IF NOT EXISTS `invest_indicator` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `name_en` VARCHAR(150) NULL,
    `category` VARCHAR(32) NOT NULL,
    `source_type` VARCHAR(32) NOT NULL,
    `source_symbol` VARCHAR(120) NOT NULL,
    `frequency` VARCHAR(16) NOT NULL DEFAULT 'DAILY',
    `unit` VARCHAR(40) NOT NULL DEFAULT '',
    `color` VARCHAR(20) NOT NULL DEFAULT '#2563EB',
    `description` VARCHAR(500) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `last_synced_at` DATETIME(3) NULL,
    `last_sync_status` VARCHAR(20) NULL,
    `last_sync_count` INTEGER NOT NULL DEFAULT 0,
    `last_sync_error` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `uk_invest_indicator_code` (`code`),
    INDEX `idx_invest_indicator_category_active` (`category`, `is_active`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `invest_indicator_value` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `indicator_id` INTEGER NOT NULL,
    `obs_date` DATE NOT NULL,
    `value` DECIMAL(24, 6) NOT NULL,
    `source_raw_date` VARCHAR(32) NULL,
    `is_manual` BOOLEAN NOT NULL DEFAULT FALSE,
    `note` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`),
    UNIQUE INDEX `uk_invest_indicator_value_date` (`indicator_id`, `obs_date`),
    INDEX `idx_invest_value_obs_date` (`obs_date`),
    CONSTRAINT `fk_invest_value_indicator`
        FOREIGN KEY (`indicator_id`) REFERENCES `invest_indicator` (`id`)
        ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `invest_sync_log` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `indicator_id` INTEGER NULL,
    `trigger_type` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `start_date` DATE NULL,
    `end_date` DATE NULL,
    `fetched_count` INTEGER NOT NULL DEFAULT 0,
    `upserted_count` INTEGER NOT NULL DEFAULT 0,
    `message` VARCHAR(500) NULL,
    `error_detail` TEXT NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,
    PRIMARY KEY (`id`),
    INDEX `idx_invest_sync_log_indicator_started` (`indicator_id`, `started_at`),
    INDEX `idx_invest_sync_log_started` (`started_at`),
    CONSTRAINT `fk_invest_sync_log_indicator`
        FOREIGN KEY (`indicator_id`) REFERENCES `invest_indicator` (`id`)
        ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Seed 8 core macro indicators (idempotent via INSERT IGNORE).
INSERT IGNORE INTO `invest_indicator`
    (`code`, `name`, `name_en`, `category`, `source_type`, `source_symbol`, `frequency`, `unit`, `color`, `description`, `sort_order`, `is_active`)
VALUES
    ('GOLD', '금 (Gold)', 'Gold Futures', 'COMMODITY', 'YAHOO', 'GC=F', 'DAILY', 'USD/oz', '#F59E0B', 'COMEX Gold Futures continuous contract (Yahoo Finance)', 10, TRUE),
    ('SILVER', '은 (Silver)', 'Silver Futures', 'COMMODITY', 'YAHOO', 'SI=F', 'DAILY', 'USD/oz', '#64748B', 'COMEX Silver Futures continuous contract (Yahoo Finance)', 20, TRUE),
    ('COPPER', '구리 (Copper)', 'Copper Futures', 'COMMODITY', 'YAHOO', 'HG=F', 'DAILY', 'USD/lb', '#EA580C', 'COMEX High Grade Copper Futures (Yahoo Finance)', 30, TRUE),
    ('KR_M2', '한국 통화량 (KR M2)', 'Korea M2 Money Supply', 'MONEY_SUPPLY', 'ECOS', '161Y005:M:BBHS00', 'MONTHLY', '십억원', '#0EA5E9', '한국은행 ECOS M2 광의통화 평잔 계절조정계열 (BOK_API_KEY 선택, 미설정 시 sample 키 폴백)', 40, TRUE),
    ('US_M2', '미국 통화량 (US M2)', 'US M2 Money Supply', 'MONEY_SUPPLY', 'FRED_CSV', 'M2SL', 'MONTHLY', 'USD Bn', '#2563EB', 'Federal Reserve M2 Money Stock, Seasonally Adjusted (FRED public CSV)', 50, TRUE),
    ('KOSPI', '한국 주가지수 (KOSPI)', 'KOSPI Composite', 'EQUITY_INDEX', 'YAHOO', '^KS11', 'DAILY', 'pt', '#EF4444', 'KRX KOSPI Composite Index (Yahoo Finance)', 60, TRUE),
    ('SP500', '미국 주가지수 (S&P 500)', 'S&P 500 Index', 'EQUITY_INDEX', 'YAHOO', '^GSPC', 'DAILY', 'pt', '#10B981', 'S&P 500 Index (Yahoo Finance)', 70, TRUE),
    ('NIKKEI225', '일본 주가지수 (Nikkei 225)', 'Nikkei 225 Index', 'EQUITY_INDEX', 'YAHOO', '^N225', 'DAILY', 'pt', '#8B5CF6', 'Nikkei 225 Stock Average (Yahoo Finance)', 80, TRUE);
