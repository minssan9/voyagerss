-- Extend task_employee_pay with daily rate, overtime hourly rate, and 30-minute overtime rounding mode.

ALTER TABLE `task_employee_pay`
  MODIFY COLUMN `hourly_rate` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `daily_rate` INTEGER NULL,
  ADD COLUMN `overtime_hourly_rate` INTEGER NULL,
  ADD COLUMN `overtime_rounding_mode` VARCHAR(16) NOT NULL DEFAULT 'FLOOR_30';
