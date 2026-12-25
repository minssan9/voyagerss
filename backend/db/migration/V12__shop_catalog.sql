-- 3D 설계 파일 + 조립 키트 상품 카탈로그
CREATE TABLE IF NOT EXISTS `shop_product` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(100) NOT NULL,
    `status` VARCHAR(12) NOT NULL DEFAULT 'DRAFT',
    `name` JSON NOT NULL,
    `summary` JSON NULL,
    `description` JSON NULL,
    `images` JSON NULL,
    `specs` JSON NULL,
    `bom` JSON NULL,
    `files` JSON NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_shop_product_slug`(`slug`),
    INDEX `idx_shop_product_status`(`status`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shop_variant` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `product_id` INTEGER NOT NULL,
    `sku` VARCHAR(64) NOT NULL,
    `kind` VARCHAR(10) NOT NULL,
    `name` JSON NOT NULL,
    `prices` JSON NOT NULL,
    `stock` INTEGER NULL,
    `weight_g` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `uk_shop_variant_sku`(`sku`),
    INDEX `idx_shop_variant_product`(`product_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
