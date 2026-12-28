-- 토스증권 계좌 모니터 제거(#71)에 따라 V11 테이블 삭제
DROP TABLE IF EXISTS `asset_holding_snapshot`;
DROP TABLE IF EXISTS `asset_daily_summary`;
