CREATE TABLE IF NOT EXISTS `chart_plates` (
  `id` VARCHAR(36) NOT NULL,
  `cycle` VARCHAR(4) NOT NULL,
  `pdf` VARCHAR(40) NOT NULL,
  `ident` VARCHAR(4) NULL,
  `code` VARCHAR(10) NULL,
  `raster_path` VARCHAR(500) NULL,
  `status` ENUM('PENDING', 'ANALYZING', 'READY', 'FAILED') NOT NULL DEFAULT 'PENDING',
  `width` INT NULL,
  `height` INT NULL,
  `analyzed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `chart_plates_cycle_pdf_key`(`cycle`, `pdf`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chart_symbols` (
  `id` VARCHAR(36) NOT NULL,
  `plate_id` VARCHAR(36) NOT NULL,
  `kind` ENUM('fix', 'navaid', 'rwy', 'airport', 'other') NOT NULL,
  `label` VARCHAR(200) NOT NULL,
  `px_x` INT NOT NULL,
  `px_y` INT NOT NULL,
  `lat` DECIMAL(10, 8) NULL,
  `lon` DECIMAL(11, 8) NULL,
  `conf` DOUBLE NULL,
  `meta` JSON NULL,
  PRIMARY KEY (`id`),
  INDEX `chart_symbols_plate_id_idx`(`plate_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chart_georefs` (
  `id` VARCHAR(36) NOT NULL,
  `plate_id` VARCHAR(36) NOT NULL,
  `corners` JSON NOT NULL,
  `notes` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `chart_georefs_plate_id_key`(`plate_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;